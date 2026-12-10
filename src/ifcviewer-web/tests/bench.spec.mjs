// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

// Large-scene benchmark. Opt-in: set BENCH_IFCVIEW to an .ifcview on disk.
// The model is loaded BENCH_COPIES times (default 25) in the same place, and
// the camera looks at it from 60 m: one real file gives N times the geometry
// in one view. Page memory sets the limit (50 copies of File 1 work).
// Files over 100 MB do not pass page.route; use smaller files.
//   BENCH_OUT  writes the result as JSON to this path.
// Measured: time until every chunk is resident, then 5 s of orbiting:
// frame intervals (rAF), the viewer's own frame time, draw calls, GPU cache
// and wasm heap.
const FILE = process.env.BENCH_IFCVIEW;
const COPIES = Number(process.env.BENCH_COPIES || 25);

test.skip(!FILE, 'set BENCH_IFCVIEW to run the benchmark');
test.setTimeout(300_000);

test('large scene: load, orbit, memory', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/bench.ifcview', (route) =>
    route.fulfill({ body: readFileSync(FILE), contentType: 'application/octet-stream' }));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });

  const r = await page.evaluate(async (copies) => {
    const v = window.viewer;
    v.clearScene();
    const bytes = await (await fetch('/bench.ifcview')).arrayBuffer();
    let loaded = 0, onLoad = null;
    v.onModelLoaded(() => { loaded++; if (onLoad) onLoad(); });
    const until = (n) => new Promise((resolve) => { onLoad = () => { if (loaded >= n) resolve(); }; onLoad(); });
    const t0 = performance.now();
    // Every copy in the same place: N times the geometry in one view.
    for (let i = 0; i < copies; i++) await v.addFile(new File([bytes], 'm' + i + '.ifcview'));
    await until(copies);
    const tLoaded = performance.now() - t0;
    // Aim at the model: the surface under the drawn pixel nearest the median of a
    // transparent snapshot, seen from 60 m (stray far objects make viewAll wide).
    v.viewAll();
    const shot = await createImageBitmap(await v.snapshot({ transparent: true }));
    const oc = new OffscreenCanvas(shot.width, shot.height), g = oc.getContext('2d');
    g.drawImage(shot, 0, 0);
    const px = g.getImageData(0, 0, shot.width, shot.height).data, xs = [], ys = [];
    for (let y = 0; y < shot.height; y++) for (let x = 0; x < shot.width; x++) {
      if (px[(y * shot.width + x) * 4 + 3] > 0) { xs.push(x); ys.push(y); }
    }
    const mx = xs.slice().sort((p, q) => p - q)[xs.length >> 1], my = ys.slice().sort((p, q) => p - q)[ys.length >> 1];
    // Nearest drawn pixels first; lines (floor axes) are drawn but not pickable.
    const order = xs.map((x, i) => i).sort((p, q) => Math.hypot(xs[p] - mx, ys[p] - my) - Math.hypot(xs[q] - mx, ys[q] - my));
    const css = v.canvas().getBoundingClientRect().width / shot.width;
    let hit = null;
    for (let k = 0; k < order.length && k < 4000 && !hit; k += 20) hit = await v.pickSurface(xs[order[k]] * css, ys[order[k]] * css);
    if (hit) v.setCamera({ target: hit.point, distance: 60, pitch: 25 });
    // Wait until the working set is resident (or 120 s).
    const tw = performance.now();
    await new Promise((resolve) => {
      (function poll() {
        const s = v.stats();
        if ((s && s.workingSet.chunks > 0 && s.workingSet.chunksMissing === 0) || performance.now() - tw > 120_000) resolve();
        else setTimeout(poll, 100);
      })();
    });
    const tResident = performance.now() - tw;

    // Orbit for 5 s and sample every frame.
    const frames = [], viewerMs = [];
    const c = v.getCamera();
    await new Promise((resolve) => {
      const start = performance.now();
      let last = start;
      (function step(now) {
        frames.push(now - last); last = now;
        const s = v.stats(); if (s) viewerMs.push(s.frameTimeMs);
        v.setCamera(Object.assign({}, c, { yaw: c.yaw + (now - start) * 0.03 }));
        if (now - start < 5000) requestAnimationFrame(step); else resolve();
      })(start);
    });
    const pct = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
    const s = v.stats();
    return {
      copies,
      fileBytes: bytes.byteLength,
      loadMs: Math.round(tLoaded),
      residentMs: Math.round(tResident),
      frames: frames.length,
      frameMsP50: +pct(frames.slice(1), 0.5).toFixed(2),
      frameMsP95: +pct(frames.slice(1), 0.95).toFixed(2),
      viewerFrameMsP50: +pct(viewerMs, 0.5).toFixed(2),
      viewerFrameMsP95: +pct(viewerMs, 0.95).toFixed(2),
      objects: s.objects, triangles: s.triangles, drawCalls: s.drawCalls,
      vramUsedMB: +(s.vram.usedBytes / 1048576).toFixed(1),
      wasmHeapMB: +(window.Module ? window.Module.HEAPU8.length / 1048576 : 0).toFixed(1),
      jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
      modelCount: v.modelCount(), aimed: !!hit,
    };
  }, COPIES);

  if (process.env.BENCH_SHOT) await page.screenshot({ path: process.env.BENCH_SHOT });
  console.log('BENCH ' + JSON.stringify(r));
  if (process.env.BENCH_OUT) writeFileSync(process.env.BENCH_OUT, JSON.stringify(r, null, 2));
  expect(r.objects.total).toBeGreaterThan(0);
  expect(errors, errors.join('\n')).toEqual([]);
});
