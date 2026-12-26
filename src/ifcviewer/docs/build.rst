Chapter 9 — Building the Viewer
===============================

Two CMake roots, one shared ``IfcViewerCore`` library.

Desktop build
-------------

.. code-block:: shell

   # From the repository root:
   cmake -S src/ifcviewer -B build-desktop \
       -DCMAKE_BUILD_TYPE=Release \
       -DQT_DIR=/path/to/Qt/6.x/lib/cmake/Qt6
   cmake --build build-desktop -j

Requirements:

* **CMake** ≥ 3.21
* **Qt 6** (Core, Gui) — passed via ``-DQT_DIR=...`` or installed
  system-wide
* **Eigen3** (header-only; fetched by ``find_package`` from the system)
* **wgpu-native** — the CMake script downloads a pinned pre-built
  release (``WGPU_NATIVE_VERSION``) for the host platform.

Platform surfaces are produced at build time via ``#ifdef`` branches in
``ViewportWindow.cpp`` (Win32, X11, Wayland) and
``MetalSurface_mac.mm`` (macOS). No external SDK is needed beyond the
compiler toolchain's defaults.

Web build (Emscripten + WebGPU)
-------------------------------

.. code-block:: shell

   # Activate the Emscripten SDK first:
   source /path/to/emsdk/emsdk_env.sh

   emcmake cmake -S src/ifcviewer-web -B build-web -DCMAKE_BUILD_TYPE=Release
   ninja -C build-web

   # Serve the whole build directory:
   python3 -m http.server --directory build-web 8080
   # Open http://localhost:8080/IfcViewerWeb.html

What the Emscripten build does differently
------------------------------------------

* Compiles ``IfcViewerCore`` only (no Qt, no OpenCASCADE). The
  ``src/ifcviewer`` subdir is pulled in with ``EXCLUDE_FROM_ALL``.
* Links against Dawn's ``emdawnwebgpu`` instead of ``wgpu-native``.
* ``-sMODULARIZE=1 -sEXPORT_NAME=createIfcViewer`` emits a reusable
  factory so multiple static pages share one wasm.
* ``-sEXIT_RUNTIME=0`` + ``Module.noExitRuntime=true`` (set in
  ``web/ifcviewer.js``) keeps the runtime alive after ``main()`` so
  Dawn-web's adapter / device callbacks land.
* ``-sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=256MB
  -sMAXIMUM_MEMORY=4GB`` — streaming + chunked geometry want a growing
  heap; the ceiling is the wasm32 pointer cap.
* ``-sFETCH=1`` for ``emscripten_fetch`` with HTTP Range.
* ``--embed-file=sample.ifcview@/sample.ifcview`` bakes a tiny sample
  into MEMFS so the fullscreen page renders on first load.

The complete ``EXPORTED_FUNCTIONS`` list sits in
``src/ifcviewer-web/CMakeLists.txt`` — every C entry point that
``web/ifcviewer.js`` wraps is listed there, plus ``_malloc`` / ``_free``
for id-array marshalling.

Static pages
------------

The web ``CMakeLists.txt`` copies four static files next to the wasm,
each via its own ``copy_if_different`` rule so editing a page re-copies
without a wasm relink:

* ``IfcViewerWeb.html`` — fullscreen demo
* ``embedded.html`` — embedded + JS integration
* ``scripting.html`` — scripting-API playground
* ``index.html`` — launcher
* ``ifcviewer.js`` — the JS integration layer

Building the documentation
--------------------------

.. code-block:: shell

   cd src/ifcviewer/docs
   python3 -m venv .venv && source .venv/bin/activate   # optional
   pip install -r requirements.txt
   make html
   # Output: _build/html/index.html

The configuration (``conf.py``) soft-falls-back to ``alabaster`` if
``furo`` is missing and drops ``sphinx-design`` / ``sphinx-copybutton``
if they are not installed, so ``make html`` still works with just
``sphinx`` on the path (though the language tabs will render as plain
code blocks).
