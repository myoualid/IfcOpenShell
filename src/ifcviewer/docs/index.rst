IfcViewer
=========

IfcViewer is the IfcOpenShell real-time viewer: a WebGPU/wgpu-based 3D
renderer for very large IFC federations. It ships in two flavours sharing
the same core:

* **Desktop** (``src/ifcviewer``) — a Qt 6 application linking
  ``wgpu-native``. Platform surfaces: Win32, X11, Wayland, Cocoa + Metal.
* **Web** (``src/ifcviewer-web``) — an Emscripten build of the same core,
  rendered to a WebGPU canvas, driven from JavaScript via
  ``web/ifcviewer.js``.

Underneath both sits **IfcViewerCore** — the Qt-free, OpenCASCADE-free
portion that implements the sidecar format, the chunk planner, the GPU
budget, the streaming loader, LOD building, instance composition,
selection, visibility, federation, and the viewport.

How to read these docs
----------------------

* Start with :doc:`overview` if you're new to the codebase.
* :doc:`architecture` is the module-by-module tour of the C++ core.
* :doc:`getting-started` boots the viewer — pick your language tab.
* The :doc:`tutorials/index` chapter is short step-by-step guides.
* :doc:`api-web` is the full JavaScript API.
* :doc:`api-cpp` is the C++ core API with pointers into the header files.
* :doc:`sidecar-format` documents the ``.ifcview`` on-disk layout.

Language-switchable code panels
-------------------------------

Many examples below are presented in multiple languages. Click the tabs:

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         import { IfcViewer } from './ifcviewer.js';

         const viewer = await IfcViewer.create({ canvas });
         await viewer.ready;
         await viewer.addUrl('/model.ifcview');
         viewer.setSelection(['3vB2YO$MX4xv5uCqZZG05x']);

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         // See src/ifcviewer/ViewportWindow.{h,cpp} + Federation.{h,cpp}.
         Federation fed(/*parent=*/nullptr);
         fed.setFederationUnit({ "METRE", "" });
         fed.addSidecarFromPath("model.ifcview");

         // ViewportWindow owns the ViewportCore and drives the frame loop.
         ViewportWindow window;
         window.bindFederation(&fed);
         window.show();

   .. tab-item:: Python (bindings)
      :sync: py

      .. code-block:: python

         # The viewer itself is C++/JS; from Python you typically produce the
         # .ifcview sidecar that the viewer streams. See the Bonsai add-on and
         # ifcopenshell's SidecarBuilder exposure.
         import ifcopenshell
         from bonsai.bim.module.ifcviewer import build_sidecar

         model = ifcopenshell.open("project.ifc")
         build_sidecar(model, out_path="model.ifcview")

Chapters
--------

.. toctree::
   :maxdepth: 2
   :caption: Chapters

   overview
   architecture
   getting-started
   api-web
   api-cpp
   federation
   caching
   sidecar-format
   tutorials/index
   build
   testing

Indices
-------

* :ref:`genindex`
* :ref:`search`
