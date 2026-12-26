Tutorial 1 — Load Your First Model
==================================

Goal
----

Open a ``.ifcview`` sidecar and see it rendered.

Prerequisites
-------------

* A built viewer (see :doc:`../build`).
* A ``.ifcview`` sidecar. If you don't have one, use the
  ``sample.ifcview`` that ships in ``src/ifcviewer-web``.
* A WebGPU-capable browser **or** the desktop Qt build.

Step 1 — Prepare the page / main
--------------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      Create ``my-viewer.html`` next to ``IfcViewerWeb.js`` /
      ``IfcViewerWeb.wasm`` / ``ifcviewer.js`` in your built web dir:

      .. code-block:: html

         <!DOCTYPE html>
         <html lang="en">
         <body style="margin:0">
           <canvas id="viewer-canvas" style="width:100vw;height:100vh"></canvas>
           <script src="IfcViewerWeb.js"></script>
           <script type="module">
             import { IfcViewer } from './ifcviewer.js';
             window.viewer = await IfcViewer.create({
               canvas: document.getElementById('viewer-canvas'),
             });
           </script>
         </body>
         </html>

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      Create ``main.cpp`` in a new target that links ``IfcViewerCore``
      and Qt:

      .. code-block:: cpp

         #include <QGuiApplication>
         #include "Federation.h"
         #include "ViewportWindow.h"

         int main(int argc, char* argv[]) {
             QGuiApplication app(argc, argv);
             Federation fed;
             ViewportWindow window;
             window.bindFederation(&fed);
             window.resize(1280, 800);
             window.show();
             return app.exec();
         }

Step 2 — Boot the viewer
------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      Serve the directory and open the page:

      .. code-block:: shell

         python3 -m http.server --directory build-web 8080
         # http://localhost:8080/my-viewer.html

      Open the browser console. ``window.viewer`` should be defined.

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      Build and run:

      .. code-block:: shell

         cmake --build build-desktop --target my-viewer
         ./build-desktop/my-viewer

Step 3 — Wait for the GPU to be ready
-------------------------------------

The viewer is live after a two-stage async boot: ``create`` resolves
when the wasm is up, but the WebGPU device may still be initialising.

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         await viewer.ready;      // GPU device is live
         console.log('ready');

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      On the desktop ``window.show()`` returns immediately; the first
      frame is drawn asynchronously by the Qt event loop. Connect to
      ``Federation::modelLoaded`` to know when a model is in the scene.

Step 4 — Load a sidecar
-----------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         // From a URL on the same origin:
         const sid = await viewer.addUrl('/sample.ifcview');

         // Or from a file the user picks:
         const file = /* a File from <input type="file"> */;
         const sid2 = await viewer.addFile(file);

      Call ``viewer.viewAll()`` if the camera is pointing somewhere empty.

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         int sid = fed.addSidecarFromPath("sample.ifcview");
         // The window will fit-all on the first modelLoaded signal.

Step 5 — Verify
---------------

* You should see geometry.
* The camera orbits with LMB (web preset) / MMB (blender preset).
* Scroll zooms.

Troubleshooting
---------------

* **Blank canvas, console says "navigator.gpu missing"** — your browser
  does not support WebGPU. Try Chrome / Edge recent stable.
* **``createIfcViewer not found``** — load order matters: ``IfcViewerWeb.js``
  must come **before** ``ifcviewer.js``.
* **"Could not size …"** — your server is not returning ``Content-Length``
  on ``HEAD`` or ``Content-Range`` on a Range probe. Use
  ``python3 -m http.server`` or any static host that supports Range.
* **The scene is centred far from the origin** — pass
  ``setFalseOrigin({...})`` before loading; see
  :doc:`04-federation-two-models`.

Next
----

Hook up click events: :doc:`02-selection-events`.
