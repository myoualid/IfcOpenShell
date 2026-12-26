Chapter 1 — Overview
====================

What IfcViewer is
-----------------

IfcViewer renders large IFC federations in real time. It is engineered
around three constraints that typical scene renderers do not share:

1. **Industrial federations are big.** Infrastructure jobs routinely
   stack a dozen 500 MB–2 GB sidecars. The viewer never materialises the
   whole scene — it streams geometry in **chunks** sized to the camera's
   working set and evicts under a budget.
2. **Surveyor coordinates are far from the origin.** Per-instance
   transforms are ``float32``; raw map coordinates would quantise to
   ~0.5 m. The viewer carries a **false origin** so the scene drifts near
   ``(0, 0, 0)``.
3. **The same code must run on the desktop and in a browser.** Hence a
   clean split between IfcViewerCore (platform-agnostic C++) and the two
   thin shells (Qt + ``wgpu-native``; Emscripten + Dawn/WebGPU).

Repo layout
-----------

::

    src/
    ├── ifcviewer/            # Desktop app (Qt) + IfcViewerCore (shared)
    │   ├── CMakeLists.txt
    │   ├── ViewportWindow.{h,cpp}       # Qt QWindow + input
    │   ├── ViewportCore.{h,cpp}         # Portable render + frame loop
    │   ├── Federation.{h,cpp}           # Multi-model scene
    │   ├── SceneLoader.{h,cpp}          # Opens one or more sidecars
    │   ├── GeometryStreamer.{h,cpp}     # Chunk requests → GPU uploads
    │   ├── StreamingLoader.{h,cpp}      # Range reads over disk/HTTP
    │   ├── StreamingThread.{h,cpp}      # The I/O thread
    │   ├── ChunkPlanner.{h,cpp}         # What should be resident?
    │   ├── BufferPool.{h,cpp}           # GPU buffer sub-allocator
    │   ├── GpuBudget.{h,cpp}            # Residency budget enforcement
    │   ├── InstanceCompose.{h,cpp}      # LOD + instance composition
    │   ├── LodBuilder.{h,cpp}
    │   ├── SelectionState.h             # Set of selected objectIds
    │   ├── VisibilityState.h            # Set of hidden objectIds
    │   ├── OverlayRenderer.{h,cpp}      # Axes gizmo, section plane, HUD
    │   ├── SectionPlane.h               # Clipping plane state
    │   ├── AreaMeasurement, LengthMeasurement, …
    │   ├── SidecarCache.{h,cpp}         # In-memory decoded sidecar
    │   ├── SidecarBuilder.{h,cpp}       # Build .ifcview from a model
    │   ├── SidecarLayout, SidecarCompress
    │   ├── Federation / FederationMath  # False origin, transforms, units
    │   └── tests/                        # GoogleTest unit tests
    │
    └── ifcviewer-web/        # Browser build + JS integration layer
        ├── CMakeLists.txt   # emcmake (Emscripten) build root
        ├── main_web.cpp     # wasm entry; wires up Dawn/WebGPU
        ├── WebViewportHost.{h,cpp}
        ├── WebFederation.{h,cpp}
        ├── web/
        │   ├── ifcviewer.js        # Public JS API — the IfcViewer namespace
        │   ├── IfcViewerWeb.html   # Fullscreen demo
        │   ├── embedded.html       # Embedded-in-page demo
        │   └── scripting.html      # Scripting playground
        └── tests/                  # Playwright specs

The IfcViewerCore target
------------------------

``IfcViewerCore`` is the static library that both builds consume. It is
the subset of ``src/ifcviewer`` that compiles without Qt and without
OpenCASCADE — the modules in the tree above with the exception of
``AppSettings`` (Qt ``QObject``), ``ViewportWindow`` (``QWindow``) and
``LogQt``. Under Emscripten, the top-level ``src/ifcviewer`` CMakeLists is
pulled in with ``EXCLUDE_FROM_ALL`` and only ``IfcViewerCore`` is linked.

Two render backends on one core
-------------------------------

``ViewportCore`` is the portable renderer. It talks to WebGPU through the
``webgpu.h`` C API — the same header for both backends:

* Desktop → ``wgpu-native``'s implementation of ``webgpu.h``. Platform
  surfaces (``WGPUSurface``) are produced per-OS in
  ``ViewportWindow.cpp`` (Win32 / X11 / Wayland) and
  ``MetalSurface_mac.mm`` (Cocoa + Metal).
* Web → Dawn's ``emdawnwebgpu`` port exposes the same ``webgpu.h`` on top
  of the browser's WebGPU surface, which is bound to the HTML
  ``<canvas>``.

Because the surface is the only platform-specific thing, every pipeline,
bind-group, buffer, and shader module is literally the same C++ in both
builds.

How a frame runs
----------------

For each frame the viewer:

1. **Plans** the working set — ``ChunkPlanner`` walks every model's
   element bounds against the view frustum and the pixel footprint, and
   builds a priority-ordered list of chunks that should be resident.
2. **Streams** — the streaming thread issues reads (``pread`` on desktop,
   ``fetch`` with HTTP Range in the browser), decompresses zstd chunks,
   and hands buffers to the GPU uploader.
3. **Composes** — ``InstanceCompose`` writes instance buffers (world
   matrix, flags, mesh indirection) in LOD order, respecting
   ``SelectionState`` and ``VisibilityState``.
4. **Draws** — one indirect draw per LOD class, plus overlay passes
   (section gizmo, axes, outline).
5. **Reconciles budget** — ``GpuBudget`` evicts chunks the camera is not
   looking at when VRAM pressure demands it; eviction never drops a chunk
   that's currently in the working set.

Vocabulary
----------

Several terms recur across the code and the docs:

**Sidecar**
    A ``.ifcview`` file. A chunk-addressed, zstd-compressed geometry
    container built from an IFC model. See :doc:`sidecar-format`.

**Chunk**
    The unit of streaming. One chunk holds one mesh or a run of
    instances, keyed by a byte-range inside its sidecar.

**Source**
    One addressable byte source backing a sidecar — a path on disk, a
    URL, or a user-picked ``File``. Each source gets a stable
    ``sourceId`` for the session.

**Session model id**
    The core's internal id for a loaded model. Not the same as a
    ``sourceId`` (which is minted at registration), and never the same
    across sessions.

**ObjectId**
    A ``u32`` per element, assigned by the renderer. Unique across the
    whole federation but only meaningful for the current session.
    Selection, visibility, colour and object enumeration all key off it.

**GlobalId / GUID**
    The IFC-stable identity. The viewer stores them lazily — the first
    ``getObjects()`` resolution builds the lookup table.

**False origin**
    The point in surveyor coordinates that the scene treats as
    ``(0, 0, 0)``. See :doc:`federation`.

**Working set**
    The chunks the camera *should* have resident given the current view.
    When the GPU can't fit them all, the renderer reports
    ``workingSet.chunksMissing`` and leaves it to the host to evict a
    model.
