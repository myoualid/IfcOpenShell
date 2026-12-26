Tutorial 6 — Embed the Viewer in a Dashboard
============================================

Goal
----

Place the viewer in a sized DOM box next to a sidebar listing loaded
models with their streaming progress and GPU residency.

Prerequisites
-------------

Tutorials :doc:`01-first-model` and :doc:`03-color-and-visibility` done.
This tutorial is web-only.

Step 1 — Lay out the page
-------------------------

The canvas MUST have ``id="viewer-canvas"``. Give its parent a definite
size.

.. code-block:: html

   <style>
     body { margin: 0; font-family: sans-serif; display: flex; }
     #viewer-box { position: relative; width: 70vw; height: 100vh; }
     #viewer-canvas { display: block; width: 100%; height: 100%; }
     #marquee { position: absolute; display: none; z-index: 5;
                pointer-events: none;
                border: 1px solid #4a9eff;
                background: rgba(74,158,255,.15); }
     aside { flex: 1; padding: 1rem; border-left: 1px solid #ddd; }
     li.unloaded b { opacity: .5; font-style: italic; }
     .bar { height: 4px; background: #eee; border-radius: 2px; }
     .bar > i { display: block; height: 100%; background: #3182ce; }
   </style>

   <div id="viewer-box">
     <canvas id="viewer-canvas"></canvas>
     <div id="marquee"></div>
   </div>
   <aside>
     <h3>Models</h3>
     <ul id="models"></ul>
     <p id="gpu">GPU memory: —</p>
   </aside>

Step 2 — Boot the viewer with ``onFrame``
-----------------------------------------

``onFrame`` runs every rendered frame — the natural place to refresh
the sidebar.

.. code-block:: javascript

   import { IfcViewer } from './ifcviewer.js';

   const models = [];     // [{ name, sid, resident, total, vram, unloaded }]
   const listEl = document.getElementById('models');
   const gpuEl  = document.getElementById('gpu');

   const viewer = await IfcViewer.create({
     canvas: document.getElementById('viewer-canvas'),
     onFrame(v) {
       if (!models.length) return;
       for (let i = 0; i < models.length; i++) {
         const p = v.modelProgress(i);
         models[i].resident = p.resident;
         models[i].total    = p.total;
         models[i].vram     = v.modelVramBytes(models[i].sid);
       }
       render();
       const s = v.stats();
       if (s) gpuEl.textContent =
         `GPU: ${Math.round(s.vram.usedBytes/1e6)} / ` +
         `${Math.round(s.vram.capacityBytes/1e6)} MB`;
     },
   });
   await viewer.ready;

Step 3 — Add a model via a file input
-------------------------------------

.. code-block:: html

   <input id="file" type="file" accept=".ifcview" multiple>

.. code-block:: javascript

   document.getElementById('file').addEventListener('change', async ev => {
     for (const file of ev.target.files) {
       const sid = await viewer.addFile(file);
       models.push({ name: file.name, sid,
                     resident: 0, total: 0, vram: 0, unloaded: false });
     }
   });

Step 4 — Render the sidebar
---------------------------

.. code-block:: javascript

   function render() {
     listEl.innerHTML = '';
     for (const [i, m] of models.entries()) {
       const pct = m.total ? Math.round(100 * m.resident / m.total) : 0;
       const li = document.createElement('li');
       li.className = m.unloaded ? 'unloaded' : '';
       li.innerHTML =
         `<b>${m.name}</b> — ${m.unloaded ? 'unloaded' : pct + '%'} ` +
         `<button data-i="${i}">${m.unloaded ? 'Load' : 'Unload'}</button>` +
         `<div class="bar"><i style="width:${pct}%"></i></div>`;
       listEl.appendChild(li);
     }
   }

Step 5 — Unload / load from the sidebar
---------------------------------------

Unload frees a model's GPU memory while it stays in the scene — the
lever when the GPU memory line reports chunks that cannot be loaded.

.. code-block:: javascript

   listEl.addEventListener('click', ev => {
     const btn = ev.target.closest('button[data-i]');
     if (!btn) return;
     const m = models[+btn.dataset.i];
     if (m.unloaded) {
       if (!viewer.loadModel(m.sid)) {
         alert('Not enough GPU memory to load ' + m.name);
         return;
       }
     } else {
       viewer.unloadModel(m.sid);
     }
     m.unloaded = viewer.modelUnloaded(m.sid);
     render();
   });

Step 6 — Report the selected object
-----------------------------------

.. code-block:: javascript

   const selEl = document.createElement('p');
   document.querySelector('aside').appendChild(selEl);

   viewer.onSelect(sel => {
     if (!sel.guid) { selEl.textContent = ''; return; }
     const name = sel.modelIndex != null ? models[sel.modelIndex]?.name : '';
     selEl.textContent = `${name}  ${sel.guid}`;
   });

Step 7 — Watch for pressure
---------------------------

Persistent ``workingSet.chunksMissing`` means the scene does not fit
in GPU memory. Surface it in the sidebar and suggest unloading:

.. code-block:: javascript

   let shortfallSince = 0;
   // in onFrame, after reading stats:
   if (!s.workingSet.chunksMissing) shortfallSince = 0;
   else if (!shortfallSince)        shortfallSince = performance.now();
   const persistent = shortfallSince &&
                      performance.now() - shortfallSince > 3000;
   if (persistent) {
     gpuEl.textContent +=
       ` — full: ${s.workingSet.chunksMissing} chunks not loaded. ` +
       `Unload a model to make room.`;
   }

A few chunks right after a camera move are normal and resolve
themselves within one or two frames; the 3-second gate keeps the
message from flashing on every pan.

That's it
---------

See ``web/embedded.html`` in the source tree for the complete working
version of this layout — same ideas, slightly fancier CSS.
