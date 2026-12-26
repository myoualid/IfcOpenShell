Chapter 3 — Getting Started
===========================

Pick your target. The viewer runs in a browser (WebGPU) or as a desktop
Qt app (``wgpu-native``); the code tabs below pair in both.

Launching the viewer
--------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: html

         <!DOCTYPE html>
         <canvas id="viewer-canvas" width="1280" height="800"></canvas>

         <script src="IfcViewerWeb.js"></script>
         <script type="module">
           import { IfcViewer } from './ifcviewer.js';

           const viewer = await IfcViewer.create({
             canvas: document.getElementById('viewer-canvas'),
             navPreset: 'blender',
           });
           await viewer.ready;                              // GPU up
           await viewer.addUrl('/model.ifcview');
         </script>

      Serve the directory over HTTP (``file://`` won't do — the wasm
      needs ``fetch``):

      .. code-block:: shell

         python3 -m http.server --directory build-web 8080
         # open http://localhost:8080/IfcViewerWeb.html

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         // Minimal main.cpp — see src/ifcviewer/CMakeLists.txt for the real one.
         #include <QGuiApplication>
         #include "Federation.h"
         #include "ViewportWindow.h"

         int main(int argc, char* argv[]) {
             QGuiApplication app(argc, argv);

             Federation fed;
             fed.setFederationUnit({ "METRE", "" });
             fed.addSidecarFromPath("model.ifcview");

             ViewportWindow window;
             window.bindFederation(&fed);
             window.resize(1280, 800);
             window.show();

             return app.exec();
         }

   .. tab-item:: Python (sidecar build)
      :sync: py

      .. code-block:: python

         # Python does not drive the viewer directly; it produces the sidecar
         # the viewer streams. The desktop and web builds consume the same file.
         import ifcopenshell
         from bonsai.bim.module.ifcviewer import build_sidecar

         ifc = ifcopenshell.open("project.ifc")
         build_sidecar(ifc, out_path="model.ifcview")

Loading a model
---------------

Three entry points on the web viewer; two in the C++ core.

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         // From a user-picked <input type="file">:
         const sid1 = await viewer.addFile(fileInput.files[0]);

         // From a URL (streamed via HTTP Range):
         const sid2 = await viewer.addUrl('/model.ifcview');

         // Replace the current scene instead of appending:
         await viewer.addUrl(url, { replace: true, name: 'Arch' });

         // Opt in to the OPFS cache for warm re-opens / offline:
         await viewer.addUrl(url, { cache: true });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         // Through Federation (see Federation.h). Each returns a sourceId.
         int sid1 = fed.addSidecarFromPath(QString("model.ifcview"));
         int sid2 = fed.addSidecarFromUrl(QUrl("https://cdn/model.ifcview"));

         // Replace vs append:
         fed.clearScene();
         fed.addSidecarFromPath("newmodel.ifcview");

Boot sequence (web)
-------------------

``IfcViewer.create(opts)`` runs three asynchronous phases:

1. **Load wasm.** The Emscripten factory instantiates the module and
   fires ``onRuntimeInitialized``. The runtime is kept alive
   (``noExitRuntime: true``) because the WebGPU adapter / device
   callbacks arrive *after* ``main()`` returns.
2. **Start the RAF loop.** Registered inside ``onRuntimeInitialized``
   (not from the ``await`` continuation — that nesting stalls Dawn-web's
   device callback). Each frame polls for ``Module._app_ptr`` and, once
   present, calls ``_raf_tick_c``.
3. **Resolve ``viewer.ready``.** Once the GPU device is live,
   ``viewer.ready`` resolves and ``opts.onReady(viewer)`` fires.

Hence the two-step pattern:

.. code-block:: javascript

   const viewer = await IfcViewer.create({ canvas });   // wasm up
   await viewer.ready;                                  // GPU up

Boot sequence (desktop)
-----------------------

On the desktop the Qt ``QGuiApplication`` constructor sets up the event
loop; the ``ViewportWindow`` acquires the native window handle, creates
the ``WGPUSurface`` (per OS), requests an adapter and a device, and
starts a vsync-timed render tick. ``Federation`` can be populated before
or after ``window.show()`` — pending loads become visible as the
streaming thread completes them.

Common pitfalls
---------------

* **No ``viewer-canvas`` id** (web). The wasm hard-codes that selector.
* **Serving over ``file://``** (web). Use any static HTTP server.
* **Resolving a GlobalId too early**: ``setSelection(['3vB...'])`` needs
  ``await viewer.getObjects()`` to have resolved at least once — that
  call lazily builds the element table.
* **Missing WebGPU**: always guard with ``if (!navigator.gpu) …``.
* **Qt plugin path** on desktop: when launching outside a Qt installer,
  export ``QT_PLUGIN_PATH`` to the Qt lib directory or Qt will fail to
  find the platform plugin.
