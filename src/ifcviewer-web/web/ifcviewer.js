// ifcviewer.js — a small JavaScript integration layer over the Emscripten
// module (IfcViewerWeb.js). Load this AFTER IfcViewerWeb.js, which defines the
// global `createIfcViewer` factory.
//
//   <script src="IfcViewerWeb.js"></script>
//   <script src="ifcviewer.js"></script>
//   <script>
//     const viewer = await IfcViewer.create({ canvas: myCanvas,
//                                             sidecarFormatVersion: 19,
//                                             navPreset: 'blender' });
//     await viewer.ready;                       // GPU app is live
//     await viewer.addFile(file, { replace: true });
//     await viewer.addUrl('/model.ifcview');    // appends (federation)
//
//     const objects = await viewer.getObjects();  // [{objectId, guid, name, type, model, sourceId}]
//     viewer.setSelection(['3vB2YO$MX4xv5uCqZZG05x']);
//     viewer.setColor(objects.filter(o => o.type === 'IfcWall'), '#ff8800');
//     viewer.setCamera({ yaw: 45, pitch: 30 });
//     viewer.setNavPreset('rhino');             // or switch schemes later
//     viewer.upsertGrid({ id: 'base', plane: 'xy', spacing: 1, divisions: 50 });
//     viewer.setOriginAxes(1000);               // metres either side of the origin
//     viewer.destroy();                         // release the GPU device and the wasm
//   </script>
//
// Each viewer draws into the canvas it is given, so a page can hold several.
// `marquee` is an optional element the box selection draws as a rectangle
// (absolutely positioned over the canvas). Keys are window events: with
// several viewers, the one the pointer last entered or clicked takes them.
//
// Model identity. addFile/addUrl return a source id: the handle for that model,
// minted the moment it is registered and stable for the session. Objects come
// back tagged with both their `sourceId` and a `model` index (the model's slot
// in load order). Map an object to the file it came from through the source id
// — the index is a POSITION, so it shifts down if an earlier model fails to
// load, and a host keying its own list off it then attributes objects to the
// wrong file.
//
// Object identity. Everything the scripting API takes or returns is keyed by
// `objectId`: a u32 the renderer assigns, unique across the federation but only
// meaningful for this session. IFC GlobalIds are the stable identity, and every
// id-taking call also accepts them — resolved through the element table that
// getObjects() fetches. Because that fetch is lazy (per model, so first paint
// never waits on it), a GUID can only be resolved once getObjects() has
// resolved at least once; passing one before that throws rather than silently
// selecting nothing. onModelLoaded fires only after that fetch has the model,
// so a handler can pass the model's GlobalIds at once.
(function (global) {
  'use strict';

  // The Module of the viewer the pointer is over, or null when it is over
  // none. The viewport hotkeys are window events (main_web.cpp onKeyDown), so
  // this, not the event target, is what keeps them off the rest of the page.
  let keyViewer = null;

  // An element that takes typed text: keys pressed while it has the focus are
  // text, never viewport hotkeys. Follows the focus into shadow roots.
  function typingIn(el) {
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag !== 'INPUT') return false;
    return !/^(button|checkbox|color|file|image|radio|range|reset|submit)$/i.test(el.type);
  }

  // .ifcview head: magic, format version, endian. Native-endian; the web
  // build and the baker are both little-endian. Must match IfcViewFormat.h.
  const IFCVIEW_MAGIC  = 0x49465657;  // "IFVW"
  const IFCVIEW_ENDIAN = 0x01020304;

  function federationUnitLabel(u) {
    const name = (u && u.name) || 'METRE';
    const prefix = (u && u.prefix) || '';
    if (name === 'METRE' && prefix === '') return 'm';
    if (name === 'METRE' && prefix === 'MILLI') return 'mm';
    if (name === 'METRE' && prefix === 'CENTI') return 'cm';
    if (name === 'METRE' && prefix === 'KILO') return 'km';
    if (name === 'foot' || name === 'FEET') return 'ft';
    if (name === 'inch') return 'in';
    return (prefix ? prefix + ' ' : '') + name;
  }

  function fmtCoord(v) {
    if (!isFinite(v)) return '—';
    const abs = Math.abs(v);
    const digits = abs >= 1000 ? 2 : abs >= 1 ? 3 : 4;
    const negative = v < 0;
    const parts = Math.abs(v).toFixed(digits).split('.');
    const grouped = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (negative ? '−' : '') + grouped + (parts[1] ? '.' + parts[1] : '');
  }

  function originShifted(xyz) {
    return Math.hypot(xyz[0], xyz[1], xyz[2]) > 1e-3;
  }

  function originMoved(a, b) {
    return Math.hypot(b.xyz[0] - a.xyz[0], b.xyz[1] - a.xyz[1], b.xyz[2] - a.xyz[2]) > 1e-3
      || Math.abs(b.rzDeg - a.rzDeg) > 1e-3
      || b.explicit !== a.explicit;
  }

  // First 12 bytes of a File/Blob or a URL (ranged). Network failure throws
  // a plain Error; a header that is present but not the expected sidecar
  // format throws with .sidecarFormat set so the caller can tell the two apart.
  async function readSidecarHead(source) {
    let buf;
    if (typeof source === 'string') {
      let res;
      try {
        res = await fetch(source, { headers: { Range: 'bytes=0-11' } });
      } catch (err) {
        throw new Error('could not read .ifcview header: ' + (err && err.message || err));
      }
      if (res.status !== 206 && res.status !== 200) {
        throw new Error('could not read .ifcview header (' + res.status + ')');
      }
      buf = await res.arrayBuffer();
    } else if (source && typeof source.slice === 'function') {
      buf = await source.slice(0, 12).arrayBuffer();
    } else {
      const err = new Error('not an .ifcview file');
      err.sidecarFormat = true;
      throw err;
    }
    if (buf.byteLength < 12) {
      const err = new Error('not an .ifcview file');
      err.sidecarFormat = true;
      throw err;
    }
    const view = new DataView(buf);
    return {
      magic:   view.getUint32(0, true),
      version: view.getUint32(4, true),
      endian:  view.getUint32(8, true),
    };
  }

  function assertSidecarHead(head, expected) {
    const reject = (message) => {
      const err = new Error(message);
      err.sidecarFormat = true;
      throw err;
    };
    if (head.magic !== IFCVIEW_MAGIC || head.endian !== IFCVIEW_ENDIAN) {
      reject('not an .ifcview file');
    }
    if (head.version !== expected) {
      reject('.ifcview sidecar format is v' + head.version +
             '; this page loads v' + expected);
    }
  }

  // Resolve a remote .ifcview's total size so the loader can bound its ranged
  // reads: HEAD Content-Length, falling back to a 0-0 Range's Content-Range.
  async function sizeUrl(url) {
    const head = await fetch(url, { method: 'HEAD' });
    const len = head.ok ? parseInt(head.headers.get('Content-Length') || '0', 10) : 0;
    if (len > 0) return len;
    const probe = await fetch(url, { headers: { Range: 'bytes=0-0' } });
    const cr = probe.headers.get('Content-Range'); // "bytes 0-0/12345"
    return cr ? parseInt(cr.split('/')[1] || '0', 10) : 0;
  }

  // ---- OPFS model cache ------------------------------------------------------
  //
  // addUrl(url, {cache: true}) keeps a local copy of the .ifcview in the
  // Origin Private File System, filled FROM THE VIEWER'S OWN RANGED READS —
  // no second download, and only the bytes the camera actually needed.
  // (Browsers do not populate their HTTP cache from ranged fetches: measured
  // 0 of 78 range requests served from cache even with a strong ETag.)
  //
  // Entries are keyed by a hash of the URL and validated by ETag (falling
  // back to Last-Modified + size); a byte-span ledger records which ranges
  // are really on disk, so a partial copy is never mistaken for a whole one —
  // a read is served locally only when its span is fully covered. On the next
  // visit a complete validated copy loads with zero geometry traffic; if the
  // server is unreachable, the newest complete copy is used as-is (offline).
  //
  // Writes go through a dedicated worker holding a FileSystemSyncAccessHandle:
  // positional writes with no copy-on-open (createWritable({keepExistingData})
  // copies the whole existing file into a swap file per open — quadratic as
  // the cache fills), and the handle's exclusive lock makes a second tab fall
  // back to plain network instead of corrupting the entry. Browsers without
  // sync access handles just never cache — behaviour is exactly as without
  // the flag.
  const CACHE_DIR = 'ifcviewer-cache';

  const cacheWorkerSource = `
    const handles = new Map();
    onmessage = async (e) => {
      const { id, op, name, pos, data, len } = e.data;
      const reply = (msg, transfer) => postMessage(Object.assign({ id }, msg), transfer || []);
      try {
        if (op === 'open') {
          const root = await navigator.storage.getDirectory();
          const dir = await root.getDirectoryHandle('${CACHE_DIR}', { create: true });
          const fh = await dir.getFileHandle(name, { create: true });
          handles.set(name, await fh.createSyncAccessHandle());
          reply({ ok: true, size: handles.get(name).getSize() });
        } else if (op === 'write') {
          handles.get(name).write(new Uint8Array(data), { at: pos });
          reply({ ok: true });
        } else if (op === 'read') {
          const buf = new Uint8Array(len);
          const n = handles.get(name).read(buf, { at: pos });
          reply({ ok: n === len, data: buf.buffer }, [buf.buffer]);
        } else if (op === 'close') {
          const h = handles.get(name);
          if (h) { h.flush(); h.close(); handles.delete(name); }
          reply({ ok: true });
        } else {
          reply({ ok: false, error: 'unknown op ' + op });
        }
      } catch (err) {
        reply({ ok: false, error: String((err && err.message) || err) });
      }
    };
  `;

  let cacheWorker = null;   // lazily created; false once known unusable
  let cacheMsgId = 0;
  const cachePending = new Map();
  function cacheCall(op, name, extra, transfer) {
    if (cacheWorker === false) return Promise.reject(new Error('no cache worker'));
    if (!cacheWorker) {
      try {
        cacheWorker = new Worker(URL.createObjectURL(
          new Blob([cacheWorkerSource], { type: 'text/javascript' })));
        cacheWorker.onmessage = (e) => {
          const pending = cachePending.get(e.data.id);
          if (!pending) return;
          cachePending.delete(e.data.id);
          if (e.data.ok) pending.resolve(e.data);
          else pending.reject(new Error(e.data.error || (op + ' failed')));
        };
      } catch (err) {
        cacheWorker = false;
        return Promise.reject(err);
      }
    }
    const id = ++cacheMsgId;
    return new Promise((resolve, reject) => {
      cachePending.set(id, { resolve: resolve, reject: reject });
      cacheWorker.postMessage(Object.assign({ id: id, op: op, name: name }, extra || {}),
                              transfer || []);
    });
  }

  async function cacheDirHandle(create) {
    const root = await navigator.storage.getDirectory();
    return root.getDirectoryHandle(CACHE_DIR, { create: !!create });
  }

  let persistAsked = false;
  async function openCacheDir() {
    try {
      const dir = await cacheDirHandle(true);
      // Without this a large cache is "best effort" and the browser may drop
      // it under disk pressure — invisibly, looking like the site being slow
      // again on the next visit.
      if (!persistAsked && navigator.storage.persist) {
        persistAsked = true;
        navigator.storage.persist().catch(() => {});
      }
      return dir;
    } catch (err) {
      return null;
    }
  }

  async function cacheEntryName(url, formatVersion) {
    const bytes = new TextEncoder().encode(String(formatVersion) + '\0' + url);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest).slice(0, 16))
      .map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Sorted, merged, half-open [start, end) byte spans.
  function spansAdd(spans, start, end) {
    const out = [];
    let s0 = start, e0 = end;
    for (const [a, b] of spans) {
      if (b < s0 || a > e0) out.push([a, b]);
      else { s0 = Math.min(s0, a); e0 = Math.max(e0, b); }
    }
    out.push([s0, e0]);
    out.sort((x, y) => x[0] - y[0]);
    return out;
  }
  const spansCover = (spans, start, end) =>
    spans.some(([a, b]) => a <= start && b >= end);
  const spansBytes = (spans) => spans.reduce((sum, [a, b]) => sum + (b - a), 0);

  async function readCacheMeta(dir, name) {
    try {
      const fh = await dir.getFileHandle(name + '.meta');
      return JSON.parse(await (await fh.getFile()).text());
    } catch (err) {
      return null;
    }
  }
  // The meta file is tiny, so main-thread createWritable is fine here; only
  // the tab holding the data file's exclusive lock ever writes it.
  async function writeCacheMeta(dir, name, meta) {
    const fh = await dir.getFileHandle(name + '.meta', { create: true });
    const w = await fh.createWritable();
    await w.write(JSON.stringify(meta));
    await w.close();
  }
  async function removeCacheEntry(dir, name) {
    await dir.removeEntry(name).catch(() => {});
    await dir.removeEntry(name + '.meta').catch(() => {});
  }

  async function headValidators(url) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (!res.ok) return null;
      return {
        etag: res.headers.get('ETag') || null,
        lastModified: res.headers.get('Last-Modified') || null,
        size: parseInt(res.headers.get('Content-Length') || '0', 10) || 0,
      };
    } catch (err) {
      return null;    // offline, or CORS refused HEAD
    }
  }
  function validatorsMatch(meta, head) {
    if (meta.etag && head.etag) return meta.etag === head.etag;
    if (meta.lastModified && head.lastModified) {
      return meta.lastModified === head.lastModified && meta.size === head.size;
    }
    return false;
  }

  // A Blob-shaped source (`size` + `slice(a, b).arrayBuffer()`) backed by the
  // OPFS entry, filling from every ranged read that goes through it. The
  // wasm's read shim only ever calls those two members, so this passes for
  // the File it would get from a picked file.
  function fillingCacheSource(dir, name, url, meta) {
    let spans = meta.spans.slice();
    let dirtySince = 0;     // bytes written since the ledger was persisted
    let broken = false;     // a write failed (quota?): serve network, stop filling
    let complete = spansCover(spans, 0, meta.size);
    let writeChain = Promise.resolve();
    let lastForegroundRead = 0;   // performance.now() of the viewer's last read

    const persistLedger = () => {
      dirtySince = 0;
      return writeCacheMeta(dir, name, Object.assign({}, meta, { spans: spans }))
        .catch(() => {});
    };
    const finishIfComplete = () => {
      if (complete || !spansCover(spans, 0, meta.size)) return;
      complete = true;
      // Flush + release the lock; from here reads come off the closed file.
      writeChain = writeChain
        .then(() => cacheCall('close', name))
        .then(persistLedger)
        .catch(() => {});
    };

    const storeBytes = (start, stop, buf) => {
      if (broken || complete || buf.byteLength !== stop - start) return;
      const copy = buf.slice(0);
      writeChain = writeChain
        .then(() => cacheCall('write', name, { pos: start, data: copy }, [copy]))
        .then(() => {
          spans = spansAdd(spans, start, stop);
          dirtySince += stop - start;
          // Persist the ledger periodically — bytes on disk that the
          // ledger does not record are merely re-fetched next visit.
          if (dirtySince >= (4 << 20)) return persistLedger();
        })
        .then(finishIfComplete)
        .catch(() => { broken = true; });
    };

    // Background completion: streaming only reads what the camera needs, so
    // left alone the cache converges on the *viewed* bytes, not the file —
    // and a user cannot be expected to orbit every model into view to
    // finish it. Once the viewer has been quiet for a moment, fetch the
    // uncovered spans in order, one modest range at a time, yielding
    // whenever real reads resume so interactive streaming always wins.
    const IDLE_MS = 1500, STEP_BYTES = 8 << 20;
    let backgroundDone = false;
    async function backgroundFill() {
      while (!complete && !broken && !backgroundDone) {
        if (performance.now() - lastForegroundRead < IDLE_MS) {
          await new Promise((r) => setTimeout(r, IDLE_MS));
          continue;
        }
        // First gap not yet covered.
        let at = 0;
        for (const [a, b] of spans) { if (a > at) break; at = Math.max(at, b); }
        if (at >= meta.size) { finishIfComplete(); return; }
        let stop = Math.min(at + STEP_BYTES, meta.size);
        for (const [a] of spans) { if (a > at) { stop = Math.min(stop, a); break; } }
        try {
          const res = await fetch(url, {
            headers: { Range: 'bytes=' + at + '-' + (stop - 1) },
          });
          if (res.status !== 206 && res.status !== 200) return;   // server changed its mind
          let buf = await res.arrayBuffer();
          if (res.status === 200 && buf.byteLength > stop - at) buf = buf.slice(at, stop);
          storeBytes(at, stop, buf);
          await writeChain;
        } catch (err) {
          return;   // offline etc: the foreground path is affected too, stop quietly
        }
      }
    }
    setTimeout(backgroundFill, IDLE_MS);

    return {
      size: meta.size,
      stopBackgroundFill() { backgroundDone = true; },
      slice(start, end) {
        const stop = Math.min(end, meta.size);
        return {
          arrayBuffer: async () => {
            lastForegroundRead = performance.now();
            if (spansCover(spans, start, stop)) {
              if (complete) {
                const fh = await dir.getFileHandle(name);
                return (await fh.getFile()).slice(start, stop).arrayBuffer();
              }
              // Serialise behind the writes so a just-written range is
              // readable (sync-handle writes are visible to the same handle
              // immediately; ordering through the chain keeps it simple).
              return (writeChain = writeChain.then(() =>
                cacheCall('read', name, { pos: start, len: stop - start })
              )).then((r) => r.data);
            }
            const res = await fetch(url, {
              headers: { Range: 'bytes=' + start + '-' + (stop - 1) },
            });
            if (res.status !== 206 && res.status !== 200) {
              throw new Error('range fetch failed: ' + res.status);
            }
            let buf = await res.arrayBuffer();
            if (res.status === 200 && buf.byteLength > stop - start) {
              buf = buf.slice(start, stop);
            }
            storeBytes(start, stop, buf);
            return buf;
          },
        };
      },
    };
  }

  // Decide what to hand the loader for a cached URL:
  //   {file}    — a complete validated local copy (zero network)
  //   {source}  — a Blob-shaped self-filling source
  //   null      — cache unusable here (no OPFS / no validators / second tab):
  //               caller falls back to the plain URL path.
  async function cachedUrlSource(url, formatVersion) {
    if (!(crypto && crypto.subtle) || !(navigator.storage && navigator.storage.getDirectory)) {
      return null;
    }
    const head = await headValidators(url);
    const dir = await openCacheDir();
    if (!dir) return null;
    const name = await cacheEntryName(url, formatVersion);
    let meta = await readCacheMeta(dir, name);
    if (meta && meta.formatVersion !== formatVersion) {
      await removeCacheEntry(dir, name);
      meta = null;
    }

    const completeLocal = async (m) => {
      if (m.formatVersion !== formatVersion) return null;
      const fh = await dir.getFileHandle(name);
      const file = await fh.getFile();
      if (file.size !== m.size) return null;
      // A copy baked for another sidecar format must not be served, even
      // offline: the bytes are the wrong cache format for this page.
      try {
        assertSidecarHead(await readSidecarHead(file), formatVersion);
      } catch (err) {
        await removeCacheEntry(dir, name);
        return null;
      }
      return { file: file };
    };

    if (!head) {
      // Offline (or HEAD refused): a complete copy is better than nothing —
      // this is the offline story. Anything less falls back to the URL path,
      // which will fail the same way it always did.
      if (meta && spansCover(meta.spans, 0, meta.size)) return completeLocal(meta);
      return null;
    }
    if (!head.etag && !head.lastModified) return null;  // nothing to validate by
    if (!head.size) return null;

    if (meta && validatorsMatch(meta, head)) {
      if (spansCover(meta.spans, 0, meta.size)) {
        const local = await completeLocal(meta);
        if (local) return local;
        // completeLocal drops an entry whose header is the wrong format.
        meta = await readCacheMeta(dir, name);
      }
      // Partial copy of the still-current file: resume filling it.
    } else if (meta) {
      await removeCacheEntry(dir, name);      // server has a different file now
      meta = null;
    }

    const fresh = (!meta || !validatorsMatch(meta, head))
      ? { url: url, etag: head.etag, lastModified: head.lastModified,
          size: head.size, spans: [], formatVersion: formatVersion }
      : meta;
    try {
      await cacheCall('open', name);          // exclusive: a second tab lands in catch
    } catch (err) {
      return null;
    }
    await writeCacheMeta(dir, name, fresh).catch(() => {});
    return { source: fillingCacheSource(dir, name, url, fresh) };
  }

  // Mouse navigation schemes the wasm's classifyPress understands. Named so a
  // typo is an error here rather than a silent fall-back to blender in the core.
  const NAV_PRESETS = ['blender', 'rhino', 'revit', 'web', 'map'];

  // Pack a colour into the u32 the shader unpacks: 0xAABBGGRR. Accepts
  // '#rgb' / '#rrggbb' / '#rrggbbaa', or {r, g, b, a} with 0-255 channels
  // (alpha defaulting to opaque). An alpha of 0 is the "no override" sentinel
  // on the wasm side, so a fully transparent colour is a clear, not a colour —
  // hide the object instead if that is what you meant.
  function packColor(color) {
    if (color === null || color === undefined) return 0;
    let r, g, b, a = 255;
    if (typeof color === 'string') {
      let hex = color.replace(/^#/, '');
      if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
      if (hex.length !== 6 && hex.length !== 8) throw new Error('bad colour: ' + color);
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16);
    } else {
      r = color.r | 0; g = color.g | 0; b = color.b | 0;
      if (color.a !== undefined) a = color.a | 0;
    }
    const clamp = function (v) { return Math.max(0, Math.min(255, v | 0)); };
    return ((clamp(a) << 24) | (clamp(b) << 16) | (clamp(g) << 8) | clamp(r)) >>> 0;
  }

  // A background colour as [r, g, b, a] in [0..1], from '#rgb' / '#rrggbb' /
  // '#rrggbbaa' or {r, g, b, a} with 0-255 channels (alpha defaulting to
  // opaque). Unlike packColor, alpha 0 is a real value here: transparent.
  function parseBackground(color, who) {
    let r, g, b, a = 255;
    if (typeof color === 'string') {
      let hex = color.replace(/^#/, '');
      if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
      if (hex.length !== 6 && hex.length !== 8) {
        throw new Error(who + ': expected #rgb, #rrggbb or #rrggbbaa, got ' + color);
      }
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16);
    } else if (color && typeof color === 'object') {
      r = color.r | 0; g = color.g | 0; b = color.b | 0;
      if (color.a !== undefined) a = color.a | 0;
    } else {
      throw new Error(who + ': expected a colour, got ' + color);
    }
    return [r / 255, g / 255, b / 255, a / 255];
  }

  // Render-mode vocabularies, in the order of the wasm enums.
  const RENDER_MODES = ['shaded', 'shadedEdges', 'technical', 'clay', 'xray'];
  const SURFACES = ['color', 'technical', 'clay'];
  const TONE_MAPS = ['none', 'aces', 'agx'];
  const EDGE_MODES = ['depth', 'feature'];

  function enumIndex(list, name, what) {
    const i = list.indexOf(name);
    if (i < 0) throw new Error(what + ': expected one of ' + list.join(', ') + ', got ' + name);
    return i;
  }

  // [r, g, b] in [0..1] as '#rrggbb', and back into v[at..at+2].
  function rgbHex(c) {
    return '#' + c.map(function (x) {
      return Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0');
    }).join('');
  }
  function setRgb(v, at, color, what) {
    const c = parseBackground(color, what);
    v[at] = c[0]; v[at + 1] = c[1]; v[at + 2] = c[2];
  }

  // Largest snapshot side; matches ViewportCore::kMaxSnapshotDim.
  const SNAPSHOT_MAX = 16384;

  // Line grids. plane: 'xy' | 'xz' | 'yz'. Colors are sRGB [0..1].
  // Both directions default to the same light grey. The renderer draws every
  // 10th line at this colour and the lines between them lighter.
  var GRID_PLANE_IDS = { xy: 0, xz: 1, yz: 2 };
  var GRID_COLOR = [0.42, 0.42, 0.42];
  var GRID_PLANE_AXIS_COLORS = {
    xy: { u: GRID_COLOR, v: GRID_COLOR },
    xz: { u: GRID_COLOR, v: GRID_COLOR },
    yz: { u: GRID_COLOR, v: GRID_COLOR },
  };
  var GRID_DEFAULT_COLOR = -1;
  var GRID_MAJOR_OPACITY = 0.55;
  var GRID_UPSERT_ARG_TYPES = [
    'string', 'number', 'number', 'number', 'number', 'number', 'number',
    'number', 'number', 'number', 'number', 'number', 'number', 'number', 'number',
  ];

  function normalizeGridDefinition(definition) {
    var plane = definition.plane || 'xy';
    var defaults = GRID_PLANE_AXIS_COLORS[plane] || GRID_PLANE_AXIS_COLORS.xy;
    var origin = definition.origin || [0, 0, 0];
    return {
      id: definition.id,
      plane: plane,
      origin: [origin[0] || 0, origin[1] || 0, origin[2] || 0],
      spacing: Math.max(0.001, definition.spacing || 1),
      divisions: Math.max(1, definition.divisions | 0 || 50),
      colorU: definition.colorU || defaults.u,
      colorV: definition.colorV || defaults.v,
      opacity: definition.opacity != null ? definition.opacity : GRID_MAJOR_OPACITY,
      visible: definition.visible !== false,
    };
  }

  function upsertGridWasm(Module, grid) {
    if (!Module._grid_upsert_c && typeof Module.ccall !== 'function') return;
    var u = grid.colorU || [GRID_DEFAULT_COLOR, GRID_DEFAULT_COLOR, GRID_DEFAULT_COLOR];
    var v = grid.colorV || [GRID_DEFAULT_COLOR, GRID_DEFAULT_COLOR, GRID_DEFAULT_COLOR];
    var args = [
      grid.id,
      grid.origin[0], grid.origin[1], grid.origin[2],
      GRID_PLANE_IDS[grid.plane] || 0,
      grid.spacing,
      grid.divisions,
      u[0], u[1], u[2],
      v[0], v[1], v[2],
      grid.opacity != null ? grid.opacity : GRID_MAJOR_OPACITY,
      grid.visible ? 1 : 0,
    ];
    // Direct wasm exports do not UTF-8 marshal JS strings — ccall is required for ids.
    if (typeof Module.ccall === 'function') {
      Module.ccall('grid_upsert_c', null, GRID_UPSERT_ARG_TYPES, args);
    } else {
      Module._grid_upsert_c.apply(Module, args);
    }
    if (Module._viewer_request_frame) Module._viewer_request_frame();
  }

  function removeGridWasm(Module, id) {
    if (typeof Module.ccall === 'function') {
      return Module.ccall('grid_remove_c', 'number', ['string'], [id]) !== 0;
    }
    if (!Module._grid_remove_c) return false;
    return Module._grid_remove_c(id) !== 0;
  }

  // What the viewer draws besides the models. Each is off unless create() gets
  // it; the value is what its setter takes (true / false, or an object).
  var PRESENTATION = {
    grid:       function (api, v) { api.setGridVisible(v); },
    fog:        function (api, v) { api.setFog(v); },
    cornerAxis: function (api, v) { api.setCornerAxisVisible(v); },
    originAxes: function (api, v) { api.setOriginAxes(typeof v === 'boolean' ? { visible: v } : v); },
    sky:        function (api, v) { api.setSky(v); },
    shadows:    function (api, v) { api.setShadows(v); },
    ground:     function (api, v) { api.setGround(v); },
  };

  // Section cap hatch patterns, in the order the wasm numbers them.
  const SECTION_CAP_HATCHES = ['none', 'diagonal', 'cross'];

  // Boot a viewer bound to `opts.canvas`. Resolves to the API object once the
  // wasm runtime is initialised; `api.ready` resolves once the GPU app is live.
  // The viewer starts empty, with no overlay. Options that add them:
  //   showSample  the small sample baked into the wasm (a slab, a wall, a beam)
  //   grid, fog, cornerAxis, originAxes, sky, shadows, ground  (PRESENTATION)
  //   sun         { latitude, longitude, date, trueNorth }, as setSun takes
  async function create(opts) {
    opts = opts || {};
    const sidecarFormatVersion = opts.sidecarFormatVersion;
    if (!Number.isInteger(sidecarFormatVersion) || sidecarFormatVersion < 1) {
      throw new Error('IfcViewer.create requires sidecarFormatVersion: the .ifcview ' +
        'sidecar format this page loads (IFCVIEW_VERSION in IfcViewFormat.h)');
    }
    const factory = opts.moduleFactory || global.createIfcViewer;
    if (typeof factory !== 'function') {
      throw new Error('createIfcViewer not found — load IfcViewerWeb.js first');
    }
    var gridRegistry = Object.create(null);

    const selectListeners = [];
    const selectionListeners = [];
    const modelLoadedListeners = [];
    const frameListeners = [];
    const userNavListeners = [];
    let touchNav = null;
    let navPresetName = 'web';
    // Value space for the false origin and for a transform's b/pivot. The
    // wasm default is metres; setFederationUnit is the only writer.
    let federationUnit = { name: 'METRE', prefix: '' };
    // null until the first projectWorld: true once ifcv_project_world_c
    // answers, false when this wasm build does not export it.
    let api = null;   // built below; the RAF loop only reads it after that
    let live = false;
    let destroyed = false;
    let rafId = 0;
    let resolveReady;
    const ready = new Promise(function (r) { resolveReady = r; });

    // Both built from the last getObjects(); null until then. objectIndex backs
    // GlobalId resolution (see the identity note at the top of the file);
    // objectsById puts the IFC identity back onto a selection read.
    let objectIndex = null;
    let objectsById = null;
    // GlobalId -> every element row drawn for it (a composed product has
    // several objectIds). Backs GlobalIds in setAssemblies.
    let objectsByGuid = null;
    // Counts clearScene calls: a model-loaded event that waits for the element
    // table compares it, to drop the event of a model that is gone.
    let sceneEpoch = 0;

    // Mirrors SectionCapStyle's defaults in the wasm; setSectionCapStyle merges into it.
    const sectionCapStyle = { hatch: 'diagonal', spacing: 8, lineWidth: 1, color: '#0000008c', fill: null,
                              outlineWidth: 2, outlineColor: '#000000' };

    // The per-frame loop: poll for the app pointer (published once the GPU
    // device is ready), then drive the C tick. It is registered from
    // onRuntimeInitialized (a clean callback context) rather than after
    // `await factory(...)` — that Promise.then continuation is exactly the
    // nesting that stalls Dawn-web's device callback and leaves the GPU device
    // half-initialised (every buffer then reports "invalid"). Learned during
    // the original web bring-up; kept here deliberately.
    function startLoop(Module) {
      function tick() {
        if (destroyed) return;
        if (Module._app_ptr && Module._raf_tick_c) {
          if (!live) {
            live = true;
            for (const key in PRESENTATION) PRESENTATION[key](api, opts[key] !== undefined ? opts[key] : false);
            if (opts.sun) api.setSun(opts.sun);
            if (opts.showSample) api.loadSample();
            resolveReady(api);
            if (opts.onReady) opts.onReady(api);
          }
          Module._raf_tick_c(Module._app_ptr);
          for (let i = 0; i < frameListeners.length; i++) {
            try { frameListeners[i](api); } catch (e) { console.error(e); }
          }
          if (opts.onFrame) opts.onFrame(api);
        }
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }

    // Per-frame '[info] [frame] … fps …' heartbeat lines come from
    // ViewportCore.cpp (Log::info()) and fire every render tick. Silence
    // them by default; opt back in with { verboseFrames: true }.
    const verboseFrames = opts.verboseFrames === true;
    const defaultPrintErr = function (t) {
      if (!verboseFrames && typeof t === 'string' && t.startsWith('[info] [frame]')) return;
      console.warn(t);
    };

    const Module = await factory({
      canvas: opts.canvas,
      // The box-selection rectangle; the wasm shows, places and hides it.
      marquee: opts.marquee || null,
      // Keep the runtime alive after main() returns so Dawn-web's async
      // adapter/device callbacks land (they set Module._app_ptr).
      noExitRuntime: true,
      print:    opts.print    || function (t) { console.log(t); },
      printErr: opts.printErr || defaultPrintErr,
      onRuntimeInitialized: function () { startLoop(this); },
    });

    // Keyboard ownership (ownsKeys in main_web.cpp asks this before it acts
    // on a key, and a key it acts on is prevented). The viewer owns the
    // keyboard only while the pointer is over its canvas, or while the canvas
    // holds the pointer lock (fly mode), and never while the focus is in a
    // text field: everywhere else, keys belong to the page.
    const canvas = opts.canvas;
    const takeKeys = function () { keyViewer = Module; };
    const dropKeys = function () { if (keyViewer === Module) keyViewer = null; };
    // A press on the view moves the focus to it, out of any text field, so
    // the next key is a hotkey rather than more text. -1: focusable by the
    // pointer, not a Tab stop. The wasm prevents the press's default, which
    // would otherwise move the focus, so it is moved here.
    if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = -1;
    const focusView = function () {
      takeKeys();
      if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
    };
    canvas.addEventListener('pointerenter', takeKeys);
    canvas.addEventListener('pointerleave', dropKeys);
    canvas.addEventListener('pointerdown', focusView);
    Module.__ifcvOwnsKeys = function () {
      if (document.pointerLockElement === canvas) return true;
      return keyViewer === Module && canvas.isConnected && !typingIn(document.activeElement);
    };

    // ---- wasm heap marshalling ---------------------------------------------
    //
    // Arrays cross the boundary as (pointer, count) into the wasm heap. Both
    // helpers own the malloc/free pair so no call site can leak one.

    // Copy `ids` into a scratch u32 buffer and hand (ptr, count) to `fn`.
    function withIdArray(ids, fn) {
      const n = ids.length;
      if (n === 0) return fn(0, 0);
      const ptr = Module._malloc(n * 4);
      try {
        Module.HEAPU32.set(Uint32Array.from(ids), ptr >>> 2);
        return fn(ptr, n);
      } finally {
        Module._free(ptr);
      }
    }

    // Run an "ask twice" getter: `fn(ptr, max)` fills at most `max` u32s and
    // returns the TOTAL count. Call it empty to size, then again to fill.
    // Copy `n` numbers into a temporary float64 heap block for one call.
    function withDoubles(values, n, fn) {
      const ptr = Module._malloc(n * 8);
      try {
        for (let i = 0; i < n; i++) Module.HEAPF64[(ptr >>> 3) + i] = +values[i];
        return fn(ptr);
      } finally {
        Module._free(ptr);
      }
    }
    let geoState = null;
    function geoFor(viewer) { return geoState || (geoState = geoFrom(viewer)); }

    function readIdArray(fn) {
      const total = fn(0, 0);
      if (total <= 0) return [];
      const ptr = Module._malloc(total * 4);
      try {
        fn(ptr, total);
        return Array.from(Module.HEAPU32.subarray(ptr >>> 2, (ptr >>> 2) + total));
      } finally {
        Module._free(ptr);
      }
    }

    // The one selection mutator: mode 0 replaces (an empty list clears), 1 adds,
    // 2 removes. Notifies listeners itself, so a programmatic change reaches
    // onSelectionChange through the same path a click does.
    function applySelection(x, mode) {
      withIdArray(resolveIds(x), function (ptr, n) {
        Module._ifcv_apply_selection_c(ptr, n, mode);
      });
      Module.__ifcvOnSelectionChange();
    }

    // Normalise whatever the caller passed into a flat array of objectIds.
    // Accepts a number, an IFC GlobalId string, an object with an `objectId`
    // or `guid` field (so an element straight out of getObjects() works), or
    // an array of any of those. null/undefined is an empty selection.
    function resolveIds(x) {
      if (x === null || x === undefined) return [];
      if (!Array.isArray(x)) x = [x];
      return x.map(function (item) {
        if (typeof item === 'number') return item >>> 0;
        if (item && typeof item === 'object') {
          if (typeof item.objectId === 'number') return item.objectId >>> 0;
          item = item.guid;
        }
        if (typeof item !== 'string') throw new Error('not an objectId or GlobalId: ' + item);
        if (!objectIndex) {
          throw new Error('cannot resolve GlobalId "' + item +
                          '" — await viewer.getObjects() first (it loads the element table)');
        }
        const id = objectIndex.get(item);
        if (id === undefined) throw new Error('unknown GlobalId: ' + item);
        return id;
      });
    }

    // Members of an assembly: like resolveIds, but a GlobalId expands to every
    // objectId of that product (in source `key` when it has any there), and
    // GlobalIds with no geometry are skipped instead of throwing.
    function resolveMembers(x, key) {
      if (x === null || x === undefined) return [];
      if (!Array.isArray(x)) x = [x];
      const out = [];
      x.forEach(function (item) {
        if (typeof item === 'number') { out.push(item >>> 0); return; }
        if (item && typeof item === 'object') {
          if (typeof item.objectId === 'number') { out.push(item.objectId >>> 0); return; }
          item = item.guid;
        }
        if (typeof item !== 'string') return;
        if (!objectsByGuid) {
          throw new Error('cannot resolve GlobalId "' + item +
                          '" — await viewer.getObjects() first (it loads the element table)');
        }
        const rows = objectsByGuid.get(item) || [];
        const here = rows.filter(function (o) { return o.sourceId === key; });
        (here.length ? here : rows).forEach(function (o) { out.push(o.objectId); });
      });
      return out;
    }

    // Byte-source registry the wasm reads lazily: a picked File (Blob.slice) or
    // a remote URL (HTTP Range). load_ifcview_from_source_c(sid) streams one.
    Module.__ifcvSources = Module.__ifcvSources || [];

    // The wasm calls this on every single-object pick; (0, '', -1, -1) means the
    // selection was cleared. modelIndex is the picked object's model in load
    // order (matches the modelProgress index) and sourceId the source it was
    // added from, either null when unknown. A marquee box-select does NOT fire
    // this (it has no single object) — use onSelectionChange for that.
    Module.__ifcvOnSelect = function (objectId, guid, modelIndex, sourceId) {
      const detail = {
        objectId: objectId >>> 0,
        guid: guid || null,
        modelIndex: (typeof modelIndex === 'number' && modelIndex >= 0) ? modelIndex : null,
        sourceId: (typeof sourceId === 'number' && sourceId >= 0) ? sourceId : null,
      };
      selectListeners.forEach(function (cb) {
        try { cb(detail); } catch (e) { console.error(e); }
      });
      try {
        document.dispatchEvent(new CustomEvent('ifcviewer:select', { detail: detail }));
      } catch (_) { /* older browsers */ }
    };

    // The wasm pings this whenever it mutates the selection (pick, marquee,
    // hide-selected); the programmatic setters below call it too. It carries no
    // payload — listeners pull the current id set back through getSelection(),
    // so there is exactly one source of truth.
    Module.__ifcvOnSelectionChange = function () {
      const ids = api.getSelection();
      selectionListeners.forEach(function (cb) {
        try { cb(ids); } catch (e) { console.error(e); }
      });
      try {
        document.dispatchEvent(new CustomEvent('ifcviewer:selectionchange', { detail: ids }));
      } catch (_) { /* older browsers */ }
    };

    // The wasm calls this once a model is fully in the scene, with the source
    // id it was loaded from and the session model id the core assigned it. By
    // the time it fires the federation layer has already applied any staged
    // transform and (for the first model) the false-origin guess, so a handler
    // sees the model where it will actually sit rather than mid-placement.
    //
    // The listeners hear of the model only when its element table is in: the
    // event first runs getObjects(), which fetches the table and rebuilds the
    // GlobalId index. A handler can then pass the model's GlobalIds at once,
    // and getObjects() resolves with the model's rows. Without this, an index
    // built before the model arrived (an empty one) stays, and a GlobalId of
    // the model throws "unknown GlobalId". The model draws before then: only
    // the event waits for the table. A scene cleared during the wait drops
    // the event, because its source id can already name another model.
    Module.__ifcvOnModelLoaded = function (sourceId, sessionModelId) {
      const detail = { sourceId: sourceId | 0, sessionModelId: sessionModelId >>> 0 };
      const epoch = sceneEpoch;
      objectsPromise = null;
      api.getObjects().then(function () {
        if (epoch !== sceneEpoch) return;
        modelLoadedListeners.forEach(function (cb) {
          try { cb(detail); } catch (e) { console.error(e); }
        });
        try {
          document.dispatchEvent(new CustomEvent('ifcviewer:modelloaded', { detail: detail }));
        } catch (_) { /* older browsers */ }
      });
    };

    // Completion side of ifcv_request_objects_c: the element tables have all
    // landed and the scene's objects are ready as JSON. `token` matches the
    // request to its pending Promise.
    // token -> {rows, resolve}. The wasm side streams the objects array one
    // model per batch (so the whole-scene JSON never exists in one string on
    // its heap); Done resolves with the accumulated rows.
    const pendingObjects = new Map();
    let objectsToken = 0;
    let objectsPromise = null;
    // streamEnd(..., { sidecar: true }): session model id -> resolve. The wasm
    // compresses the .ifcview on a later tick and hands it over here; length 0
    // means there is none.
    const pendingSidecars = new Map();
    Module.__ifcvOnSidecar = function (sessionModelId, ptr, length) {
      const resolve = pendingSidecars.get(sessionModelId >>> 0);
      if (!resolve) return;
      pendingSidecars.delete(sessionModelId >>> 0);
      const start = ptr >>> 0;
      resolve(length > 0 ? Module.HEAPU8.slice(start, start + length) : null);
    };
    // One shape's arrays and strings, laid out in a reused heap block.
    let shapeScratch = 0;
    let shapeScratchBytes = 0;
    const utf8 = new TextEncoder();
    function shapeBlock(bytes) {
      if (bytes > shapeScratchBytes) {
        if (shapeScratch) Module._free(shapeScratch);
        shapeScratchBytes = Math.max(bytes, shapeScratchBytes * 2, 1 << 16);
        shapeScratch = Module._malloc(shapeScratchBytes);
      }
      return shapeScratch;
    }
    const align8 = function (n) { return (n + 7) & ~7; };
    Module.__ifcvOnObjectsBatch = function (token, json) {
      const pending = pendingObjects.get(token);
      if (!pending) return;
      const rows = JSON.parse(json);
      for (let i = 0; i < rows.length; ++i) pending.rows.push(rows[i]);
    };
    Module.__ifcvOnObjectsDone = function (token) {
      const pending = pendingObjects.get(token);
      if (!pending) return;
      pendingObjects.delete(token);
      pending.resolve(pending.rows);
    };

    // Float-array round trips for the render settings (see main_web.cpp).
    // Schedule times in days: Dates and date strings become days since the
    // Unix epoch; numbers are taken as days already. setSchedule subtracts the
    // earliest start so the wasm side keeps float precision.
    let scheduleOrigin = 0;
    function scheduleDay(t) {
      if (typeof t === 'number') return t;
      const ms = (t instanceof Date ? t : new Date(t)).getTime();
      if (!isFinite(ms)) throw new Error('bad schedule date: ' + t);
      return ms / 86400000;
    }

    function readFloats(fn, n) {
      const ptr = Module._malloc(n * 4);
      try {
        fn(ptr);
        return Array.from(Module.HEAPF32.subarray(ptr >>> 2, (ptr >>> 2) + n));
      } finally {
        Module._free(ptr);
      }
    }
    function writeFloats(fn, v) {
      const ptr = Module._malloc(v.length * 4);
      try {
        Module.HEAPF32.set(v, ptr >>> 2);
        fn(ptr);
      } finally {
        Module._free(ptr);
      }
    }

    // snapshot(): token -> {canvas, ctx, type, quality, resolve, reject}. The
    // wasm side reads the offscreen render back one band of rows at a time;
    // each band is painted into a 2D canvas at its row, and Done encodes it.
    const pendingSnapshots = new Map();
    let snapshotToken = 0;
    Module.__ifcvOnSnapshotRows = function (token, y0, width, rows, ptr) {
      const pending = pendingSnapshots.get(token);
      if (!pending) return;
      const start = ptr >>> 0;
      const pixels = Module.HEAPU8.slice(start, start + width * rows * 4);
      pending.ctx.putImageData(
        new ImageData(new Uint8ClampedArray(pixels.buffer), width, rows), 0, y0);
    };
    Module.__ifcvOnSnapshotDone = function (token, ok, width, height) {
      const pending = pendingSnapshots.get(token);
      if (!pending) return;
      pendingSnapshots.delete(token);
      if (!ok) {
        pending.reject(new Error('snapshot: rendering ' + width + 'x' + height + ' failed'));
        return;
      }
      const c = pending.canvas;
      const encoded = c.convertToBlob
        ? c.convertToBlob({ type: pending.type, quality: pending.quality })
        : new Promise(function (resolve) { c.toBlob(resolve, pending.type, pending.quality); });
      encoded.then(function (blob) {
        if (blob) pending.resolve(blob);
        else pending.reject(new Error('snapshot: the browser could not encode ' + pending.type));
      }, pending.reject);
    };

    // pickSurface(): token -> resolve. The wasm answers each surface pick once.
    const pendingSurfacePicks = new Map();
    let surfacePickToken = 0;
    Module.__ifcvOnSurfacePick = function (token, found, objectId, x, y, z, nx, ny, nz) {
      const resolve = pendingSurfacePicks.get(token);
      if (!resolve) return;
      pendingSurfacePicks.delete(token);
      resolve(found ? { objectId: objectId, point: [x, y, z], normal: [nx, ny, nz] } : null);
    };

    // Some test harnesses / the fullscreen page want the raw module on window.
    if (opts.exposeAsModuleGlobal) global.Module = Module;

    function registerFile(file) {
      const sid = Module.__ifcvSources.length;
      Module.__ifcvSources.push({ file: file, url: null, size: file.size });
      return sid;
    }
    async function registerUrl(url) {
      const size = await sizeUrl(url);
      if (!size) throw new Error('could not size ' + url + ' (need HEAD or Range support)');
      const sid = Module.__ifcvSources.length;
      Module.__ifcvSources.push({ file: null, url: url, size: size });
      return sid;
    }

    api = {
      module: Module,
      ready: ready,
      sidecarFormatVersion: sidecarFormatVersion,
      isLive: function () { return live; },

      // End this viewer and release what it holds: the frame loop, every
      // listener (the page's and the viewer's own, on the canvas, the window
      // and the document), the GPU resources and the WebGPU device. The wasm
      // heap is freed once the page drops this object. The canvas stays in
      // the page, blank; no other method does anything afterwards.
      destroy: function () {
        if (destroyed) return;
        if (geoState) { geoState.dispose(); geoState = null; }
        destroyed = true;
        live = false;
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerenter', takeKeys);
        canvas.removeEventListener('pointerleave', dropKeys);
        canvas.removeEventListener('pointerdown', focusView);
        dropKeys();
        touchNav.destroy();
        [selectListeners, selectionListeners, modelLoadedListeners,
          frameListeners, userNavListeners].forEach(function (list) { list.length = 0; });
        opts.onFrame = null;
        Module._ifcv_destroy_c();
        // A byte range that was being read still lands; it has nowhere to go.
        Module._ifcv_on_range_done = function () {};
        Module.__ifcvSources = [];
        if (global.Module === Module) delete global.Module;
      },

      // Draw the next frame although nothing in the scene changed. The viewer
      // renders on demand and already redraws after its own changes and after
      // a canvas resize; call this when something it cannot see discarded the
      // canvas bitmap (a window move, tab or occlusion change, re-parenting
      // the canvas). Calls within one frame coalesce into a single draw.
      requestRedraw: function () { Module._ifcv_request_redraw_c(); },

      // ---- Events ----------------------------------------------------------

      // Single-object picks (click). Fires with
      // {objectId, guid, modelIndex, sourceId}. Returns an unsubscribe function.
      onSelect: function (cb) {
        selectListeners.push(cb);
        return function () {
          const i = selectListeners.indexOf(cb);
          if (i >= 0) selectListeners.splice(i, 1);
        };
      },

      // Any selection change — click, box-select, or a programmatic setter.
      // Fires with the full array of selected objectIds.
      onSelectionChange: function (cb) {
        selectionListeners.push(cb);
        return function () {
          const i = selectionListeners.indexOf(cb);
          if (i >= 0) selectionListeners.splice(i, 1);
        };
      },

      // ---- Camera ----------------------------------------------------------

      // The orbit camera's full state. `eye` is derived from the other four by
      // the wasm (it owns the orbit convention) and is read-only — to move the
      // camera, set target/distance/yaw/pitch.
      getCamera: function () {
        const ptr = Module._malloc(9 * 4);
        try {
          Module._ifcv_get_camera_c(ptr);
          const f = Module.HEAPF32.subarray(ptr >>> 2, (ptr >>> 2) + 9);
          return {
            target:   [f[0], f[1], f[2]],
            distance: f[3],
            yaw:      f[4],   // degrees, about world +Z
            pitch:    f[5],   // degrees above the XY plane, clamped to ±89.9
            eye:      [f[6], f[7], f[8]],
            ortho:    Module._projection_is_ortho_c() !== 0,
            fov:      Module._ifcv_get_fov_c(),  // vertical, degrees
          };
        } finally {
          Module._free(ptr);
        }
      },

      // Set any subset of the camera state; omitted fields keep their current
      // value, so `setCamera({ yaw: 90 })` is a pure turn.
      setCamera: function (c) {
        c = c || {};
        const cur = this.getCamera();
        const t = c.target || cur.target;
        Module._ifcv_set_camera_c(
          t[0], t[1], t[2],
          c.distance !== undefined ? c.distance : cur.distance,
          c.yaw      !== undefined ? c.yaw      : cur.yaw,
          c.pitch    !== undefined ? c.pitch    : cur.pitch);
        if (c.fov !== undefined) Module._ifcv_set_fov_c(+c.fov);
        if (c.ortho !== undefined) Module._ifcv_set_ortho_c(c.ortho ? 1 : 0);
      },

      // Vertical field of view in degrees (default 45, clamped to 1..120). A
      // long lens (small fov, large distance) reads almost orthographic, so
      // animating fov and distance together moves smoothly between an
      // axonometric overview and an eye-level perspective.
      getFov: function () { return Module._ifcv_get_fov_c(); },
      setFov: function (deg) { Module._ifcv_set_fov_c(+deg); },

      // The canvas the viewer draws into (for captureStream and overlays).
      canvas: function () { return opts.canvas; },

      // Run cb(viewer) once per animation frame, after the frame is drawn.
      // Returns a function that removes the listener.
      onFrame: function (cb) {
        frameListeners.push(cb);
        return function () {
          const i = frameListeners.indexOf(cb);
          if (i >= 0) frameListeners.splice(i, 1);
        };
      },

      // ---- Background ------------------------------------------------------

      // Clear colour, as '#rgb' / '#rrggbb' / '#rrggbbaa' or {r, g, b, a} with
      // 0-255 channels. Alpha defaults to opaque.
      //
      // Unlike setColor, an alpha of 0 here is meaningful rather than the "no
      // override" sentinel: it clears the canvas to nothing, letting whatever
      // is behind it in the DOM show through. Stack anything under the canvas
      // — another 3D view, a map, ordinary page content — and the model draws
      // on top of it. There is no depth interaction: the layer behind is
      // strictly behind, so it reads as a backdrop and cannot occlude the
      // model. Requires a platform that composites the canvas with alpha;
      // where it does not, the colour still applies and the alpha is ignored.
      setBackground: function (color) {
        const c = parseBackground(color, 'setBackground');
        Module._ifcv_set_background_c(c[0], c[1], c[2], c[3]);
      },

      // ---- Render modes ----------------------------------------------------

      // One of RENDER_MODES — a preset of shading, edges and ambient occlusion
      // (and X-ray), each of which can be tuned afterwards:
      //   shaded       model colours, soft depth edges (the default)
      //   shadedEdges  model colours, crisp feature lines
      //   technical    flat white surfaces, black feature lines (CAD look)
      //   clay         neutral grey, linear lighting with tone mapping, AO
      //   xray         shaded, everything translucent
      // Feature lines follow element boundaries, silhouettes and creases.
      setRenderMode: function (name) {
        const i = RENDER_MODES.indexOf(name);
        if (i < 0) {
          throw new Error('unknown render mode: ' + name +
                          ' (expected one of ' + RENDER_MODES.join(', ') + ')');
        }
        Module._ifcv_set_render_mode_c(i);
      },
      getRenderMode: function () {
        return RENDER_MODES[Module._ifcv_get_render_mode_c()] || 'shaded';
      },

      // How surfaces are lit. Any subset; omitted fields keep their value.
      //   surface       'color' (model colours) | 'technical' | 'clay'.
      //                 A setColor override always shows through.
      //   baseColor     technical / clay surface colour, as setBackground takes
      //   linear        true: light in linear space, then exposure + tone map
      //   exposure      linear only (default 1)
      //   toneMap       'none' | 'aces' | 'agx' (linear only)
      //   keyDir, fillDir  [x, y, z] toward each light, world space (+Z up)
      //   key, fill, ambient  intensities
      //   sky, ground   hemisphere ambient colours
      //   smoothNormals true: light with the baked vertex normals, so curved
      //                 surfaces read smooth (lines and AO keep true faces)
      getShading: function () {
        const v = readFloats(Module._ifcv_get_shading_c, 23);
        return {
          surface: SURFACES[v[0]] || 'color',
          baseColor: rgbHex(v.slice(1, 4)),
          linear: v[4] !== 0,
          exposure: v[5],
          toneMap: TONE_MAPS[v[6]] || 'none',
          keyDir: v.slice(7, 10),
          fillDir: v.slice(10, 13),
          key: v[13], fill: v[14], ambient: v[15],
          sky: rgbHex(v.slice(16, 19)),
          ground: rgbHex(v.slice(19, 22)),
          smoothNormals: v[22] !== 0,
        };
      },
      setShading: function (o) {
        o = o || {};
        const v = readFloats(Module._ifcv_get_shading_c, 23);
        if (o.surface !== undefined) v[0] = enumIndex(SURFACES, o.surface, 'surface');
        if (o.baseColor !== undefined) setRgb(v, 1, o.baseColor, 'baseColor');
        if (o.linear !== undefined) v[4] = o.linear ? 1 : 0;
        if (o.exposure !== undefined) v[5] = +o.exposure;
        if (o.toneMap !== undefined) v[6] = enumIndex(TONE_MAPS, o.toneMap, 'toneMap');
        if (o.keyDir) { v[7] = +o.keyDir[0]; v[8] = +o.keyDir[1]; v[9] = +o.keyDir[2]; }
        if (o.fillDir) { v[10] = +o.fillDir[0]; v[11] = +o.fillDir[1]; v[12] = +o.fillDir[2]; }
        if (o.key !== undefined) v[13] = +o.key;
        if (o.fill !== undefined) v[14] = +o.fill;
        if (o.ambient !== undefined) v[15] = +o.ambient;
        if (o.sky !== undefined) setRgb(v, 16, o.sky, 'sky');
        if (o.ground !== undefined) setRgb(v, 19, o.ground, 'ground');
        if (o.smoothNormals !== undefined) v[22] = o.smoothNormals ? 1 : 0;
        writeFloats(Module._ifcv_set_shading_c, v);
      },

      // Edges. Any subset:
      //   enabled   false hides them
      //   mode      'depth' (soft depth darkening) | 'feature' (crisp lines)
      //   color, opacity, width (CSS px), creaseAngle (degrees)  — feature only
      //   antialias  smooth the lines (default true) — feature only
      getEdges: function () {
        const v = readFloats(Module._ifcv_get_edges_c, 9);
        return {
          enabled: v[0] !== 0,
          mode: EDGE_MODES[v[1]] || 'depth',
          color: rgbHex(v.slice(2, 5)),
          opacity: v[5], width: v[6], creaseAngle: v[7],
          antialias: v[8] !== 0,
        };
      },
      setEdges: function (o) {
        o = o || {};
        const v = readFloats(Module._ifcv_get_edges_c, 9);
        if (o.enabled !== undefined) v[0] = o.enabled ? 1 : 0;
        if (o.mode !== undefined) v[1] = enumIndex(EDGE_MODES, o.mode, 'mode');
        if (o.color !== undefined) setRgb(v, 2, o.color, 'color');
        if (o.opacity !== undefined) v[5] = +o.opacity;
        if (o.width !== undefined) v[6] = +o.width;
        if (o.creaseAngle !== undefined) v[7] = +o.creaseAngle;
        if (o.antialias !== undefined) v[8] = o.antialias ? 1 : 0;
        writeFloats(Module._ifcv_set_edges_c, v);
      },

      // Screen-space ambient occlusion. `true` / `false`, or any subset of
      //   enabled, radius (metres; 0 follows the view distance),
      //   intensity, bias (fraction of the radius).
      getAmbientOcclusion: function () {
        const v = readFloats(Module._ifcv_get_ao_c, 4);
        return { enabled: v[0] !== 0, radius: v[1], intensity: v[2], bias: v[3] };
      },
      setAmbientOcclusion: function (o) {
        if (typeof o === 'boolean') o = { enabled: o };
        o = o || {};
        const v = readFloats(Module._ifcv_get_ao_c, 4);
        if (o.enabled !== undefined) v[0] = o.enabled ? 1 : 0;
        if (o.radius !== undefined) v[1] = +o.radius;
        if (o.intensity !== undefined) v[2] = +o.intensity;
        if (o.bias !== undefined) v[3] = +o.bias;
        writeFloats(Module._ifcv_set_ao_c, v);
      },

      // Sun shadows from the key light (setShading keyDir). `true` / `false`,
      // or any subset of
      //   enabled, resolution (shadow-map texels per side, 512..8192),
      //   strength (0 none .. 1 the key light fully blocked),
      //   softness (filter radius in texels), normalBias (metres; 0 = auto).
      // The map covers every loaded model and is redrawn only when the scene
      // or the light changes, so navigation costs nothing extra.
      // Aim the key light (and so the shadows) at the real sun for a site and
      // a moment: { latitude, longitude, date, trueNorth }. trueNorth is the
      // model's true north as an [x, y] direction (IFC TrueNorth), default
      // [0, 1]: model +Y. Returns { azimuth, elevation, direction }; the light
      // follows the sun below the horizon too, so check elevation for night.
      setSun: function (o) {
        o = o || {};
        if (o.latitude === undefined || o.longitude === undefined) {
          throw new Error('setSun needs latitude and longitude');
        }
        const sun = sunPosition(o.date !== undefined ? new Date(o.date) : new Date(),
                                +o.latitude, +o.longitude);
        const tn = o.trueNorth || [0, 1];
        const tl = Math.hypot(tn[0], tn[1]) || 1;
        const nx = tn[0] / tl, ny = tn[1] / tl;   // true north in the model
        const ex = ny, ey = -nx;                  // east, a quarter turn clockwise
        const r = Math.PI / 180;
        const ce = Math.cos(sun.elevation * r);
        const east = Math.sin(sun.azimuth * r) * ce, north = Math.cos(sun.azimuth * r) * ce;
        const direction = [east * ex + north * nx, east * ey + north * ny, Math.sin(sun.elevation * r)];
        api.setShading({ keyDir: direction });
        return { azimuth: sun.azimuth, elevation: sun.elevation, direction: direction };
      },

      // Order-independent transparency: overlapping translucent layers
      // (ghosted elements, X-ray, glass behind glass) blend the same whatever
      // order they are drawn in. Off by default.
      setOrderIndependentTransparency: function (on) { Module._ifcv_set_oit_c(on ? 1 : 0); },
      orderIndependentTransparency: function () { return Module._ifcv_get_oit_c() !== 0; },

      // A gradient sky behind the model instead of the flat background.
      // `true` / `false`, or any subset of { enabled, zenith, horizon, ground }
      // (colours as setBackground takes; `ground` is below the horizon).
      // Snapshots with `transparent: true` leave it out.
      getSky: function () {
        const v = readFloats(Module._ifcv_get_sky_c, 10);
        return { enabled: v[0] !== 0, zenith: rgbHex(v.slice(1, 4)),
                 horizon: rgbHex(v.slice(4, 7)), ground: rgbHex(v.slice(7, 10)) };
      },
      setSky: function (o) {
        if (typeof o === 'boolean') o = { enabled: o };
        o = o || {};
        const v = readFloats(Module._ifcv_get_sky_c, 10);
        if (o.enabled !== undefined) v[0] = o.enabled ? 1 : 0;
        if (o.zenith !== undefined) setRgb(v, 1, o.zenith, 'zenith');
        if (o.horizon !== undefined) setRgb(v, 4, o.horizon, 'horizon');
        if (o.ground !== undefined) setRgb(v, 7, o.ground, 'ground');
        writeFloats(Module._ifcv_set_sky_c, v);
      },

      // A ground that shows only the shadows on it (shadows must be on).
      // `true` / `false`, or any subset of
      //   enabled, height (z in metres; null = the bottom of the scene),
      //   extent (radius in multiples of the scene's radius), opacity.
      getGround: function () {
        const v = readFloats(Module._ifcv_get_ground_c, 4);
        return { enabled: v[0] !== 0, height: isNaN(v[1]) ? null : v[1], extent: v[2], opacity: v[3] };
      },
      setGround: function (o) {
        if (typeof o === 'boolean') o = { enabled: o };
        o = o || {};
        const v = readFloats(Module._ifcv_get_ground_c, 4);
        if (o.enabled !== undefined) v[0] = o.enabled ? 1 : 0;
        if (o.height !== undefined) v[1] = o.height === null ? NaN : +o.height;
        if (o.extent !== undefined) v[2] = +o.extent;
        if (o.opacity !== undefined) v[3] = +o.opacity;
        writeFloats(Module._ifcv_set_ground_c, v);
      },

      getShadows: function () {
        const v = readFloats(Module._ifcv_get_shadows_c, 8);
        return { enabled: v[0] !== 0, resolution: v[1], strength: v[2], softness: v[3],
                 normalBias: v[4], viewExtent: v[5], viewMin: v[6], viewDepth: v[7] };
      },
      setShadows: function (o) {
        if (typeof o === 'boolean') o = { enabled: o };
        o = o || {};
        // viewExtent > 0 fits the map to the view (a square of viewExtent ×
        // the camera distance around the target, at least viewMin metres)
        // instead of the whole scene: use it for a globe or any scene much
        // larger than the part in view. viewDepth: how far along the light
        // casters count (0: automatic). The globe camera sets these itself.
        const v = readFloats(Module._ifcv_get_shadows_c, 8);
        if (o.enabled !== undefined) v[0] = o.enabled ? 1 : 0;
        if (o.viewExtent !== undefined) v[5] = Math.max(0, +o.viewExtent);
        if (o.viewMin !== undefined) v[6] = +o.viewMin;
        if (o.viewDepth !== undefined) v[7] = +o.viewDepth;
        if (o.resolution !== undefined) v[1] = +o.resolution;
        if (o.strength !== undefined) v[2] = +o.strength;
        if (o.softness !== undefined) v[3] = +o.softness;
        if (o.normalBias !== undefined) v[4] = +o.normalBias;
        writeFloats(Module._ifcv_set_shadows_c, v);
      },

      // ---- Snapshots -------------------------------------------------------

      // Render the current view offscreen and resolve to an image Blob. The
      // render is independent of the canvas size: it is drawn in canvas-sized
      // tiles, so any size up to 16384 px a side works without extra GPU
      // memory, and geometry the larger image needs is streamed in first.
      // Options (all optional):
      //   width, height  output size in pixels. Default: the canvas's pixel
      //                  size. Give one and the other follows the canvas's
      //                  aspect; give both for any aspect (the vertical field
      //                  of view is kept, so a wider image shows more).
      //   scale          multiplies the default size (2 = twice the canvas).
      //   transparent    true clears to alpha 0 instead of a background.
      //   background     clear colour, as setBackground takes. Default: the
      //                  viewer's own background.
      //   type, quality  passed to the encoder ('image/png' default; JPEG has
      //                  no alpha, so a transparent background turns black).
      //   timeoutMs      how long to wait for streaming before drawing anyway
      //                  (default 15000).
      //   samples        sub-pixel-jittered renders averaged per pixel (1..64,
      //                  default 1). 16 gives clean geometry edges, lines,
      //                  ambient occlusion and shadow edges for final stills,
      //                  at 16 times the render time.
      // The section gizmo, pivot and corner axis are left out; the grid and
      // floor axes follow their visibility. Edge and halo widths stay in
      // pixels, so they read thinner on a much larger image. The canvas holds
      // its last frame while a snapshot renders.
      snapshot: function (o) {
        o = o || {};
        const cw = opts.canvas.width || 1;
        const ch = opts.canvas.height || 1;
        let w = Math.round(o.width || 0);
        let h = Math.round(o.height || 0);
        if (!w && !h) {
          const scale = o.scale > 0 ? o.scale : 1;
          w = Math.round(cw * scale);
          h = Math.round(ch * scale);
        } else if (!h) {
          h = Math.round(w * ch / cw);
        } else if (!w) {
          w = Math.round(h * cw / ch);
        }
        if (!(w >= 1 && h >= 1 && w <= SNAPSHOT_MAX && h <= SNAPSHOT_MAX)) {
          return Promise.reject(new Error('snapshot: ' + w + 'x' + h +
            ' is out of range (1..' + SNAPSHOT_MAX + ' px a side)'));
        }
        let useView = 1;
        let bg = [0, 0, 0, 0];
        if (o.transparent) {
          useView = 0;
        } else if (o.background !== undefined && o.background !== null) {
          useView = 0;
          bg = parseBackground(o.background, 'snapshot');
        }
        const type = o.type || 'image/png';
        const canvas = typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(w, h)
          : Object.assign(document.createElement('canvas'), { width: w, height: h });
        const ctx = canvas.getContext('2d');
        if (!ctx) return Promise.reject(new Error('snapshot: no 2D canvas for ' + w + 'x' + h));
        const token = ++snapshotToken;
        return new Promise(function (resolve, reject) {
          pendingSnapshots.set(token, {
            canvas: canvas, ctx: ctx, type: type, quality: o.quality,
            resolve: resolve, reject: reject,
          });
          Module._ifcv_snapshot_c(token, w, h, useView, bg[0], bg[1], bg[2], bg[3],
                                  o.timeoutMs > 0 ? Math.round(o.timeoutMs) : 0,
                                  o.samples > 1 ? Math.min(64, Math.round(o.samples)) : 1);
        });
      },

      // ---- Navigation ------------------------------------------------------

      // Which mouse buttons orbit / pan / select, as one of NAV_PRESETS:
      //   blender  MMB orbit · Shift+MMB pan · LMB select
      //   rhino    RMB orbit · Shift+RMB pan · LMB select
      //   revit    Shift+MMB orbit · MMB pan · LMB select
      //   web      LMB orbit · MMB pan · RMB select   (the default)
      //   map      LMB drag orbit · RMB pan · LMB click select (a press that
      //            does not move selects; Ctrl/Alt+click toggle/remove,
      //            Shift+LMB drag draws a marquee)
      // The wheel zooms under all of them. Also settable up-front as the
      // `navPreset` option to create().
      setNavPreset: function (name) {
        if (NAV_PRESETS.indexOf(name) < 0) {
          throw new Error('unknown nav preset: ' + name +
                          ' (expected one of ' + NAV_PRESETS.join(', ') + ')');
        }
        Module.ccall('ifcv_set_nav_preset_c', null, ['string'], [name]);
        navPresetName = name;
      },
      navPreset: function () { return navPresetName; },

      // Touch navigation, for phones and tablets (on by default; the `touch`
      // option to create() takes the same value). One finger orbits, two
      // fingers pan and pinch to zoom, a tap selects. `false` turns it off.
      // An object tunes it: { orbitSpeed (degrees per CSS px, default 0.35),
      // minPitch, maxPitch (degrees, default -89 and 89), minDistance,
      // maxDistance (metres), tapSelect (default true) }. The canvas gets
      // `touch-action: none` while it is on, so the page does not scroll
      // or zoom under the fingers.
      setTouchNavigation: function (o) { touchNav.configure(o); },
      touchNavigation: function () { return touchNav.state(); },

      // Run cb() whenever the user starts to move the camera themselves
      // (mouse, wheel or touch). A page that animates the camera uses it to
      // stop and hand over. Returns a function that removes the listener.
      onUserNavigate: function (cb) {
        userNavListeners.push(cb);
        return function () {
          const i = userNavListeners.indexOf(cb);
          if (i >= 0) userNavListeners.splice(i, 1);
        };
      },

      // id: 0 Front, 1 Back, 2 Left, 3 Right, 4 Top, 5 Bottom.
      setStandardView: function (id) { Module._standard_view_c(id | 0); },
      viewAll:        function () { Module._view_all_c(); },
      frameSelection: function () { Module._frame_selection_c(); },

      // Orthographic / perspective. Same as the embedded page's Persp button (P).
      toggleProjection: function () {
        if (Module._toggle_projection_c) Module._toggle_projection_c();
        return this.projectionIsOrtho();
      },
      projectionIsOrtho: function () {
        return Module._projection_is_ortho_c ? Module._projection_is_ortho_c() !== 0 : false;
      },

      // First-person. WASD/QE move, the mouse looks, Shift boosts, Esc exits.
      toggleFly: function () {
        if (Module._toggle_fly_c) Module._toggle_fly_c();
        return this.flyActive();
      },
      flyActive: function () {
        return Module._fly_is_active_c ? Module._fly_is_active_c() !== 0 : false;
      },

      // Section tool. While active, a left click drops a clip plane on the
      // surface under the cursor. Drag a plane's arrow to slide it. Delete
      // or Backspace removes the latest plane. K / Shift+K are the hotkeys.
      toggleSection: function () {
        if (Module._toggle_section_c) Module._toggle_section_c();
        return this.sectionActive();
      },
      clearSection: function () {
        if (Module._clear_section_c) Module._clear_section_c();
      },
      sectionActive: function () {
        return Module._section_is_active_c ? Module._section_is_active_c() !== 0 : false;
      },

      // ---- Selection -------------------------------------------------------

      // The selected objectIds, ascending.
      getSelection: function () {
        return readIdArray(function (ptr, max) {
          return Module._ifcv_get_selection_c(ptr, max);
        });
      },
      // The last single-clicked object — what a properties panel should show.
      // 0 when nothing is selected.
      getActiveObject: function () { return Module._ifcv_get_active_object_c() >>> 0; },

      // Selected objects with their IFC identity attached. Requires the element
      // table (getObjects()); falls back to bare ids before then.
      getSelectedObjects: function () {
        return api.getSelection().map(function (id) {
          return (objectsById && objectsById.get(id)) || { objectId: id };
        });
      },

      // Each takes an objectId, a GlobalId, an element from getObjects(), or an
      // array of any of those. setSelection replaces (empty/null clears).
      setSelection:        function (x) { applySelection(x, 0); },
      addToSelection:      function (x) { applySelection(x, 1); },
      removeFromSelection: function (x) { applySelection(x, 2); },
      clearSelection:      function ()  { applySelection([], 0); },

      // ---- Assemblies (click selects the whole, Shift reaches the parts) ---
      //
      // A click selects everything at the outermost level under the pointer;
      // Shift+click selects the level below it. The levels are, outside in:
      //   assemblies set here (outermost first) → the element (every
      //   objectId drawn for one product, e.g. a crane built from several
      //   meshes) → the single objectId.
      // The element level needs no setup: objects of one product in a model's
      // element table are grouped by themselves.
      // Ctrl+click toggles the level in or out of the selection, Alt+click
      // removes it. A marquee grows each hit to its outermost level; Shift
      // keeps the single objects, Ctrl adds and Alt removes.

      // Replace the assemblies under `key` (usually the sourceId they belong
      // to). `nodes` is a tree: [{ objects: ids/GlobalIds/elements,
      // children: [ ...nodes ] }]. A GlobalId stands for every objectId of
      // that product (await getObjects() first); ones with no geometry are
      // skipped. An empty `nodes` clears the key.
      setAssemblies: function (key, nodes) {
        const parents = [], counts = [], ids = [];
        const visit = function (node, parent) {
          const index = parents.length;
          const members = resolveMembers(node && node.objects, key);
          parents.push(parent);
          counts.push(members.length);
          members.forEach(function (id) { ids.push(id); });
          ((node && node.children) || []).forEach(function (child) { visit(child, index); });
        };
        (nodes || []).forEach(function (node) { visit(node, -1); });
        const n = parents.length;
        const P = Module._malloc(Math.max(1, n) * 4);
        const C = Module._malloc(Math.max(1, n) * 4);
        try {
          // -1 (root) written as its u32 bits; HEAP32 is not exported.
          Module.HEAPU32.set(new Uint32Array(Int32Array.from(parents).buffer), P >>> 2);
          Module.HEAPU32.set(Uint32Array.from(counts), C >>> 2);
          withIdArray(ids, function (ptr, count) {
            Module._ifcv_set_selection_groups_c(key | 0, n, P, C, ptr, count);
          });
        } finally {
          Module._free(P);
          Module._free(C);
        }
      },
      // Drop the assemblies under `key`; with no key, all of them.
      clearAssemblies: function (key) {
        Module._ifcv_clear_selection_groups_c(typeof key === 'number' ? key | 0 : -1);
      },
      // false: every click takes the single objectId under the pointer.
      setAssemblySelection: function (on) { Module._ifcv_set_assembly_selection_c(on ? 1 : 0); },
      assemblySelection: function () { return Module._ifcv_get_assembly_selection_c() !== 0; },
      // The levels under one objectId, outermost first: arrays of objectIds.
      selectionLevels: function (objectId) {
        const flat = readIdArray(function (ptr, max) {
          return Module._ifcv_selection_levels_c(objectId >>> 0, ptr, max);
        });
        const levels = [];
        for (let i = 0; i < flat.length;) {
          const n = flat[i++];
          levels.push(flat.slice(i, i + n));
          i += n;
        }
        return levels;
      },

      // ---- Objects ---------------------------------------------------------

      // Every object in the scene:
      // [{objectId, guid, name, type, model, sourceId}], where `model` is the
      // index into the load-ordered model list (same index as modelProgress)
      // and `sourceId` the source the model was added from — see the model
      // identity note at the top of the file. Asynchronous — the element tables
      // are fetched lazily per model so first paint never waits on them.
      // Resolving this is also what lets every other call accept GlobalIds; the
      // result is cached for that. An empty result is not cached: asked while
      // a model is still settling into the scene, the table can come back
      // empty, and caching that would hide the model's objects until the
      // next load.
      getObjects: function () {
        if (objectsPromise) return objectsPromise;
        const token = ++objectsToken;
        const request = new Promise(function (resolve) {
          pendingObjects.set(token, { rows: [], resolve: resolve });
          Module._ifcv_request_objects_c(token);
        }).then(function (objects) {
          if (!objects.length && objectsPromise === request) objectsPromise = null;
          objectIndex = new Map();
          objectsById = new Map();
          objectsByGuid = new Map();
          objects.forEach(function (o) {
            if (o.guid) {
              objectIndex.set(o.guid, o.objectId);
              if (!objectsByGuid.has(o.guid)) objectsByGuid.set(o.guid, []);
              objectsByGuid.get(o.guid).push(o);
            }
            objectsById.set(o.objectId, o);
          });
          return objects;
        });
        objectsPromise = request;
        return request;
      },

      // ---- Visibility ------------------------------------------------------

      hide:    function (x) { this.setVisible(x, false); },
      show:    function (x) { this.setVisible(x, true); },
      showAll: function () { Module._show_all_c(); },
      hideAll: function () { Module._hide_all_c(); },
      setVisible: function (x, visible) {
        withIdArray(resolveIds(x), function (ptr, n) {
          Module._ifcv_set_visible_c(ptr, n, visible ? 1 : 0);
        });
      },
      // Take objects out of the scene for good: they are no longer drawn,
      // picked, framed or listed by getObjects(), and showAll() does not
      // bring them back. This is how an element whose geometry changed is
      // refreshed: add its new geometry (appendPart), then remove the old
      // objects. A GlobalId stands for every object of that product. A model
      // left with no object leaves the scene and frees its GPU memory;
      // returns how many did.
      removeObjects: function (x) {
        const items = x === null || x === undefined ? [] : (Array.isArray(x) ? x : [x]);
        const ids = [];
        items.forEach(function (item) {
          if (typeof item === 'string' && objectsByGuid && objectsByGuid.has(item)) {
            objectsByGuid.get(item).forEach(function (o) { ids.push(o.objectId); });
          } else {
            resolveIds(item).forEach(function (id) { ids.push(id); });
          }
        });
        if (!ids.length) return 0;
        const gone = new Set(ids);
        const deselects = this.getSelection().some(function (id) { return gone.has(id); });
        let dropped = 0;
        withIdArray(ids, function (ptr, n) {
          dropped = Module._ifcv_remove_objects_c(ptr, n);
        });
        // A removed object leaves the selection; listeners hear of it.
        if (deselects) Module.__ifcvOnSelectionChange();
        // The cached element table no longer matches the scene.
        if (objectsById) gone.forEach(function (id) { objectsById.delete(id); });
        if (objectsByGuid) {
          objectsByGuid.forEach(function (rows, guid) {
            const kept = rows.filter(function (o) { return !gone.has(o.objectId); });
            if (kept.length) {
              objectsByGuid.set(guid, kept);
              objectIndex.set(guid, kept[kept.length - 1].objectId);
            } else {
              objectsByGuid.delete(guid);
              objectIndex.delete(guid);
            }
          });
        }
        objectsPromise = null;
        return dropped;
      },
      // The hidden objectIds, ascending. Removed objects are not hidden.
      getHidden: function () {
        return readIdArray(function (ptr, max) {
          return Module._ifcv_get_hidden_c(ptr, max);
        });
      },
      // Selection-driven visibility, matching the H / Shift+H / Alt+H hotkeys.
      hideSelected:    function () { Module._hide_selected_c(); },
      isolateSelected: function () { Module._isolate_selected_c(); },

      // The white-on-dark halo drawn around selected objects (on by default).
      // The renderer also tints the selection blue, which says nothing when
      // the object is already blue — hence a cue that does not depend on the
      // object's colour. Turn it off to get the tint alone.
      setSelectionOutline: function (on) {
        Module._ifcv_set_selection_outline_c(on ? 1 : 0);
      },
      selectionOutlineEnabled: function () {
        return Module._ifcv_selection_outline_is_on_c() !== 0;
      },

      // ---- Colour ----------------------------------------------------------

      // Paint objects a flat colour, replacing whatever the model baked in.
      // `color` is '#rrggbb' / '#rrggbbaa' / {r,g,b,a}, or null to restore the
      // model's own colour. An alpha below 255 makes the object translucent —
      // it moves to the transparent pass on the next frame.
      setColor: function (x, color) {
        const rgba = packColor(color);
        withIdArray(resolveIds(x), function (ptr, n) {
          Module._ifcv_set_color_c(ptr, n, rgba);
        });
      },
      // Drop every override in the scene at once.
      clearColors: function () { Module._ifcv_clear_colors_c(); },

      // Surface finish, each 0..1: { specular, gloss, reflect }.
      //   specular  strength of the key light's highlight
      //   gloss     0 broad .. 1 tight highlight
      //   reflect   sky reflection at grazing angles (glass ~0.9)
      // Or a preset name: 'matte', 'glass', 'satin', 'polished', 'metal'.
      // null / 'matte' restores the default.
      setMaterial: function (x, m) {
        const PRESETS = {
          matte:    null,
          satin:    { specular: 0.25, gloss: 0.35, reflect: 0.0 },
          polished: { specular: 0.6,  gloss: 0.75, reflect: 0.35 },
          metal:    { specular: 0.9,  gloss: 0.6,  reflect: 0.6 },
          glass:    { specular: 0.9,  gloss: 0.9,  reflect: 0.9 },
        };
        if (typeof m === 'string') {
          if (!(m in PRESETS)) throw new Error('unknown material: ' + m);
          m = PRESETS[m];
        }
        const b = function (v) { return Math.round(Math.max(0, Math.min(1, +v || 0)) * 255); };
        const packed = m ? ((b(m.specular) | (b(m.gloss) << 8) | (b(m.reflect) << 16)) >>> 0) : 0;
        withIdArray(resolveIds(x), function (ptr, n) {
          Module._ifcv_set_material_c(ptr, n, packed);
        });
      },
      clearMaterials: function () { Module._ifcv_clear_materials_c(); },

      // Move objects by a world offset [dx, dy, dz] in metres (null = back in
      // place) without changing their placement. Cheap enough to call every
      // frame for many objects. Culling and picking keep the unmoved bounds.
      setOffset: function (x, offset) {
        const o = offset || [0, 0, 0];
        withIdArray(resolveIds(x), function (ptr, n) {
          Module._ifcv_set_offset_c(ptr, n, +o[0] || 0, +o[1] || 0, +o[2] || 0);
        });
      },
      clearOffsets: function () { Module._ifcv_clear_offsets_c(); },

      // Turn objects about an axis: { origin, axis, angle }. `origin` is a
      // world point on the axis (metres), `axis` its direction (default
      // [0, 0, 1], straight up) and `angle` is in degrees, right-handed about
      // the axis. null, or an angle of 0, puts them back. For moving parts:
      //   viewer.setRotation(slewingUnitIds, { origin: mastBase, angle: 120 });
      // The turn is applied before setOffset, so the two together give any
      // rigid move. Cheap enough to call every frame. A turned object is
      // always drawn (no culling); picking keeps the unturned bounds.
      setRotation: function (x, r) {
        if (typeof Module._ifcv_set_rotation_c !== 'function') {
          throw new Error('setRotation needs a newer IfcViewerWeb.wasm');
        }
        r = r || {};
        const o = r.origin || [0, 0, 0];
        const a = r.axis || [0, 0, 1];
        const angle = (+r.angle || 0) * Math.PI / 180;
        withIdArray(resolveIds(x), function (ptr, n) {
          Module._ifcv_set_rotation_c(ptr, n, +o[0] || 0, +o[1] || 0, +o[2] || 0,
                                      +a[0] || 0, +a[1] || 0, +a[2] || 0, angle);
        });
      },
      clearRotations: function () {
        if (typeof Module._ifcv_clear_rotations_c === 'function') Module._ifcv_clear_rotations_c();
      },

      // ---- Scripted section planes ----------------------------------------------

      // Replace the section planes (up to six). Each is { normal, point } or
      // { normal, offset }: it cuts away the side `normal` points to, through
      // `point` (or where dot(normal, p) + offset = 0). Pass [] to clear.
      // Options: { gizmo } shows the planes' arrows (default false).
      setSectionPlanes: function (planes, options) {
        planes = (planes || []).slice(0, 6);
        const v = new Float32Array(Math.max(planes.length, 1) * 4);
        planes.forEach(function (p, i) {
          const n = p.normal;
          const d = p.point !== undefined
            ? -(n[0] * p.point[0] + n[1] * p.point[1] + n[2] * p.point[2])
            : +(p.offset || 0);
          v.set([+n[0], +n[1], +n[2], d], i * 4);
        });
        const ptr = Module._malloc(v.byteLength);
        try {
          Module.HEAPF32.set(v, ptr >>> 2);
          Module._ifcv_set_section_planes_c(ptr, planes.length, options && options.gizmo ? 1 : 0);
        } finally {
          Module._free(ptr);
        }
      },
      getSectionPlanes: function () {
        const ptr = Module._malloc(24 * 4);
        try {
          const n = Module._ifcv_get_section_planes_c(ptr);
          const v = Module.HEAPF32.subarray(ptr >>> 2, (ptr >>> 2) + n * 4);
          const out = [];
          for (let i = 0; i < n; i++) {
            out.push({ normal: Array.from(v.subarray(i * 4, i * 4 + 3)), offset: v[i * 4 + 3] });
          }
          return out;
        } finally {
          Module._free(ptr);
        }
      },
      // Keep only what lies inside the box [min, max] (world, metres): six
      // planes. Animate the box to sweep a cutaway through the model.
      setSectionBox: function (min, max, options) {
        if (!min || !max) { api.setSectionPlanes([], options); return; }
        api.setSectionPlanes([
          { normal: [ 1, 0, 0], point: max }, { normal: [-1, 0, 0], point: min },
          { normal: [ 0, 1, 0], point: max }, { normal: [ 0, -1, 0], point: min },
          { normal: [ 0, 0, 1], point: max }, { normal: [ 0, 0, -1], point: min },
        ], options);
      },

      // ---- 4D schedule -------------------------------------------------------

      // Put objects on a timeline. `tasks` is a list of
      //   { ids, start, finish, kind, color, effect }
      // ids: object ids or GlobalIds (as setColor takes). start / finish: Dates,
      // date strings or plain numbers (days). kind: 'construct' (default),
      // 'demolish' or 'temporary'. color: the tint while the task runs, as
      // setColor takes; its alpha is the tint strength; null keeps the model
      // colour. Defaults per kind: amber, red, grey. effect: 'none' (default),
      // 'grow' (rises from its base while the task runs; a demolition sinks
      // from the top) or 'drop' (lowered into place from dropHeight above).
      // Then setScheduleTime(t) shows the building at t:
      //   construct  hidden (or ghosted) before, tinted during, built after
      //   demolish   normal before, tinted during, gone after
      //   temporary  there only while it runs
      // Options: { ghost, dropHeight }: the alpha of construction not yet
      // started (0 hides it) and how high a 'drop' starts, in metres.
      // Returns { start, finish } of the whole schedule.
      setSchedule: function (tasks, options) {
        const KINDS = { construct: 1, demolish: 2, temporary: 3 };
        const EFFECTS = { none: 0, grow: 1, drop: 2 };
        const DEFAULT_COLOR = { 1: '#E0A33AE6', 2: '#C0392BE6', 3: '#7F8C8DE6' };
        let lo = Infinity, hi = -Infinity;
        const recs = [];
        (tasks || []).forEach(function (t) {
          const kind = KINDS[t.kind || 'construct'];
          if (!kind) throw new Error('unknown schedule kind: ' + t.kind);
          const effect = EFFECTS[t.effect || 'none'];
          if (effect === undefined) throw new Error('unknown schedule effect: ' + t.effect);
          const s = scheduleDay(t.start), f = scheduleDay(t.finish);
          lo = Math.min(lo, s); hi = Math.max(hi, f);
          const color = t.color === null ? 0 : packColor(t.color || DEFAULT_COLOR[kind]);
          resolveIds(t.ids).forEach(function (id) { recs.push([id, s, f, kind | (effect << 4), color]); });
        });
        scheduleOrigin = isFinite(lo) ? lo : 0;
        const buf = new ArrayBuffer(recs.length * 20);
        const u32 = new Uint32Array(buf), f32 = new Float32Array(buf);
        recs.forEach(function (r, i) {
          u32[i * 5] = r[0] >>> 0;
          f32[i * 5 + 1] = r[1] - scheduleOrigin;
          f32[i * 5 + 2] = r[2] - scheduleOrigin;
          u32[i * 5 + 3] = r[3];
          u32[i * 5 + 4] = r[4] >>> 0;
        });
        const ptr = Module._malloc(Math.max(buf.byteLength, 4));
        try {
          Module.HEAPU8.set(new Uint8Array(buf), ptr);
          Module._ifcv_set_schedule_c(ptr, recs.length);
        } finally {
          Module._free(ptr);
        }
        if (options) api.setScheduleOptions(options);
        return { start: lo, finish: hi };
      },
      clearSchedule: function () { Module._ifcv_set_schedule_c(0, 0); },
      // Show the schedule at `t` (a Date, a date string or days, as setSchedule
      // took them). Cheap enough to call every frame.
      setScheduleTime: function (t) {
        Module._ifcv_set_schedule_time_c(scheduleDay(t) - scheduleOrigin);
      },
      setScheduleOptions: function (o) {
        o = o || {};
        Module._ifcv_set_schedule_options_c(o.ghost !== undefined ? +o.ghost : -1,
                                            o.dropHeight !== undefined ? +o.dropHeight : -1);
      },

      // ---- Scene -----------------------------------------------------------

      // Drops every model. The element table goes with them, so GlobalIds stop
      // resolving until the next getObjects().
      clearScene: function () {
        ++sceneEpoch;
        objectIndex = null;
        objectsById = null;
        objectsByGuid = null;
        objectsPromise = null;
        // A stream cut short by the clear has no .ifcview to hand over.
        pendingSidecars.forEach(function (resolve) { resolve(null); });
        pendingSidecars.clear();
        Module.__ifcvSources = [];
        if (Module._clear_scene_c) Module._clear_scene_c();
      },
      toggleXray:   function () { Module._toggle_xray_c(); },
      xrayActive:   function () { return Module._xray_is_active_c() !== 0; },

      // Sparse RGB line grids. A default "base" grid is created with the GPU
      // app, hidden unless create() gets grid: true. upsertGrid replaces a grid
      // with the same id.
      //   viewer.upsertGrid({ id: 'floor', plane: 'xy', origin: [0, 0, 0],
      //                       spacing: 5, divisions: 20, opacity: 0.55 });
      setGridVisible: function (visible) {
        if (Module._set_grid_visible_c) Module._set_grid_visible_c(visible ? 1 : 0);
      },
      gridVisible: function () {
        return Module._grid_is_visible_c ? Module._grid_is_visible_c() !== 0 : true;
      },
      toggleGrid: function () {
        if (Module._toggle_grid_c) Module._toggle_grid_c();
      },

      // Blender floor axes through the scene origin. `size` is metres either
      // side along X (red) and Y (green). There is no Z line. They fade into
      // the background with the grid. A number is that size; an object may
      // also set `visible`. Default size is 1000.
      //   viewer.setOriginAxes(1000);
      //   viewer.setOriginAxes({ size: 2500, visible: true });
      setOriginAxes: function (opts) {
        if (typeof opts === 'number') opts = { size: opts };
        opts = opts || {};
        if (opts.size != null && Module._set_origin_axes_size_c) {
          Module._set_origin_axes_size_c(Number(opts.size));
        }
        if (opts.visible != null) this.setOriginAxesVisible(!!opts.visible);
        return { size: this.originAxesSize(), visible: this.originAxesVisible() };
      },
      originAxesSize: function () {
        return Module._origin_axes_size_c ? Module._origin_axes_size_c() : 1000;
      },
      setOriginAxesVisible: function (visible) {
        if (Module._set_origin_axes_visible_c) Module._set_origin_axes_visible_c(visible ? 1 : 0);
      },
      // The small X/Y/Z gizmo in the corner of the view (create option cornerAxis).
      setCornerAxisVisible: function (visible) {
        if (Module._ifcv_set_corner_axis_visible_c) Module._ifcv_set_corner_axis_visible_c(visible ? 1 : 0);
      },
      cornerAxisVisible: function () {
        return Module._ifcv_corner_axis_visible_c ? Module._ifcv_corner_axis_visible_c() !== 0 : true;
      },
      originAxesVisible: function () {
        return Module._origin_axes_visible_c ? Module._origin_axes_visible_c() !== 0 : false;
      },
      toggleOriginAxes: function () {
        if (Module._toggle_origin_axes_c) Module._toggle_origin_axes_c();
      },

      // Floor fade for the grid and the X/Y axes. `near` and `far` are
      // multiples of the camera distance: 0.35 starts the fade at 35% of
      // the view distance, 2.2 finishes it at 2.2× that distance. `mode` is
      // 'linear' or 'exp2'. The colour is the background. Off leaves the
      // floor at full strength out to the grid edge.
      //   viewer.setFog({ near: 0.35, far: 2.2 });
      //   viewer.setFog(false);
      setFog: function (opts) {
        if (typeof opts === 'boolean') opts = { enabled: opts };
        opts = opts || {};
        const cur = this.fog();
        const enabled = opts.enabled != null ? !!opts.enabled : cur.enabled;
        let mode = cur.mode;
        if (opts.mode === 'exp2' || opts.mode === 2) mode = 2;
        else if (opts.mode === 'linear' || opts.mode === 1) mode = 1;
        const near = opts.near != null ? Number(opts.near) : cur.near;
        const far = opts.far != null ? Number(opts.far) : cur.far;
        const density = opts.density != null ? Number(opts.density) : cur.density;
        if (Module._set_fog_c) Module._set_fog_c(enabled ? 1 : 0, mode, near, far, density);
        return this.fog();
      },
      fog: function () {
        const fallback = { enabled: true, mode: 1, near: 0.35, far: 2.2, density: 0.002 };
        if (!Module._get_fog_c) return fallback;
        const ptr = Module._malloc(5 * 4);
        try {
          Module._get_fog_c(ptr);
          const d = Module.HEAPF32.subarray(ptr >>> 2, (ptr >>> 2) + 5);
          return {
            enabled: d[0] !== 0,
            mode: d[1] >= 1.5 ? 2 : 1,
            near: d[2],
            far: d[3],
            density: d[4],
          };
        } finally {
          Module._free(ptr);
        }
      },
      setFogVisible: function (visible) {
        if (Module._set_fog_enabled_c) Module._set_fog_enabled_c(visible ? 1 : 0);
      },
      fogVisible: function () {
        return Module._fog_is_enabled_c ? Module._fog_is_enabled_c() !== 0 : true;
      },
      toggleFog: function () {
        if (Module._toggle_fog_c) Module._toggle_fog_c();
      },

      // CSS pixels of a world point on the canvas, y down from the canvas
      // top-left. Null when the point is behind the camera. World (0,0,0) is
      // where the false origin (the survey marker) is drawn. The axes cross
      // at worldOrigin().
      projectWorld: function (xyz) {
        xyz = xyz || [0, 0, 0];
        const ptr = Module._malloc(2 * 4);
        try {
          if (!Module._ifcv_project_world_c(xyz[0], xyz[1], xyz[2], ptr)) return null;
          const f = Module.HEAPF32.subarray(ptr >>> 2, (ptr >>> 2) + 2);
          return { x: f[0], y: f[1] };
        } finally {
          Module._free(ptr);
        }
      },

      // ---- Measure ---------------------------------------------------------

      // The surface under a canvas point (CSS px): resolves with
      // { objectId, point, normal } in world coordinates, or null on a miss.
      pickSurface: function (x, y) {
        return new Promise(function (resolve) {
          const token = ++surfacePickToken;
          pendingSurfacePicks.set(token, resolve);
          Module._ifcv_pick_surface_c(token, x, y);
        });
      },
      // The length tool's readout of world points ([x, y, z] each), with their
      // surface normals when given: { lines, segments }. Each segment is
      // { a, b, color, dashed, label }, drawn from a to b with the label at its
      // middle. 2 points: the distance and ΔX/ΔY/ΔZ (and the perpendicular
      // distance between near-parallel surfaces); 3: the angle and triangle
      // area; 4 or more: the polygon area and perimeter.
      measure: function (points, normals) {
        const n = points.length;
        const flat = function (rows) {
          const out = new Float32Array(Math.max(1, rows.length * 3));
          rows.forEach(function (p, i) { out[3 * i] = p[0]; out[3 * i + 1] = p[1]; out[3 * i + 2] = p[2]; });
          return out;
        };
        const withNormals = Array.isArray(normals) && normals.length === n && normals.every(Boolean);
        let json = '';
        writeFloats(function (pp) {
          if (!withNormals) { json = Module.UTF8ToString(Module._ifcv_measure_c(pp, 0, n)); return; }
          writeFloats(function (np) {
            json = Module.UTF8ToString(Module._ifcv_measure_c(pp, np, n));
          }, flat(normals));
        }, flat(points));
        return JSON.parse(json);
      },
      // Total volume in m³ of objects' meshes (default: the selection).
      volumeOf: function (x) {
        const ids = x === undefined ? api.getSelection() : resolveIds(x);
        return withIdArray(ids, function (ptr, n) { return Module._ifcv_volume_c(ptr, n); });
      },

      // Pin `el` on the survey marker (the false origin, viewer 0, 0, 0). It
      // stays hidden until the marker is clicked; another click on it, or a
      // click anywhere else on the canvas, hides it again. The text is the
      // false origin in the federation unit, grid north, and whether it was
      // guessed or set. When the point moves, the line leads with how far.
      // Hidden while the axes themselves are hidden. Returns an unbind fn.
      bindOriginReadout: function (el) {
        if (!el) return function () {};
        const viewerApi = this;
        const canvas = opts.canvas;
        const HIT_PX = 18;
        const CLICK_SLOP_PX = 4;
        let open = false;
        let down = null;
        let prev = null;
        let movedUntil = 0;
        let movedNote = '';
        const onDown = function (ev) {
          down = ev.button === 0 ? { x: ev.clientX, y: ev.clientY } : null;
        };
        const onUp = function (ev) {
          if (!down || ev.button !== 0) return;
          const dragged = Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > CLICK_SLOP_PX;
          down = null;
          if (dragged || !viewerApi.originAxesVisible()) return;
          const screen = viewerApi.projectWorld([0, 0, 0]);
          const rect = canvas.getBoundingClientRect();
          const hit = !!screen && Math.hypot(ev.clientX - rect.left - screen.x,
                                             ev.clientY - rect.top - screen.y) <= HIT_PX;
          open = hit ? !open : false;
          if (!open) el.hidden = true;
        };
        canvas.addEventListener('pointerdown', onDown);
        canvas.addEventListener('pointerup', onUp);
        el.hidden = true;
        const tickReadout = function (viewer) {
          if (!viewer.originAxesVisible()) {
            el.hidden = true;
            return;
          }
          const origin = viewer.getFalseOrigin();
          const unit = origin.unit || 'm';
          const now = performance.now();
          if (prev && originMoved(prev, origin)) {
            const dx = origin.xyz[0] - prev.xyz[0];
            const dy = origin.xyz[1] - prev.xyz[1];
            const dz = origin.xyz[2] - prev.xyz[2];
            movedNote = 'moved ' + fmtCoord(Math.hypot(dx, dy, dz)) + ' ' + unit;
            movedUntil = now + 6000;
          }
          prev = { xyz: origin.xyz.slice(), rzDeg: origin.rzDeg, explicit: origin.explicit };
          if (!open) {
            el.hidden = true;
            return;
          }
          const moving = now < movedUntil;
          const xyz = fmtCoord(origin.xyz[0]) + ', ' +
            fmtCoord(origin.xyz[1]) + ', ' +
            fmtCoord(origin.xyz[2]) + ' ' + unit;
          const how = origin.explicit ? 'set' :
            (originShifted(origin.xyz) || Math.abs(origin.rzDeg) > 1e-3 ? 'guessed' : 'none yet');
          const rect = canvas.getBoundingClientRect();
          const screen = viewer.projectWorld([0, 0, 0]);
          const onScreen = screen &&
            screen.x >= 8 && screen.y >= 8 &&
            screen.x <= rect.width - 8 && screen.y <= rect.height - 8;
          el.textContent = 'false origin ' + xyz + '\n' +
            'grid north ' + origin.rzDeg.toFixed(2) + '° · ' + how +
            (moving ? ' · ' + movedNote : '') +
            (onScreen ? '' : ' · off screen');
          el.classList.toggle('moved', moving);
          el.classList.toggle('docked', !onScreen);
          el.hidden = false;
          if (onScreen) {
            const right = screen.x + 22 + el.offsetWidth <= rect.width;
            el.style.left = (rect.left + (right ? screen.x + 12
                                                : screen.x - 32 - el.offsetWidth)) + 'px';
            el.style.top = (rect.top + screen.y) + 'px';
          } else {
            el.style.left = (rect.left + 12) + 'px';
            el.style.top = (rect.top + 36) + 'px';
          }
        };
        frameListeners.push(tickReadout);
        return function () {
          const i = frameListeners.indexOf(tickReadout);
          if (i >= 0) frameListeners.splice(i, 1);
          canvas.removeEventListener('pointerdown', onDown);
          canvas.removeEventListener('pointerup', onUp);
          el.hidden = true;
        };
      },
      // `origin` is in world metres, like the floor axes and the models, so a
      // grid stays put when the false origin changes.
      upsertGrid: function (definition) {
        var grid = normalizeGridDefinition(definition || {});
        if (!grid.id) throw new Error('Grid definition requires an id.');
        gridRegistry[grid.id] = grid;
        upsertGridWasm(Module, grid);
        return Object.assign({}, grid);
      },
      removeGrid: function (id) {
        if (!id || !gridRegistry[id]) return false;
        delete gridRegistry[id];
        removeGridWasm(Module, id);
        if (Module._viewer_request_frame) Module._viewer_request_frame();
        return true;
      },
      clearGrids: function () {
        gridRegistry = Object.create(null);
        if (Module._grid_clear_c) Module._grid_clear_c();
        if (Module._viewer_request_frame) Module._viewer_request_frame();
      },
      listGrids: function () {
        return Object.keys(gridRegistry).map(function (id) {
          return Object.assign({}, gridRegistry[id]);
        });
      },
      applyGrids: function (definitions) {
        gridRegistry = Object.create(null);
        if (Module._grid_clear_c) Module._grid_clear_c();
        var applied = [];
        for (var i = 0; i < (definitions || []).length; i++) {
          var grid = normalizeGridDefinition(definitions[i] || {});
          if (!grid.id) continue;
          gridRegistry[grid.id] = grid;
          upsertGridWasm(Module, grid);
          applied.push(Object.assign({}, grid));
        }
        if (Module._viewer_request_frame) Module._viewer_request_frame();
        return applied;
      },

      // Backface culling of opaque geometry (on by default). Turn it off to
      // draw back faces too, for models whose faces are single-sided or wound
      // the wrong way round and would otherwise show holes.
      setBackfaceCulling: function (on) {
        Module._ifcv_set_backface_culling_c(on ? 1 : 0);
      },
      backfaceCullingEnabled: function () {
        return Module._ifcv_backface_culling_is_on_c() !== 0;
      },

      // ---- Section caps ----------------------------------------------------

      // Fill the cross-section where a section plane cuts through a solid, so
      // a cut wall or slab reads as solid instead of hollow (on by default).
      // Caps are never drawn in x-ray. Only closed meshes cap correctly. A
      // transparent object's cap is filled at the object's own opacity, so
      // you see through it; the hatch and outline keep theirs.
      setSectionCaps: function (on) {
        Module._ifcv_set_section_caps_c(on ? 1 : 0);
      },
      sectionCapsEnabled: function () {
        return Module._ifcv_section_caps_is_on_c() !== 0;
      },

      // How the caps are drawn. Any subset of:
      //   hatch      'diagonal' (default), 'cross' or 'none'
      //   spacing    CSS pixels between hatch lines (default 8); fixed on
      //              screen, so it does not change as you zoom
      //   lineWidth  CSS pixels (default 1)
      //   color      hatch line colour, as setColor takes it; its alpha is
      //              the line opacity (default '#0000008c')
      //   fill       cap colour, or null (default) for the cut object's own
      //              colour; an alpha below 255 blends the two
      //   outlineWidth  CSS pixels of the bold line along the cut edge
      //                 (default 2, at most 6 device pixels); 0 for none
      //   outlineColor  its colour (default '#000000')
      // The outline separates touching cut objects by colour and opacity
      // alone, so neighbours that share both get no line between them.
      // Omitted fields keep their current value.
      setSectionCapStyle: function (style) {
        style = style || {};
        if (style.hatch !== undefined && SECTION_CAP_HATCHES.indexOf(style.hatch) < 0) {
          throw new Error('setSectionCapStyle: hatch must be one of ' +
                          SECTION_CAP_HATCHES.join(', ') + ', got ' + style.hatch);
        }
        Object.keys(sectionCapStyle).forEach(function (k) {
          if (style[k] !== undefined) sectionCapStyle[k] = style[k];
        });
        const c = packColor(sectionCapStyle.color);
        const f = packColor(sectionCapStyle.fill);
        const o = packColor(sectionCapStyle.outlineColor);
        const ch = function (rgba, shift) { return ((rgba >>> shift) & 0xFF) / 255; };
        Module._ifcv_set_section_cap_style_c(
          SECTION_CAP_HATCHES.indexOf(sectionCapStyle.hatch),
          sectionCapStyle.spacing, sectionCapStyle.lineWidth,
          ch(c, 0), ch(c, 8), ch(c, 16), ch(c, 24),
          ch(f, 0), ch(f, 8), ch(f, 16), ch(f, 24),
          sectionCapStyle.outlineWidth,
          ch(o, 0), ch(o, 8), ch(o, 16), ch(o, 24));
      },

      // Model bookkeeping (ordered by load). Progress is per-model chunk counts.
      modelCount: function () { return Module._ifcv_model_count_c ? Module._ifcv_model_count_c() : 0; },
      modelProgress: function (i) {
        return {
          resident: Module._ifcv_model_resident_c ? Module._ifcv_model_resident_c(i) : 0,
          total:    Module._ifcv_model_total_c    ? Module._ifcv_model_total_c(i)    : 0,
        };
      },
      bytes: function () {
        return {
          total:  Module._ifcv_bytes_total_c  ? Module._ifcv_bytes_total_c()  : 0,
          needed: Module._ifcv_bytes_needed_c ? Module._ifcv_bytes_needed_c() : 0,
          loaded: Module._ifcv_bytes_loaded_c ? Module._ifcv_bytes_loaded_c() : 0,
        };
      },

      // The latest frame's statistics — what BonsaiViewer's status bar shows.
      // `vram` is the streamed-geometry cache: bytes held by resident chunks,
      // the pool's current capacity, and the budget it may grow to (0 while
      // unbounded). `workingSet` is what the camera wants resident: chunks in
      // view and large enough to draw, how many of those are not resident,
      // and their size — transiently non-zero after a camera move, and
      // persistently non-zero when the scene does not fit in GPU memory
      // (unload a model to make room). Null before the first frame.
      stats: function () {
        const n = 13;
        const ptr = Module._malloc(n * 8);
        try {
          if (!Module._ifcv_get_frame_stats_c(ptr, n)) return null;
          const d = Module.HEAPF64.subarray(ptr >>> 3, (ptr >>> 3) + n);
          return {
            fps: d[0],
            frameTimeMs: d[1],
            objects:   { visible: d[3], total: d[2] },
            triangles: { visible: d[5], total: d[4] },
            drawCalls: d[6],
            vram: { usedBytes: d[7], capacityBytes: d[8], budgetBytes: d[9] },
            workingSet: { chunks: d[10], chunksMissing: d[11], missingBytes: d[12] },
          };
        } finally {
          Module._free(ptr);
        }
      },

      // GPU residency per model, by source id. Unloading frees everything
      // the model holds on the GPU while it stays in the scene (its
      // visibility untouched); loading brings it back, streaming the
      // geometry in again on demand. loadModel resolves false when the
      // device cannot fit the model's buffers. This is the lever when
      // stats().workingSet.chunksMissing stays above zero.
      unloadModel: function (sourceId) { Module._ifcv_unload_model_c(sourceId | 0); },
      loadModel: function (sourceId) { return Module._ifcv_load_model_c(sourceId | 0) !== 0; },
      modelUnloaded: function (sourceId) { return Module._ifcv_model_unloaded_c(sourceId | 0) !== 0; },
      modelVramBytes: function (sourceId) { return Module._ifcv_model_vram_bytes_c(sourceId | 0); },

      registerFileSource: registerFile,
      registerUrlSource: registerUrl,

      // Add a model to the scene. `replace: true` drops the current scene first;
      // otherwise it appends (a lightweight federation of streamed models).
      // Returns the source id: the federation handle for this model. It is
      // valid immediately, before the model has streamed, so a transform or
      // name can be set against it right away — see setModelTransform.
      addFile: async function (file, o) {
        assertSidecarHead(await readSidecarHead(file), sidecarFormatVersion);
        if (o && o.replace) this.clearScene();
        const sid = registerFile(file);
        if (o && o.name) this.setModelName(sid, o.name);
        Module._load_ifcview_from_source_c(sid);
        objectsPromise = null;
        return sid;
      },
      // Stream a model in from tessellated shapes, as the desktop loads an
      // .ifc on first open: one mesh per distinct representation, one instance
      // per placement, and, if asked, the .ifcview for the next open.
      //
      //   const { sourceId, sessionModelId } = viewer.streamBegin({ name });
      //   viewer.streamShapes(sessionModelId, shapes);   // as many times as needed
      //   const ifcview = await viewer.streamEnd(sessionModelId, { georef, sidecar: true });
      //
      // streamBegin mints a source id, valid at once like addFile's; pass
      // `sourceId` to add the model to a source that is already in the scene.
      // A shape is { geometryId, verts (Float64Array, xyz), faces (Int32Array),
      // materialIds (Int32Array, one per triangle), materials (Float32Array,
      // rgba per material), placement (Float64Array, 4x4 column-major), id,
      // guid, name, type }. A shape may leave verts empty when its geometryId
      // was streamed before. The model is drawn when streamEnd runs, and
      // onModelLoaded fires then.
      streamBegin: function (o) {
        o = o || {};
        objectsPromise = null;
        let sourceId = o.sourceId;
        if (sourceId == null) {
          sourceId = Module.__ifcvSources.length;
          Module.__ifcvSources.push({ file: null, url: null, size: 0, stream: true });
          if (o.name) this.setModelName(sourceId, o.name);
        }
        const sessionModelId = Module._ifcv_stream_begin_c(sourceId | 0) >>> 0;
        if (!sessionModelId) throw new Error('viewer: not ready to stream a model');
        return { sourceId: sourceId, sessionModelId: sessionModelId };
      },
      streamShapes: function (sessionModelId, shapes) {
        for (let i = 0; i < shapes.length; ++i) {
          const s = shapes[i];
          const verts = s.verts || new Float64Array(0);
          const faces = s.faces || new Int32Array(0);
          const materialIds = s.materialIds || new Int32Array(0);
          const materials = s.materials || new Float32Array(0);
          const strings = [s.geometryId || '', s.guid || '', s.name || '', s.type || '']
            .map(function (text) { return utf8.encode(text); });
          const placementAt = 0;
          const vertsAt = placementAt + 128;
          const facesAt = align8(vertsAt + verts.length * 8);
          const materialIdsAt = align8(facesAt + faces.length * 4);
          const materialsAt = align8(materialIdsAt + materialIds.length * 4);
          let stringAt = align8(materialsAt + materials.length * 4);
          const total = strings.reduce(function (sum, b) { return sum + b.length + 1; }, stringAt);
          const base = shapeBlock(total);
          Module.HEAPF64.set(s.placement, (base + placementAt) >>> 3);
          Module.HEAPF64.set(verts, (base + vertsAt) >>> 3);
          Module.HEAPU32.set(faces, (base + facesAt) >>> 2);
          Module.HEAPU32.set(materialIds, (base + materialIdsAt) >>> 2);
          Module.HEAPF32.set(materials, (base + materialsAt) >>> 2);
          const stringPtrs = strings.map(function (b) {
            const at = base + stringAt;
            Module.HEAPU8.set(b, at);
            Module.HEAPU8[at + b.length] = 0;
            stringAt += b.length + 1;
            return at;
          });
          Module._ifcv_stream_shape_c(sessionModelId >>> 0, stringPtrs[0],
            base + vertsAt, verts.length / 3, base + facesAt, faces.length / 3,
            base + materialIdsAt, materialIds.length, base + materialsAt, materials.length / 4,
            base + placementAt, s.id | 0, stringPtrs[1], stringPtrs[2], stringPtrs[3]);
        }
      },
      // `georef` is the model's { hasCoordinateOperation, matrix (16,
      // column-major, metres), projectLengthToMeters, mapUnitToMeters }, as
      // getModelGeoref returns it. Resolves with the .ifcview bytes when
      // `sidecar` is set, else (or when there is no geometry) with null.
      streamEnd: function (sessionModelId, o) {
        o = o || {};
        const g = o.georef || {};
        const ptr = Module._malloc(19 * 8);
        let done = Promise.resolve(null);
        if (o.sidecar) {
          done = new Promise(function (resolve) { pendingSidecars.set(sessionModelId >>> 0, resolve); });
        }
        try {
          const d = Module.HEAPF64.subarray(ptr >>> 3, (ptr >>> 3) + 19);
          d.fill(0);
          d[1] = d[6] = d[11] = d[16] = 1;
          if (g.hasCoordinateOperation && g.matrix) {
            d[0] = 1;
            d.set(g.matrix, 1);
          }
          d[17] = g.projectLengthToMeters || 1;
          d[18] = g.mapUnitToMeters || 1;
          Module._ifcv_stream_end_c(sessionModelId >>> 0, ptr, o.sidecar ? 1 : 0);
        } finally {
          Module._free(ptr);
        }
        objectsPromise = null;
        return done;
      },
      // Drop a stream that will not finish (the conversion failed).
      streamCancel: function (sessionModelId) {
        const resolve = pendingSidecars.get(sessionModelId >>> 0);
        if (resolve) resolve(null);
        pendingSidecars.delete(sessionModelId >>> 0);
        Module._ifcv_stream_cancel_c(sessionModelId >>> 0);
      },
      // `cache: true` keeps a local OPFS copy filled from the viewer's own
      // ranged reads (see the OPFS model cache section above): the next visit
      // loads it with zero geometry traffic, and a complete copy still opens
      // when the server is unreachable. Falls back to plain URL streaming
      // wherever the cache cannot help (no OPFS, no validators from the
      // server, another tab already filling this entry).
      addUrl: async function (url, o) {
        if (o && o.replace) this.clearScene();
        // With cache enabled, a complete local copy that HEAD still validates
        // (or, offline, any complete copy) opens without a byte of the file
        // crossing the network: cachedUrlSource has already checked its
        // header. Anything else reads the header from the URL first, so a
        // file of the wrong sidecar format fails before it is streamed.
        const cached = (o && o.cache)
          ? await cachedUrlSource(url, sidecarFormatVersion).catch(() => null)
          : null;
        if (!(cached && cached.file)) {
          assertSidecarHead(await readSidecarHead(url), sidecarFormatVersion);
        }
        let sid;
        if (cached) {
          const src = cached.file || cached.source;
          sid = Module.__ifcvSources.length;
          Module.__ifcvSources.push({ file: src, url: null, size: src.size });
        } else {
          sid = await registerUrl(url);
        }
        if (o && o.name) this.setModelName(sid, o.name);
        Module._load_ifcview_from_source_c(sid);
        objectsPromise = null;
        return sid;
      },
      // Append the small sample baked into the wasm (a slab, a wall and a
      // beam). It is read from memory, not a source, so there is no source id
      // to return. Returns false if this build has no sample to load.
      loadSample: function () {
        if (!Module._load_sample_c) return false;
        objectIndex = null;
        objectsById = null;
        objectsByGuid = null;
        objectsPromise = null;
        return Module._load_sample_c() !== 0;
      },

      // What the OPFS cache holds: [{url, size, cachedBytes, complete}] plus
      // the browser's storage estimate. Entries whose ledger has not caught
      // up with the last few reads under-report slightly; nothing over-reports.
      cacheInfo: async function () {
        const out = { entries: [], estimate: null };
        try {
          const dir = await cacheDirHandle(false);
          for await (const key of dir.keys()) {
            if (!key.endsWith('.meta')) continue;
            try {
              const meta = JSON.parse(await (await
                (await dir.getFileHandle(key)).getFile()).text());
              if (meta.formatVersion !== sidecarFormatVersion) continue;
              out.entries.push({
                url: meta.url,
                formatVersion: meta.formatVersion,
                size: meta.size,
                cachedBytes: spansBytes(meta.spans),
                complete: spansCover(meta.spans, 0, meta.size),
              });
            } catch (err) { /* torn meta: skip */ }
          }
        } catch (err) { /* no cache dir yet */ }
        if (navigator.storage && navigator.storage.estimate) {
          out.estimate = await navigator.storage.estimate().catch(() => null);
        }
        return out;
      },

      // Drop cached models — one URL, or everything. Sources already handed
      // to the viewer keep working (open handles and Files stay readable);
      // the next visit simply streams from the network again.
      clearCache: async function (url) {
        try {
          const dir = await cacheDirHandle(false);
          const only = url ? await cacheEntryName(url, sidecarFormatVersion) : null;
          const names = [];
          for await (const key of dir.keys()) {
            const base = key.endsWith('.meta') ? key.slice(0, -5) : key;
            if (!only || base === only) names.push(key);
          }
          let n = 0;
          for (const key of names) {
            await dir.removeEntry(key).catch(() => {});
            if (!key.endsWith('.meta')) n++;
          }
          return n;
        } catch (err) {
          return 0;
        }
      },

      // ---- Federation ------------------------------------------------------
      //
      // The concepts an .ifcfed file carries, without the file format: a
      // federation unit, a false origin, and a per-model transform. Parse
      // .ifcfed (or any manifest) in your own code and drive these.
      //
      // Models resolve to global coordinates by default: each one's
      // IfcCoordinateOperation is baked into its .ifcview and applied on load,
      // so models with different map conversions line up. The first model also
      // sets a false origin automatically, which keeps the scene near the
      // origin — necessary because per-instance transforms are float32 and
      // surveyor coordinates would otherwise quantise to ~0.5 m. Call
      // setFalseOrigin yourself to override; that suppresses the guess.

      // `cb({ sourceId, sessionModelId })` runs once a model is in the scene
      // and its element table is in: getObjects() then has its rows, and its
      // GlobalIds resolve. Returns a function that removes the listener.
      onModelLoaded: function (cb) {
        modelLoadedListeners.push(cb);
        return function () {
          const i = modelLoadedListeners.indexOf(cb);
          if (i >= 0) modelLoadedListeners.splice(i, 1);
        };
      },

      // Federation unit: an IfcSIUnit name with optional SI prefix
      // ({name:'METRE', prefix:'MILLI'}) or a conversion-based unit
      // ({name:'foot'}). This is the value space for the false origin and for
      // a transform's b/pivot.
      setFederationUnit: function (u) {
        u = u || {};
        federationUnit = { name: u.name || 'METRE', prefix: u.prefix || '' };
        Module.ccall('ifcv_set_federation_unit_c', null, ['string', 'string'],
                     [federationUnit.name, federationUnit.prefix]);
      },

      // Nominate the survey point, with an optional grid-north heading in
      // degrees, in world coordinates. The models, grids and axes stay where
      // they are; the survey marker moves to this point. Setting this turns
      // off the automatic guess.
      setFalseOrigin: function (o) {
        o = o || {};
        const xyz = o.xyz || [0, 0, 0];
        Module._ifcv_set_false_origin_c(xyz[0], xyz[1], xyz[2], o.rzDeg || 0);
      },

      // Back to the automatic origin: the guess made from the first model, or
      // a new guess when the origin was set before any model loaded.
      clearFalseOrigin: function () {
        Module._ifcv_clear_false_origin_c();
      },

      // The active origin, including one the automatic guess produced.
      // `explicit` is true when it was set rather than guessed.
      getFalseOrigin: function () {
        const ptr = Module._malloc(5 * 8);
        try {
          Module._ifcv_get_false_origin_c(ptr);
          const d = Module.HEAPF64.subarray(ptr >>> 3, (ptr >>> 3) + 5);
          return {
            xyz: [d[0], d[1], d[2]],
            rzDeg: d[3],
            explicit: d[4] !== 0,
            unit: federationUnitLabel(federationUnit),
          };
        } finally {
          Module._free(ptr);
        }
      },

      // Survey point in viewer metres: where the survey marker is drawn.
      // Always (0, 0, 0); the false origin is what the scene is drawn
      // around.
      surveyPoint: function () {
        return [0, 0, 0];
      },

      // World 0, 0, 0 in viewer metres: where the red and green axes cross.
      // The same point as surveyPoint() until a false origin is set.
      worldOrigin: function () {
        const ptr = Module._malloc(3 * 8);
        try {
          Module._ifcv_world_origin_c(ptr);
          return Array.from(Module.HEAPF64.subarray(ptr >>> 3, (ptr >>> 3) + 3));
        } finally {
          Module._free(ptr);
        }
      },

      // Place a model: rotate it about `pivot`, then translate so that point
      // `a` lands on point `b`.
      //
      // `aFrame` picks the frame `a` is expressed in: 'global' (default) means
      // post-CoordinateOperation, in the model's map unit — i.e. real-world
      // coordinates. 'local' means pre-CoordinateOperation, in the model's own
      // project unit. b, pivot and the origin are in the federation unit;
      // rotation is degrees, intrinsic XYZ.
      //
      // Safe to call before the model has finished streaming; it is applied
      // when the load completes, so the model never visibly jumps.
      setModelTransform: function (sourceId, xf) {
        xf = xf || {};
        const a = xf.a || [0, 0, 0], b = xf.b || [0, 0, 0];
        const r = xf.rotationDeg || [0, 0, 0], p = xf.pivot || [0, 0, 0];
        const aFrame = xf.aFrame === 'local' ? 0 : 1;
        Module._ifcv_set_model_transform_c(
          sourceId | 0, aFrame,
          a[0], a[1], a[2], b[0], b[1], b[2],
          r[0], r[1], r[2], p[0], p[1], p[2]);
      },

      clearModelTransform: function (sourceId) {
        Module._ifcv_clear_model_transform_c(sourceId | 0);
      },

      setModelName: function (sourceId, name) {
        Module.ccall('ifcv_set_model_name_c', null, ['number', 'string'],
                     [sourceId | 0, String(name)]);
      },

      // The georeferencing a model actually carries, read back from its
      // .ifcview: {hasCoordinateOperation, matrix (16, column-major, metres),
      // projectLengthToMeters, mapUnitToMeters}. Null until the model has
      // finished loading.
      getModelGeoref: function (sourceId) {
        const ptr = Module._malloc(19 * 8);
        try {
          if (!Module._ifcv_get_model_georef_c(sourceId | 0, ptr)) return null;
          const d = Module.HEAPF64.subarray(ptr >>> 3, (ptr >>> 3) + 19);
          return {
            hasCoordinateOperation: d[0] !== 0,
            matrix: Array.from(d.subarray(1, 17)),
            projectLengthToMeters: d[17],
            mapUnitToMeters: d[18],
          };
        } finally {
          Module._free(ptr);
        }
      },

      // ---- Model residency and placement (tiles) ---------------------------

      // Hide or show a whole model (it stays loaded).
      setModelHidden: function (sourceId, hidden) {
        Module._ifcv_set_model_hidden_c(sourceId | 0, hidden ? 1 : 0);
      },
      // Take a model out of the scene and free its memory. Returns false while
      // it is still loading (nothing removed).
      removeModel: function (sourceId) {
        objectsPromise = null;
        return Module._ifcv_remove_model_c(sourceId | 0) > 0;
      },
      // While hidden, stream all of the model's geometry anyway, so it can be
      // shown complete (a tile that is to replace another).
      setModelPrefetch: function (sourceId, on) {
        Module._ifcv_set_model_prefetch_c(sourceId | 0, on ? 1 : 0);
      },
      // { resident, total } chunks of a model on the GPU; total 0 = not loaded.
      modelChunks: function (sourceId) {
        const ptr = Module._malloc(8);
        try {
          Module._ifcv_source_chunks_c(sourceId | 0, ptr);
          // HEAP32 is not exported; the counts are never negative.
          return { resident: Module.HEAPU32[ptr >>> 2], total: Module.HEAPU32[(ptr >>> 2) + 1] };
        } finally {
          Module._free(ptr);
        }
      },
      // Place a model with a full 4x4 matrix (16 numbers, column-major,
      // metres): model frame -> world, composed in double precision. null
      // clears it. For a tile in a local frame, e.g. an east-north-up -> ECEF
      // matrix. Safe before the load completes, like setModelTransform.
      setModelMatrix: function (sourceId, m) {
        if (!m) { Module._ifcv_set_model_matrix_c(sourceId | 0, 0); return; }
        withDoubles(m, 16, function (ptr) { Module._ifcv_set_model_matrix_c(sourceId | 0, ptr); });
      },
      // The world -> viewer matrix (16 numbers, column-major, metres) in place
      // of setFalseOrigin's x, y, z and turn: the viewer draws in this frame.
      // For an ECEF world, the inverse of the east-north-up frame of a place
      // keeps coordinates small (and exact in float32) around that place.
      setFalseOriginMatrix: function (m) {
        withDoubles(m, 16, function (ptr) { Module._ifcv_set_false_origin_matrix_c(ptr); });
      },
      // Draw only a share (0..1) of a model's pixels, in a screen dither
      // pattern; otherHalf takes the pixels the normal pattern leaves. A model
      // at share s and one at 1 - s with otherHalf cover each pixel once, so
      // a cross-fade has no holes, no double surfaces and no depth sort.
      // null (or a share < 0) draws the model in full again.
      setModelFade: function (sourceId, share, otherHalf) {
        Module._ifcv_set_model_fade_c(sourceId | 0, share == null ? -1 : +share, otherHalf ? 1 : 0);
      },
      // A planet seen from far: a glow round its rim, behind the scene, and
      // haze over its surface toward the limb and with distance.
      //   { center: [x, y, z] (viewer coordinates), radius (m; 0 = off),
      //     thickness (m, 1/e height of the glow), strength (0..1), color }
      // globeCamera() sets this for the earth and keeps it in place.
      setAtmosphere: function (o) {
        o = o || {};
        const c = o.center || [0, 0, 0];
        const v = [c[0], c[1], c[2], +(o.radius || 0),
                   o.thickness !== undefined ? +o.thickness : 60000,
                   o.strength !== undefined ? +o.strength : 1, 0.45, 0.65, 1.0];
        if (o.color !== undefined) setRgb(v, 6, o.color, 'color');
        writeFloats(Module._ifcv_set_atmosphere_c, v);
      },

      // ---- Globe ------------------------------------------------------------
      //
      // For a scene in ECEF metres (WGS84): a globe and tiles placed on it.
      // globeCamera() turns on a camera that keeps the viewer frame at the
      // east-north-up frame under the camera target, so up is local up at
      // every place and coordinates stay small; far out it keeps the target
      // on the ground and looks down, so a pan drags the globe round.
      // flyTo({ lat, lon, height, distance, heading, tilt }) puts the camera
      // over a place. loadTileset(url, { memoryMB, maxLoads, fadeMs }) streams
      // a tileset.json and returns { stats(), update(), stop() }; tiles that
      // replace each other cross-fade (fadeMs, default 400).
      // globeCamera options (all optional):
      //   smoothZoom (true), zoomStep (0.1 per wheel notch), zoomEase (0.12 s),
      //   minDistance, maxDistance: eased wheel zoom about the target.
      //   light (true | false | { up, back, side, sun }): key light from above
      //     and behind the camera, measured from the local up at the target.
      //     sun: { azimuth, elevation } in degrees (azimuth from north,
      //     clockwise) or { date } (a Date or time value: the real sun at the
      //     target): the key light, and so the shadows, come from the sun.
      //     With shadows on and no sun given, a fixed afternoon sun (azimuth
      //     215, elevation 40) is used, so shadows do not turn with the camera.
      //   shadowExtent (1.5): with setShadows({ enabled: true }), the shadow
      //     map covers a square of shadowExtent × the camera distance around
      //     the target (setShadows viewExtent), so buildings cast shadows at
      //     street level while the globe is loaded. 0 leaves setShadows as is.
      //   atmosphere (true | false | { thickness, strength, color }): rim glow
      //     and haze of the earth (setAtmosphere), kept at the earth centre.
      globeCamera: function (o) { return geoFor(this).camera(o); },
      flyTo: function (o) { return geoFor(this).flyTo(o); },
      geodeticOfViewer: function (xyz) { return geoFor(this).geodeticOfViewer(xyz); },
      // Canvas CSS pixels of a place: { x, y, visible, behindEarth, distance }.
      // visible: in front of the camera, inside the canvas, not behind the
      // earth (buildings are not tested here; pins test them).
      projectGeodetic: function (lat, lon, h) { return geoFor(this).projectGeodetic(lat, lon, h); },
      // An HTML pin at a place, kept on it every frame and faded out behind
      // the earth, buildings and terrain. See geo addPin for the options.
      addPin: function (o) { return geoFor(this).addPin(o); },
      clearPins: function () { return geoFor(this).clearPins(); },
      loadTileset: function (url, o) { return geoFor(this).loadTileset(url, o); },
    };

    // The nav preset is pure button-table state on the wasm side, so it can be
    // set the moment main() has run (which is by the time `factory` resolved) —
    // no need to wait on `ready`. Doing it here means the very first drag uses
    // the host's scheme rather than the "web" default for a frame or two.
    if (opts.navPreset) api.setNavPreset(opts.navPreset);

    // ---- Touch navigation and the user-navigation signal ---------------------
    //
    // The wasm listens to mouse and wheel events only. Touch is handled here
    // with pointer events, on top of the camera calls above: the gestures set
    // target / distance / yaw / pitch, and a tap is replayed as the select
    // click of the active mouse scheme, so picking stays in one place.
    function notifyUserNavigate(kind) {
      userNavListeners.forEach(function (cb) {
        try { cb(kind); } catch (e) { console.error(e); }
      });
    }
    touchNav = (function () {
      const canvas = opts.canvas;
      const cfg = { enabled: false, orbitSpeed: 0.35, minPitch: -89, maxPitch: 89,
                    minDistance: 0.5, maxDistance: Infinity, tapSelect: true };
      const pointers = new Map();     // pointerId -> { x, y }
      let tap = null;                 // { id, x, y, t } while a touch may still be a tap
      let lastCentroid = null, lastSpread = 0;
      let savedTouchAction = null;

      function centroid() {
        let x = 0, y = 0;
        pointers.forEach(function (p) { x += p.x; y += p.y; });
        return { x: x / pointers.size, y: y / pointers.size };
      }
      function spread() {
        const p = Array.from(pointers.values());
        return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      }
      function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

      // The select button of the active scheme, replayed at a tap.
      function selectButton() {
        const preset = api.navPreset ? api.navPreset() : (opts.navPreset || 'web');
        return preset === 'web' ? 2 : 0;
      }
      function replayClick(x, y) {
        const button = selectButton();
        const init = { bubbles: true, cancelable: true, view: global, clientX: x, clientY: y,
                       screenX: x, screenY: y, button: button, buttons: button === 2 ? 2 : 1 };
        canvas.dispatchEvent(new MouseEvent('mousedown', init));
        init.buttons = 0;
        global.dispatchEvent(new MouseEvent('mouseup', init));
      }

      function onDown(e) {
        if (e.pointerType === 'mouse') return;
        if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        tap = pointers.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
        lastCentroid = centroid();
        lastSpread = spread();
        e.preventDefault();
      }
      function onMove(e) {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        p.x = e.clientX; p.y = e.clientY;
        if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) {
          tap = null;
          notifyUserNavigate('touch');
        }
        if (tap) return;
        const c = centroid();
        const dx = c.x - lastCentroid.x, dy = c.y - lastCentroid.y;
        lastCentroid = c;
        const cam = api.getCamera();
        if (pointers.size === 1) {
          api.setCamera({
            yaw: cam.yaw - dx * cfg.orbitSpeed,
            pitch: clamp(cam.pitch + dy * cfg.orbitSpeed, cfg.minPitch, cfg.maxPitch),
          });
        } else {
          // Pan in the view plane, at the scale of the target's depth, and
          // zoom by the change of the distance between the two fingers.
          const yaw = cam.yaw * Math.PI / 180, pitch = cam.pitch * Math.PI / 180;
          const right = [-Math.sin(yaw), Math.cos(yaw), 0];
          const up = [-Math.sin(pitch) * Math.cos(yaw), -Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch)];
          const h = canvas.clientHeight || 1;
          const perPx = 2 * cam.distance * Math.tan(cam.fov * Math.PI / 360) / h;
          const target = [0, 1, 2].map(function (i) {
            return cam.target[i] + (-right[i] * dx + up[i] * dy) * perPx;
          });
          const s = spread();
          let distance = cam.distance;
          if (s > 0 && lastSpread > 0) distance = clamp(distance * lastSpread / s, cfg.minDistance, cfg.maxDistance);
          lastSpread = s;
          api.setCamera({ target: target, distance: distance });
        }
        e.preventDefault();
      }
      function onUp(e) {
        if (!pointers.delete(e.pointerId)) return;
        if (tap && tap.id === e.pointerId && cfg.tapSelect && performance.now() - tap.t < 400) {
          replayClick(tap.x, tap.y);
        }
        tap = null;
        if (pointers.size) { lastCentroid = centroid(); lastSpread = spread(); }
      }
      function onMouseNav(e) {
        if (e.isTrusted) notifyUserNavigate(e.type === 'wheel' ? 'wheel' : 'mouse');
      }
      canvas.addEventListener('mousedown', onMouseNav);
      canvas.addEventListener('wheel', onMouseNav, { passive: true });

      function enable(on) {
        if (on === cfg.enabled) return;
        cfg.enabled = on;
        const fn = on ? 'addEventListener' : 'removeEventListener';
        canvas[fn]('pointerdown', onDown);
        canvas[fn]('pointermove', onMove);
        canvas[fn]('pointerup', onUp);
        canvas[fn]('pointercancel', onUp);
        if (on) {
          savedTouchAction = canvas.style.touchAction;
          canvas.style.touchAction = 'none';
        } else {
          canvas.style.touchAction = savedTouchAction || '';
          pointers.clear();
        }
      }
      return {
        configure: function (o) {
          if (o === false || o === true || o === undefined || o === null) { enable(o !== false); return; }
          ['orbitSpeed', 'minPitch', 'maxPitch', 'minDistance', 'maxDistance'].forEach(function (k) {
            if (o[k] !== undefined) cfg[k] = +o[k];
          });
          if (o.tapSelect !== undefined) cfg.tapSelect = !!o.tapSelect;
          enable(o.enabled !== false);
        },
        state: function () { return Object.assign({}, cfg); },
        destroy: function () {
          enable(false);
          canvas.removeEventListener('mousedown', onMouseNav);
          canvas.removeEventListener('wheel', onMouseNav);
        },
      };
    })();
    touchNav.configure(opts.touch);

    return api;
  }

  // ---- Geo: WGS84, a globe camera and a tileset streamer --------------------
  //
  // Pure functions of the public viewer API (setFalseOriginMatrix,
  // setModelMatrix, setModelHidden, setModelPrefetch, modelChunks,
  // removeModel, addUrl, get/setCamera, onFrame, onModelLoaded).

  const WGS84_A  = 6378137.0;
  const WGS84_F  = 1 / 298.257223563;
  const WGS84_E2 = WGS84_F * (2 - WGS84_F);
  const WGS84_B  = WGS84_A * (1 - WGS84_F);
  const GEO_DEG  = Math.PI / 180;

  // Latitude / longitude in degrees, height in metres above the ellipsoid.
  function geodeticToEcef(lat, lon, h) {
    const sl = Math.sin(lat * GEO_DEG), cl = Math.cos(lat * GEO_DEG);
    const so = Math.sin(lon * GEO_DEG), co = Math.cos(lon * GEO_DEG);
    const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sl * sl);
    h = h || 0;
    return [(n + h) * cl * co, (n + h) * cl * so, (n * (1 - WGS84_E2) + h) * sl];
  }

  function ecefToGeodetic(p) {
    const x = p[0], y = p[1], z = p[2];
    const r = Math.hypot(x, y);
    const lon = Math.atan2(y, x);
    let lat = Math.atan2(z, r * (1 - WGS84_E2));
    let h = 0;
    for (let i = 0; i < 6; i++) {
      const s = Math.sin(lat), c = Math.cos(lat);
      const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * s * s);
      h = Math.abs(c) > 1e-6 ? r / c - n : Math.abs(z) / Math.abs(s) - n * (1 - WGS84_E2);
      lat = Math.atan2(z, r * (1 - WGS84_E2 * n / (n + h)));
    }
    return { lat: lat / GEO_DEG, lon: lon / GEO_DEG, h: h };
  }

  // East-north-up frame of a place -> ECEF, as a column-major 4x4.
  function enuToEcef(lat, lon, h) {
    const sl = Math.sin(lat * GEO_DEG), cl = Math.cos(lat * GEO_DEG);
    const so = Math.sin(lon * GEO_DEG), co = Math.cos(lon * GEO_DEG);
    const o = geodeticToEcef(lat, lon, h || 0);
    return [-so, co, 0, 0,
            -sl * co, -sl * so, cl, 0,
            cl * co, cl * so, sl, 0,
            o[0], o[1], o[2], 1];
  }

  // Inverse of a rotation + translation (column-major 4x4).
  function rigidInverse(m) {
    const out = new Array(16).fill(0);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) out[c * 4 + r] = m[r * 4 + c];
    for (let r = 0; r < 3; r++) {
      out[12 + r] = -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]);
    }
    out[15] = 1;
    return out;
  }

  function geoApply(m, p) {
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
            m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
            m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  }

  // First hit (t > 0) of o + t d with the ellipsoid, or null.
  function rayEllipsoid(o, d) {
    const ox = o[0] / WGS84_A, oy = o[1] / WGS84_A, oz = o[2] / WGS84_B;
    const dx = d[0] / WGS84_A, dy = d[1] / WGS84_A, dz = d[2] / WGS84_B;
    const a = dx * dx + dy * dy + dz * dz;
    const b = 2 * (ox * dx + oy * dy + oz * dz);
    const c = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a === 0) return null;
    const q = Math.sqrt(disc);
    const t0 = (-b - q) / (2 * a), t1 = (-b + q) / (2 * a);
    if (t0 > 0) return t0;
    return t1 > 0 ? t1 : null;
  }

  function v3add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function v3scale(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function v3dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function v3cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function v3norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  // The rotation part of a column-major 4x4 applied to a direction.
  function geoRotate(m, d) {
    return [m[0] * d[0] + m[4] * d[1] + m[8] * d[2],
            m[1] * d[0] + m[5] * d[1] + m[9] * d[2],
            m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];
  }

  function geoFrom(viewer) {
    let F = null, Finv = null;    // viewer frame: ENU at `ref` -> ECEF, and back
    let ref = null;
    let camOpts = null, offFrame = null, ticking = false;
    let pendingView = null;

    function setFrame(lat, lon) {
      F = enuToEcef(lat, lon, 0);
      Finv = rigidInverse(F);
      ref = { lat: lat, lon: lon };
      viewer.setFalseOriginMatrix(Finv);
    }
    function ensureFrame() { if (!F) setFrame(0, 0); }

    function eyeFrom(t, d, yaw, pitch) {
      const cp = Math.cos(pitch * GEO_DEG), sp = Math.sin(pitch * GEO_DEG);
      return [t[0] + d * cp * Math.cos(yaw * GEO_DEG), t[1] + d * cp * Math.sin(yaw * GEO_DEG), t[2] + d * sp];
    }
    function setEyeTarget(e, t) {
      const dx = e[0] - t[0], dy = e[1] - t[1], dz = e[2] - t[2];
      const d = Math.hypot(dx, dy, dz);
      if (!(d > 0)) return;
      viewer.setCamera({ target: t, distance: d,
                         yaw: Math.atan2(dy, dx) / GEO_DEG,
                         pitch: Math.asin(Math.max(-1, Math.min(1, dz / d))) / GEO_DEG });
    }

    // Lowest pitch allowed at camera distance d: none near the ground, then
    // rising to straight down from `topDown` metres, so a zoom out ends over
    // the target with the globe centred.
    function minPitch(d) {
      const lo = camOpts.tiltFree, hi = camOpts.topDown;
      if (d <= lo) return -90;
      const s = Math.min(1, Math.log(d / lo) / Math.log(hi / lo));
      const k = s * s * (3 - 2 * s);
      return -90 + k * (89.5 + 90);
    }

    function tick() {
      if (ticking || !F || !camOpts) return;
      ticking = true;
      try {
        const c = viewer.getCamera();
        if (c.ortho) return;
        let t = c.target, d = c.distance, yaw = c.yaw, pitch = c.pitch;
        let changed = false;
        const e = c.eye;
        // Far out, keep the target on the ground: a pan moves it in the view
        // plane, off the globe. Put it back where the view ray meets the
        // ellipsoid; the eye and the direction stay, so the view does not move.
        if (d > camOpts.groundFrom) {
          const te = geoApply(F, t), ee = geoApply(F, e);
          const g = ecefToGeodetic(te);
          if (Math.abs(g.h) > 1 + 0.01 * d) {
            const dir = [te[0] - ee[0], te[1] - ee[1], te[2] - ee[2]];
            const hit = rayEllipsoid(ee, dir);
            if (hit !== null) {
              t = geoApply(Finv, [ee[0] + dir[0] * hit, ee[1] + dir[1] * hit, ee[2] + dir[2] * hit]);
              d = Math.hypot(e[0] - t[0], e[1] - t[1], e[2] - t[2]);
              changed = true;
            }
          }
        }
        const pmin = minPitch(d);
        if (pitch < pmin) { pitch = pmin; changed = true; }
        // The viewer frame follows the target: rebase when it has moved away
        // from the frame origin, so the coordinates near the target stay small
        // and local up stays up.
        if (Math.hypot(t[0], t[1]) > camOpts.rebaseFraction * d + camOpts.rebaseMin) {
          const eNew = eyeFrom(t, d, yaw, pitch);
          const te = geoApply(F, t), ee = geoApply(F, eNew);
          const g = ecefToGeodetic(te);
          setFrame(g.lat, g.lon);
          setEyeTarget(geoApply(Finv, ee), geoApply(Finv, te));
        } else if (changed) {
          viewer.setCamera({ target: t, distance: d, yaw: yaw, pitch: pitch });
        }
      } finally {
        ticking = false;
      }
      if (F && camOpts) updateLook();
    }

    // ---- Look: a light that follows the camera, and the earth's air -------
    //
    // The key light comes from above and behind the camera, measured from
    // the true local up at the target (not from the viewer frame's up, which
    // jumps a little at each rebase), so the shading moves smoothly with the
    // camera and the side of the earth in view is always lit.
    let lastLook = '';
    function updateLook() {
      const c = viewer.getCamera();
      const te = geoApply(F, c.target);
      const g = ecefToGeodetic(te);
      const cl = Math.cos(g.lat * GEO_DEG);
      const up = v3norm(geoRotate(Finv, [cl * Math.cos(g.lon * GEO_DEG), cl * Math.sin(g.lon * GEO_DEG),
                                         Math.sin(g.lat * GEO_DEG)]));
      let back = [Math.cos(c.yaw * GEO_DEG), Math.sin(c.yaw * GEO_DEG), 0];
      back = v3norm(v3add(back, v3scale(up, -v3dot(back, up))));
      const side = v3cross(up, back);
      const L = camOpts.light;
      let key = v3norm(v3add(v3add(v3scale(up, L.up), v3scale(back, L.back)), v3scale(side, L.side)));
      // With shadows on, a light that turns with the camera would swing the
      // shadows round the buildings: then the key light is a sun fixed to
      // the ground (L.sun, or a default afternoon sun).
      const sun = L.sun || (viewer.getShadows().enabled ? { azimuth: 215, elevation: 40 } : null);
      if (sun) {
        // The sun from local east / north / up at the target.
        const sp = sun.date ? sunPosition(new Date(sun.date), g.lat, g.lon) : sun;
        const az = (+sp.azimuth || 0) * GEO_DEG;
        // Below the horizon the sun would light the ground from beneath:
        // keep it just above.
        const el = Math.max(+(sp.elevation !== undefined ? sp.elevation : 45), 2) * GEO_DEG;
        const sl = Math.sin(g.lon * GEO_DEG), cl2 = Math.cos(g.lon * GEO_DEG);
        const sb = Math.sin(g.lat * GEO_DEG);
        const east = geoRotate(Finv, [-sl, cl2, 0]);
        const north = geoRotate(Finv, [-sb * cl2, -sb * sl, cl]);
        key = v3norm(v3add(v3add(v3scale(east, Math.cos(el) * Math.sin(az)),
                                 v3scale(north, Math.cos(el) * Math.cos(az))), v3scale(up, Math.sin(el))));
      }
      const fill = v3norm(v3add(v3add(v3scale(up, 0.35), v3scale(back, -0.6)), v3scale(side, -0.45)));
      const centre = geoApply(Finv, [0, 0, 0]);
      const sig = (L.enabled ? key.concat(fill).map(function (x) { return x.toFixed(4); }).join() : '') + '|'
                + (camOpts.atmosphere ? centre.map(function (x) { return x.toFixed(0); }).join() : '');
      if (sig === lastLook) return;
      lastLook = sig;
      if (L.enabled) viewer.setShading({ keyDir: key, fillDir: fill });
      const A = camOpts.atmosphere;
      if (A) {
        viewer.setAtmosphere({ center: centre, radius: WGS84_A, thickness: A.thickness,
                               strength: A.strength, color: A.color });
      }
    }

    // ---- Wheel: eased zoom -------------------------------------------------
    //
    // Each notch moves a goal distance by zoomStep (10 %, so the speed is in
    // proportion to the distance, and so to the height over the ground); the
    // camera eases to the goal with time constant zoomEase (seconds).
    let zoomGoal = null, zoomRaf = 0, zoomLast = 0;
    function onWheel(ev) {
      if (!camOpts || !camOpts.smoothZoom || ev.target !== viewer.canvas()) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      let dy = ev.deltaY;
      if (ev.deltaMode === 1) dy *= 16; else if (ev.deltaMode === 2) dy *= 800;
      const base = zoomGoal !== null ? zoomGoal : viewer.getCamera().distance;
      const f = Math.pow(1 - camOpts.zoomStep, -dy / 100);
      zoomGoal = Math.min(camOpts.maxDistance, Math.max(camOpts.minDistance, base * f));
      if (!zoomRaf) { zoomLast = global.performance.now(); zoomRaf = global.requestAnimationFrame(zoomFrame); }
    }
    function zoomFrame(now) {
      zoomRaf = 0;
      if (zoomGoal === null || !camOpts || !viewer.isLive()) return;
      const dt = Math.min(0.1, Math.max(0, (now - zoomLast) / 1000));
      zoomLast = now;
      const d0 = viewer.getCamera().distance;
      const k = camOpts.zoomEase > 0 ? 1 - Math.exp(-dt / camOpts.zoomEase) : 1;
      const lg = Math.log(zoomGoal), l0 = Math.log(d0);
      if (Math.abs(lg - l0) < 2e-3) { viewer.setCamera({ distance: zoomGoal }); zoomGoal = null; return; }
      viewer.setCamera({ distance: Math.exp(l0 + (lg - l0) * k) });
      zoomRaf = global.requestAnimationFrame(zoomFrame);
    }
    function stopZoom() {
      zoomGoal = null;
      if (zoomRaf) { global.cancelAnimationFrame(zoomRaf); zoomRaf = 0; }
    }

    // ---- Points on the earth on screen, and pins ---------------------------
    //
    // project: canvas CSS pixels of lat / lon / height, and whether the point
    // is in front of the camera, inside the canvas and not behind the earth.
    function project(lat, lon, h) {
      // Without a geo frame (no globe camera, tileset or flyTo yet) the scene
      // is not on the earth: answer "not visible" and leave the frame alone.
      if (!F) return { x: NaN, y: NaN, visible: false, behindEarth: false, distance: Infinity };
      const pe = geodeticToEcef(lat, lon, h || 0);
      const c = viewer.getCamera();
      const ee = geoApply(F, c.eye);
      const dir = [pe[0] - ee[0], pe[1] - ee[1], pe[2] - ee[2]];
      const dist = Math.hypot(dir[0], dir[1], dir[2]);
      const s = viewer.projectWorld(geoApply(Finv, pe));
      const cv = viewer.canvas();
      const w = cv.clientWidth, hgt = cv.clientHeight;
      if (!s) return { x: NaN, y: NaN, visible: false, behindEarth: false, distance: dist };
      // Behind the earth: the line from the eye meets the ellipsoid first.
      // A point on the ground is hit at t = 1; allow a little for that.
      const hit = rayEllipsoid(ee, dir);
      const behind = hit !== null && hit * dist < dist - Math.max(2, 1e-5 * dist);
      const inside = s.x >= 0 && s.y >= 0 && s.x <= w && s.y <= hgt;
      return { x: s.x, y: s.y, visible: inside && !behind, behindEarth: behind, distance: dist };
    }

    const pins = new Set();
    let offPins = null;
    let pinLayer = null, pinCheck = 0, pinQueue = [], pinCamSig = '', pinSettle = 0;
    function pinHost() {
      if (pinLayer) return pinLayer;
      const cv = viewer.canvas();
      const host = cv.parentElement || global.document.body;
      if (global.getComputedStyle(host).position === 'static') host.style.position = 'relative';
      pinLayer = global.document.createElement('div');
      pinLayer.className = 'ifcv-pins';
      pinLayer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:1';
      host.appendChild(pinLayer);
      return pinLayer;
    }
    function defaultPinElement(o) {
      const el = global.document.createElement('div');
      el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;'
        + 'align-items:center;font:12px/1.3 system-ui,sans-serif;color:#fff;white-space:nowrap';
      const label = global.document.createElement('div');
      label.textContent = o.text || '';
      label.style.cssText = 'padding:2px 7px;border-radius:10px;background:rgba(20,24,32,.82);'
        + 'box-shadow:0 1px 3px rgba(0,0,0,.4)' + (o.text ? '' : ';display:none');
      const stem = global.document.createElement('div');
      stem.style.cssText = 'width:2px;height:10px;background:rgba(20,24,32,.82)';
      const dot = global.document.createElement('div');
      dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:' + (o.color || '#ff5a3c')
        + ';border:2px solid #fff;box-shadow:0 0 2px rgba(0,0,0,.5);margin-top:-1px';
      el.appendChild(label); el.appendChild(stem); el.appendChild(dot);
      return el;
    }
    // Check every pin again (the camera moved, or a pin was added or moved).
    function resetPinChecks() {
      pinQueue = Array.from(pins);
      pinSettle = pins.size;
    }
    function placePins() {
      if (!pins.size) return;
      const cv = viewer.canvas();
      const ox = cv.offsetLeft, oy = cv.offsetTop;
      for (const p of pins) {
        const r = project(p.lat, p.lon, p.height);
        const inRange = r.distance >= p.minDistance && r.distance <= p.maxDistance;
        const show = r.visible && inRange && !(p.occlude && p.occluded);
        p.screen = r;
        if (r.visible) p.el.style.left = (ox + r.x) + 'px', p.el.style.top = (oy + r.y) + 'px';
        if (show !== p.visible) {
          p.visible = show;
          p.el.style.opacity = show ? '1' : '0';
          p.el.style.pointerEvents = show && p.onClick ? 'auto' : 'none';
        }
      }
      checkPinOcclusion();
    }
    // Buildings and terrain in front of a pin: one surface pick at the pin's
    // pixel per frame, in turn, while the camera moves and once after it
    // stops. A surface nearer than the pin hides it.
    function checkPinOcclusion() {
      const c = viewer.getCamera();
      const sig = c.eye.map(function (x) { return x.toFixed(1); }).join() + c.target.map(function (x) { return x.toFixed(1); }).join();
      if (sig !== pinCamSig) { pinCamSig = sig; resetPinChecks(); }
      const now = global.performance.now();
      // One pick in flight; a pick that never answers is given up after 1 s.
      if ((pinCheck && now - pinCheck < 1000) || pinSettle <= 0) return;
      // The next pin on screen; pins off screen need no pick.
      let p = null;
      while (pinQueue.length && !p) {
        const q = pinQueue.shift();
        if (pins.has(q) && q.occlude && q.screen && q.screen.visible) p = q;
      }
      if (!p) { pinSettle = 0; return; }
      pinSettle--;
      const at = p.screen, frame = F;
      pinCheck = now;
      // Asked outside the frame callback: a pick queued while the frame is
      // being drawn can be dropped.
      global.setTimeout(function () { viewer.pickSurface(at.x, at.y).then(function (hit) {
        pinCheck = 0;
        if (!pins.has(p) || frame !== F) return;
        let occluded = false;
        if (hit && hit.point) {
          const e = viewer.getCamera().eye;
          const dh = Math.hypot(hit.point[0] - e[0], hit.point[1] - e[1], hit.point[2] - e[2]);
          occluded = dh < at.distance - Math.max(3, 0.01 * at.distance);
        }
        if (occluded !== p.occluded) { p.occluded = occluded; placePins(); }
        if (pinSettle > 0) viewer.requestRedraw();
      }, function () { pinCheck = 0; }); }, 0);
    }

    let savedShading = null, savedShadowExtent = null, appliedShadowExtent = null;
    function cameraOff() {
      if (!camOpts) return;
      if (offFrame) offFrame();
      offFrame = null; camOpts = null;
      stopZoom();
      global.removeEventListener('wheel', onWheel, { capture: true });
      if (viewer.isLive()) {
        viewer.setAtmosphere({ radius: 0 });
        // Give back the shadow fit unless the page changed it meanwhile.
        if (savedShadowExtent !== null && appliedShadowExtent !== null
            && Math.abs(viewer.getShadows().viewExtent - appliedShadowExtent) < 1e-6) {
          viewer.setShadows({ viewExtent: savedShadowExtent });
        }
        if (savedShading) viewer.setShading({ keyDir: savedShading.keyDir, fillDir: savedShading.fillDir });
      }
      savedShading = null; savedShadowExtent = null; appliedShadowExtent = null;
      lastLook = '';
    }

    const geo = {
      // Undo everything the geo module set up (viewer.destroy calls it).
      dispose: function () {
        cameraOff();
        if (offPins) offPins();
        offPins = null;
        pins.clear();
        if (pinLayer && pinLayer.parentNode) pinLayer.parentNode.removeChild(pinLayer);
        pinLayer = null;
      },
      camera: function (o) {
        o = o || {};
        if (o.enabled === false) { cameraOff(); return; }
        if (!camOpts) { savedShading = viewer.getShading(); savedShadowExtent = viewer.getShadows().viewExtent; }
        const light = o.light === false ? { enabled: false } : Object.assign(
          { enabled: true, up: 0.8, back: 0.45, side: 0.35 }, typeof o.light === 'object' ? o.light : {});
        const atmosphere = o.atmosphere === false ? null : Object.assign(
          { thickness: 60000, strength: 0.9, color: '#8db8ff' },
          typeof o.atmosphere === 'object' ? o.atmosphere : {});
        lastLook = '';
        camOpts = {
          smoothZoom:     o.smoothZoom !== false,
          zoomStep:       o.zoomStep       !== undefined ? +o.zoomStep       : 0.1,
          zoomEase:       o.zoomEase       !== undefined ? +o.zoomEase       : 0.12,
          minDistance:    o.minDistance    !== undefined ? +o.minDistance    : 2,
          maxDistance:    o.maxDistance    !== undefined ? +o.maxDistance    : 5e7,
          light:          light,
          atmosphere:     atmosphere,
          groundFrom:     o.groundFrom     !== undefined ? +o.groundFrom     : 20000,
          tiltFree:       o.tiltFree       !== undefined ? +o.tiltFree       : 200000,
          topDown:        o.topDown        !== undefined ? +o.topDown        : 4000000,
          rebaseFraction: o.rebaseFraction !== undefined ? +o.rebaseFraction : 0.02,
          rebaseMin:      o.rebaseMin      !== undefined ? +o.rebaseMin      : 100,
        };
        ensureFrame();
        if (!offFrame) offFrame = viewer.onFrame(tick);
        global.removeEventListener('wheel', onWheel, { capture: true });
        global.addEventListener('wheel', onWheel, { capture: true, passive: false });
        if (!atmosphere) viewer.setAtmosphere({ radius: 0 });
        const se = o.shadowExtent !== undefined ? Math.max(0, +o.shadowExtent) : 1.5;
        if (se > 0) { viewer.setShadows({ viewExtent: se }); appliedShadowExtent = viewer.getShadows().viewExtent; }
        if (!light.enabled && savedShading) {
          viewer.setShading({ keyDir: savedShading.keyDir, fillDir: savedShading.fillDir });
        }
        viewer.requestRedraw();
      },
      // { lat, lon, height (m, default 0), distance (m), heading (deg, the
      // compass direction the camera looks, default 0 = north), tilt (deg
      // above the horizon of the eye, default 90 = straight down) }
      flyTo: function (o) {
        o = o || {};
        stopZoom();
        const heading = (o.heading || 0) * GEO_DEG;
        setFrame(+o.lat, +o.lon);
        pendingView = o;
        viewer.setCamera({
          target: [0, 0, o.height || 0],
          distance: o.distance || 2e7,
          yaw: Math.atan2(-Math.cos(heading), -Math.sin(heading)) / GEO_DEG,
          pitch: o.tilt !== undefined ? +o.tilt : 89.5,
        });
      },
      // Viewer coordinates -> { lat, lon, h }.
      geodeticOfViewer: function (xyz) {
        ensureFrame();
        return ecefToGeodetic(geoApply(F, xyz));
      },
      loadTileset: function (url, o) { return geoTileset(viewer, geo, url, o || {}); },
      projectGeodetic: project,
      // o: { lat, lon, height (m above the ellipsoid, default 0), text, color,
      //      element (an HTMLElement to use instead of the default pin),
      //      occlude (default true: hidden behind buildings and terrain; the
      //      earth always hides it), minDistance, maxDistance (m from the eye),
      //      onClick }. Returns { element, setPosition(lat, lon, h), remove() }.
      addPin: function (o) {
        o = o || {};
        const el = o.element || defaultPinElement(o);
        el.style.position = 'absolute';
        el.style.transition = (el.style.transition ? el.style.transition + ',' : '') + 'opacity 180ms ease';
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        const p = { lat: +o.lat, lon: +o.lon, height: +(o.height || 0), el: el,
                    occlude: o.occlude !== false, occluded: false, visible: false, screen: null,
                    minDistance: o.minDistance !== undefined ? +o.minDistance : 0,
                    maxDistance: o.maxDistance !== undefined ? +o.maxDistance : Infinity,
                    onClick: o.onClick || null };
        if (p.onClick) el.addEventListener('click', function (ev) { p.onClick(ev, handle); });
        pinHost().appendChild(el);
        pins.add(p);
        if (!offPins) offPins = viewer.onFrame(placePins);
        resetPinChecks();
        const handle = {
          element: el,
          setPosition: function (lat, lon, h) {
            p.lat = +lat; p.lon = +lon; p.height = +(h || 0); p.occluded = false; resetPinChecks();
            placePins(); viewer.requestRedraw();
          },
          remove: function () { pins.delete(p); if (el.parentNode) el.parentNode.removeChild(el); },
        };
        placePins();
        viewer.requestRedraw();
        return handle;
      },
      clearPins: function () {
        for (const p of pins) if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
        pins.clear();
      },
      // For the tileset: eye and frame in ECEF.
      _eyeEcef: function () { ensureFrame(); return geoApply(F, viewer.getCamera().eye); },
      _replayView: function () { if (pendingView) geo.flyTo(pendingView); },
      _hasView: function () { return !!pendingView; },
    };
    return geo;
  }

  // Stream a tileset.json: a globe in ECEF metres (levels by eye height) and
  // regions of z/x/y tiles in a local east-north-up frame (`enu_to_ecef`),
  // where a tile of zoom z replaces its parent below switch_distance_m[z]
  // (distance from the eye to the tile box). A finer tile loads hidden and
  // replaces its parent only when it and all its siblings are complete; tiles
  // nobody needs are removed, oldest first, above the memory limit.
  //   o.memoryMB (default 256): limit for the tiles kept, by file size.
  //   o.maxLoads (default 6): tiles loading at once.
  //   o.switchDistance: { z: metres } overrides.
  //   o.fadeMs (default 400): cross-fade time when tiles replace each
  //     other (0 = switch in one frame).
  async function geoTileset(viewer, geo, url, o) {
    const base = new URL(url, global.location.href);
    const res = await fetch(base.href);
    if (!res.ok) throw new Error('loadTileset: ' + res.status + ' ' + base.href);
    const T = await res.json();
    const SW = Object.assign({}, T.switch_distance_m || {}, o.switchDistance || {});
    const budget = (o.memoryMB || 256) * 1048576;
    const maxLoads = o.maxLoads || 6;
    const fadeMs = o.fadeMs !== undefined ? Math.max(0, +o.fadeMs) : 400;
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const tiles = [], bySid = new Map(), roots = [];
    let stopped = false, clock = 0, loadsInFlight = 0;

    function tile(fields) {
      const t = Object.assign({ state: 'none', sid: -1, shown: false, prefetch: false,
                                ready: false, used: 0, children: [], parent: null,
                                fadeDir: 0, fadeU: 0, fadeOther: false, fadeLast: 0 }, fields);
      tiles.push(t);
      return t;
    }

    // Globe: one chain of levels, each replacing the coarser one.
    if (T.globe && T.globe.levels) {
      const levels = Object.keys(T.globe.levels).sort(function (a, b) { return a - b; });
      let prev = null;
      for (const k of levels) {
        const L = T.globe.levels[k];
        const t = tile({ key: 'globe/' + k, z: +k, file: L.file, bytes: L.bytes || 0,
                         matrix: identity, metric: 'height' });
        if (prev) { t.parent = prev; prev.children.push(t); } else { roots.push(t); }
        prev = t;
      }
    }
    // Regions: tile boxes in the region frame, parents by z/x/y.
    for (const name of Object.keys(T.regions || {})) {
      const R = T.regions[name];
      const M = R.frame.enu_to_ecef, Minv = rigidInverse(M);
      const zs = Array.from(new Set(R.tiles.map(function (t) { return t.z; }))).sort(function (a, b) { return a - b; });
      const byKey = new Map();
      for (const r of R.tiles) {
        const corners = [[r.south, r.west], [r.south, r.east], [r.north, r.west], [r.north, r.east]]
          .map(function (q) { return geoApply(Minv, geodeticToEcef(q[0], q[1], 0)); });
        const xs = corners.map(function (c) { return c[0]; }), ys = corners.map(function (c) { return c[1]; });
        const zsag = Math.min.apply(null, corners.map(function (c) { return c[2]; }));
        const t = tile({ key: name + '/' + r.z + '/' + r.x + '/' + r.y, z: r.z, x: r.x, y: r.y,
                         file: r.file, bytes: r.bytes || 0, matrix: M, frameInv: Minv, metric: 'box',
                         box: [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.min(zsag, 0) - 50,
                               Math.max.apply(null, xs), Math.max.apply(null, ys), 400] });
        byKey.set(r.z + '/' + r.x + '/' + r.y, t);
      }
      for (const t of tiles) {
        if (t.metric !== 'box' || !t.key.startsWith(name + '/')) continue;
        const i = zs.indexOf(t.z);
        let parent = null;
        for (let k = i - 1; k >= 0 && !parent; k--) {
          const s = t.z - zs[k];
          parent = byKey.get(zs[k] + '/' + (t.x >> s) + '/' + (t.y >> s)) || null;
        }
        if (parent) { t.parent = parent; parent.children.push(t); } else { roots.push(t); }
      }
    }

    function metric(t, eye) {
      if (t.metric === 'height') return ecefToGeodetic(eye).h;
      const p = geoApply(t.frameInv, eye), b = t.box;
      const dx = Math.max(b[0] - p[0], 0, p[0] - b[3]);
      const dy = Math.max(b[1] - p[1], 0, p[1] - b[4]);
      const dz = Math.max(b[2] - p[2], 0, p[2] - b[5]);
      return Math.hypot(dx, dy, dz);
    }
    function switchAt(z) { return SW[z] !== undefined ? +SW[z] : SW[String(z)] !== undefined ? +SW[String(z)] : 0; }

    // All chunks on the GPU. Checked again while the tile is hidden: the
    // viewer can evict the chunks of a hidden tile for memory.
    function isReady(t) {
      if (t.state !== 'loaded') return false;
      if (!t.ready || !t.shown) {
        const c = viewer.modelChunks(t.sid);
        t.ready = c.total > 0 && c.resident >= c.total;
      }
      return t.ready;
    }

    function startLoad(t) {
      if (t.state !== 'none' || loadsInFlight >= maxLoads || stopped) return;
      t.state = 'loading';
      loadsInFlight++;
      viewer.addUrl(new URL(t.file, base).href).then(function (sid) {
        t.sid = sid;
        bySid.set(sid, t);
        viewer.setModelMatrix(sid, t.matrix);
        // Hidden from the start: shown only by update(), when complete.
        viewer.setModelHidden(sid, true);
      }, function (err) {
        loadsInFlight--;
        t.state = 'failed';
        console.error('loadTileset: ' + t.file, err);
      });
    }

    function update() {
      if (stopped) return;
      if (!viewer.isLive()) { stop(); return; }  // the viewer was destroyed
      clock++;
      const eye = geo._eyeEcef();
      // draw: shown. need: shown, or loading to replace a shown tile; never
      // removed. keep: replaced by its children, kept for a zoom out while the
      // memory allows; removed after the tiles nobody uses.
      const draw = new Set(), need = new Set(), keep = new Set(), want = [];
      function request(t, m) { need.add(t); t.used = clock; if (t.state === 'none') want.push([m, t]); }
      // Draw t, or the ready tiles below it that cover it in full.
      function fallback(t) {
        if (isReady(t)) { draw.add(t); need.add(t); t.used = clock; return; }
        t.children.forEach(fallback);
      }
      function refines(t) {
        return t.children.length > 0 && metric(t, eye) < switchAt(t.children[0].z);
      }
      // Ready, or replaced in full by ready tiles below it: such a tile is
      // not loaded again after it was removed for memory.
      function covered(t) {
        if (isReady(t)) return true;
        return refines(t) && t.children.every(covered);
      }
      function visit(t) {
        const m = metric(t, eye);
        if (refines(t)) {
          for (const c of t.children) if (isReady(c) || !covered(c)) request(c, metric(c, eye));
          if (t.children.every(covered)) {
            need.delete(t); keep.add(t); t.used = clock;
            t.children.forEach(visit);
            return;
          }
        }
        request(t, m);
        if (isReady(t)) { draw.add(t); return; }
        if (t.children.length && t.children.every(coversFully)) t.children.forEach(fallback);
      }
      function coversFully(t) {
        return isReady(t) || (t.children.length > 0 && t.children.every(coversFully));
      }
      for (const r of roots) {
        if (r.metric === 'box' && metric(r, eye) >= switchAt(r.z)) continue;
        visit(r);
      }
      want.sort(function (a, b) { return a[0] - b[0]; });
      for (const w of want) startLoad(w[1]);

      let bytes = 0;
      const now = global.performance.now();
      for (const t of tiles) {
        if (t.state !== 'loaded') continue;
        const show = draw.has(t);
        // A tile that comes in and the tiles it replaces (or the reverse)
        // change in the same update, so their fades start together and split
        // every pixel between them (setModelFade).
        if (show && (!t.shown || t.fadeDir < 0)) fadeIn(t, now);
        else if (!show && t.shown && t.fadeDir >= 0) fadeOut(t, now);
        const pre = !show && (need.has(t) || keep.has(t));
        if (pre !== t.prefetch) { t.prefetch = pre; viewer.setModelPrefetch(t.sid, pre); }
        bytes += t.bytes;
      }
      if (bytes > budget) {
        const spare = tiles.filter(function (t) { return t.state === 'loaded' && !need.has(t) && !t.shown; })
                           .sort(function (a, b) { return (keep.has(a) - keep.has(b)) || a.used - b.used; });
        for (const t of spare) {
          if (bytes <= budget) break;
          if (!viewer.removeModel(t.sid)) continue;
          bySid.delete(t.sid);
          bytes -= t.bytes;
          Object.assign(t, { state: 'none', sid: -1, shown: false, prefetch: false, ready: false });
        }
      }
    }

    // ---- Cross-fade ------------------------------------------------------
    // fadeDir: 1 coming in (normal half of the dither pattern), -1 going out
    // (the other half, then hidden), 0 steady. The share follows a smoothstep
    // over fadeMs.
    let fadeRaf = 0;
    //
    // Each fading tile has a linear progress fadeU (0 hidden, 1 shown) and
    // keeps its dither half for the whole fade: a tile that comes in takes
    // the normal half, a tile that goes out the other half. If the fade turns
    // round it goes back from where it is, on the same half, so a pair that
    // reverses together still splits every pixel between them.
    function smooth(u) { return u * u * (3 - 2 * u); }
    function applyFade(t) { viewer.setModelFade(t.sid, smooth(t.fadeU), t.fadeOther); }
    function fadeIn(t, now) {
      if (!t.shown) { t.shown = true; viewer.setModelHidden(t.sid, false); }
      if (fadeMs <= 0) { t.fadeDir = 0; viewer.setModelFade(t.sid, null); return; }
      if (!t.fadeDir) { t.fadeU = 0; t.fadeOther = false; }
      t.fadeDir = 1;
      t.fadeLast = now;
      applyFade(t);
      runFades();
    }
    function fadeOut(t, now) {
      if (fadeMs <= 0) { endFadeOut(t); return; }
      if (!t.fadeDir) { t.fadeU = 1; t.fadeOther = true; }
      t.fadeDir = -1;
      t.fadeLast = now;
      applyFade(t);
      runFades();
    }
    function endFadeOut(t) {
      t.fadeDir = 0;
      t.shown = false;
      viewer.setModelHidden(t.sid, true);
      viewer.setModelFade(t.sid, null);
    }
    function runFades() {
      if (fadeRaf || stopped) return;
      fadeRaf = global.requestAnimationFrame(stepFades);
    }
    function stepFades(now) {
      fadeRaf = 0;
      if (stopped) return;
      let active = false;
      for (const t of tiles) {
        if (t.state !== 'loaded' || !t.fadeDir) continue;
        const dt = Math.max(0, now - t.fadeLast);
        t.fadeLast = now;
        t.fadeU = Math.min(1, Math.max(0, t.fadeU + t.fadeDir * dt / fadeMs));
        if (t.fadeDir > 0 && t.fadeU >= 1) { t.fadeDir = 0; viewer.setModelFade(t.sid, null); continue; }
        if (t.fadeDir < 0 && t.fadeU <= 0) { endFadeOut(t); continue; }
        active = true;
        applyFade(t);
      }
      if (active) runFades();
    }

    let framed = false;
    const offLoaded = viewer.onModelLoaded(function (detail) {
      const t = bySid.get(detail.sourceId);
      if (!t || t.state !== 'loading') return;
      loadsInFlight--;
      if (stopped) {
        // Loaded after stop(): take it out again.
        if (viewer.isLive()) viewer.removeModel(t.sid);
        bySid.delete(t.sid);
        Object.assign(t, { state: 'none', sid: -1 });
        if (loadsInFlight <= 0) offLoaded();
        return;
      }
      t.state = 'loaded';
      t.shown = false; t.prefetch = true; t.ready = false; t.fadeDir = 0;
      viewer.setModelHidden(t.sid, true);
      viewer.setModelPrefetch(t.sid, true);
      // The first model of a scene is framed by the viewer; keep the view
      // the page asked for.
      if (geo._hasView() && !framed) { framed = true; geo._replayView(); }
      update();
    });
    const timer = global.setInterval(update, o.intervalMs || 200);
    // Stop streaming and take all tiles out of the scene. Loads still in
    // flight are taken out when they end.
    function stop() {
      if (stopped) return;
      stopped = true;
      global.clearInterval(timer);
      if (fadeRaf) { global.cancelAnimationFrame(fadeRaf); fadeRaf = 0; }
      const live = viewer.isLive();
      for (const t of tiles) {
        if (t.state !== 'loaded') continue;
        if (live) viewer.removeModel(t.sid);
        bySid.delete(t.sid);
        Object.assign(t, { state: 'none', sid: -1, shown: false, prefetch: false, ready: false, fadeDir: 0 });
      }
      if (loadsInFlight <= 0 || !live) offLoaded();
    }
    update();

    return {
      tiles: tiles,
      update: update,
      stats: function () {
        const out = { shown: {}, loaded: 0, loading: loadsInFlight, bytes: 0, fading: 0 };
        for (const t of tiles) {
          if (t.state === 'loaded' && t.fadeDir) out.fading++;
          if (t.shown) out.shown[t.key.split('/')[0] + ' ' + t.z] = (out.shown[t.key.split('/')[0] + ' ' + t.z] || 0) + 1;
          if (t.state === 'loaded') { out.loaded++; out.bytes += t.bytes; }
        }
        return out;
      },
      stop: stop,
    };
  }

  // Where the sun is, seen from latitude / longitude (degrees, east and north
  // positive) at `date` (a Date, or anything Date accepts; the UTC instant is
  // what counts). Returns { azimuth, elevation } in degrees: azimuth clockwise
  // from true north, elevation above the horizon (negative at night). NOAA's
  // solar position equations, good to a few hundredths of a degree for the
  // years architecture cares about.
  function sunPosition(date, lat, lon) {
    const rad = Math.PI / 180;
    const jd = date.getTime() / 86400000 + 2440587.5;
    const t = (jd - 2451545.0) / 36525;
    const L0 = ((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360 + 360) % 360;
    const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const C = Math.sin(M * rad) * (1.914602 - t * (0.004817 + 0.000014 * t))
            + Math.sin(2 * M * rad) * (0.019993 - 0.000101 * t) + Math.sin(3 * M * rad) * 0.000289;
    const omega = 125.04 - 1934.136 * t;
    const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * rad);
    const eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
              + 0.00256 * Math.cos(omega * rad);
    const decl = Math.asin(Math.sin(eps * rad) * Math.sin(lambda * rad));
    const y = Math.pow(Math.tan(eps * rad / 2), 2);
    const eqTime = 4 / rad * (y * Math.sin(2 * L0 * rad) - 2 * e * Math.sin(M * rad)
                 + 4 * e * y * Math.sin(M * rad) * Math.cos(2 * L0 * rad)
                 - 0.5 * y * y * Math.sin(4 * L0 * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
    const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
    const tst = (((utcMin + eqTime + 4 * lon) % 1440) + 1440) % 1440;
    const ha = (tst / 4 - 180) * rad;
    const latr = lat * rad;
    const cosZ = Math.sin(latr) * Math.sin(decl) + Math.cos(latr) * Math.cos(decl) * Math.cos(ha);
    const elevation = 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) / rad;
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(latr) - Math.tan(decl) * Math.cos(latr));
    const azimuth = ((az / rad + 180) % 360 + 360) % 360;
    return { azimuth, elevation };
  }

  global.IfcViewer = { create: create, sizeUrl: sizeUrl, packColor: packColor, sunPosition: sunPosition,
                       geo: { geodeticToEcef: geodeticToEcef, ecefToGeodetic: ecefToGeodetic,
                              enuToEcef: enuToEcef, rigidInverse: rigidInverse } };
})(window);
