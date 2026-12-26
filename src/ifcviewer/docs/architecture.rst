Chapter 2 — Architecture
========================

This chapter walks every module in ``src/ifcviewer`` and names its role.
File paths are relative to ``src/ifcviewer`` unless noted otherwise.

Sidecar format and I/O
----------------------

``SidecarCache.{h,cpp}``
    The in-memory representation of a loaded sidecar: ``SidecarChunk``
    byte ranges, the ``ElementTableRecord`` list (objectId / GlobalId /
    name / type / bounding box), and the aggregate ``SidecarData``
    header. All sidecar consumers key off these structs.

``SidecarLayout.{h,cpp}``
    The on-disk layout: magic, version, section table, element table,
    chunk index. Readers and writers agree on offsets through this
    module. See :doc:`sidecar-format` for the byte-level description.

``SidecarCompress.{h,cpp}``
    zstd compression / decompression wrappers. Chunks are compressed
    independently so a single range read decompresses in isolation.

``SidecarBuilder.{h,cpp}``
    Builds a ``.ifcview`` from an ``ifcopenshell::file``. Qt-flavoured
    (``QObject``, signals) for the desktop build; the browser-side builder
    is driven externally by the ``ifcopenshell`` Python wheel or Bonsai.

Streaming pipeline
------------------

``StreamingLoader.{h,cpp}``
    The actual byte reader. Issues range reads against a source — a
    ``std::ifstream``, an HTTP endpoint, a user-picked blob — and surfaces
    completed reads as ``SidecarReadPlan`` entries.

``StreamingThread.{h,cpp}``
    The I/O thread that drives ``StreamingLoader``. One thread per
    process, round-robins across sources, so no model starves while
    another is dominant.

``GeometryStreamer.{h,cpp}``
    The engine-facing side of streaming: takes a prioritised request list
    from ``ChunkPlanner``, forwards reads to the thread, receives
    decompressed buffers, and schedules the GPU upload.

``ChunkPlanner.{h,cpp}``
    Decides what the working set should be. Walks every ``ElementInfo``
    against the view frustum, estimates on-screen pixel footprint, and
    emits a sorted list of chunk ids to make resident. The *only* module
    deciding what belongs on the GPU.

GPU memory
----------

``BufferPool.{h,cpp}``
    Sub-allocator over large WGPU buffers (one buffer, many offsets). The
    pool reports its ``usedBytes`` / ``capacityBytes`` through
    ``GpuMemoryInfo``.

``GpuBudget.{h,cpp}``
    The eviction policy. Given a target budget and the current working
    set, selects chunks to free. Never drops a chunk the camera is
    currently looking at.

``GpuAllocScope.{h,cpp}``
    RAII handle for GPU allocations tied to a model, so unloading a model
    drops its buffers deterministically.

``GpuMemory.h`` / ``FrameStats.h``
    Shared value types reported out through the scripting API as
    ``stats().vram`` and ``stats().workingSet``.

LOD and instance composition
----------------------------

``LodBuilder.{h,cpp}``
    Produces simplified representations per mesh for distant draws.
    ``LodStats`` reports the simplification ratios.

``InstanceCompose.{h,cpp}``
    Writes the per-frame instance buffers: mesh indirection, world
    matrix, colour override, selection flag, visibility flag. One pass
    per LOD class to minimise state changes.

``InstancedGeometry.h``
    The GPU struct definitions (``MeshGpu``, ``InstanceGpu``, with
    ``alignas(16)`` for std140 compatibility) and their CPU-side mirrors
    (``MeshInfo``, ``InstanceInfo``, ``StreamedMesh``, ``StreamedInstance``).

``VertexQuantization.h``
    The CPU side of the quantisation scheme used to compact vertex data
    before upload. Shaders dequantise with the per-mesh scale/offset
    stored on ``MeshGpu``.

Scene state
-----------

``SelectionState.h`` — the set of selected ``objectId`` s plus the active
object (last single pick). Mutated by click, box-select, and the
programmatic setters.

``VisibilityState.h`` — the set of hidden ``objectId`` s. Hide / show /
isolate operations all funnel through this.

``SectionPlane.h`` — the active clipping plane: origin, normal, enabled
flag. Driven by the UI gizmo (``SectionGizmoRenderer``).

Federation
----------

``Federation.{h,cpp}``
    Owns the list of loaded models and the federation state (unit, false
    origin, per-model transform). The Qt-flavoured public API lives
    here; the web build calls the equivalent functions through
    ``WebFederation.{h,cpp}``.

``FederationMath.{h,cpp}``
    Pure math: ``FederationConfig``, ``FederatedFalseOrigin``,
    ``ModelTransformation``, ``ModelUnits``, ``ModelGeoref``. The
    "unit algebra" of the federation — e.g. converting a project-local
    offset to the federation unit through a model's
    ``IfcCoordinateOperation``.

See :doc:`federation` for the user-facing narrative.

Viewport and rendering
----------------------

``ViewportCore.{h,cpp}``
    Portable renderer. Owns the WGPU pipelines (opaque, transparent,
    outline, overlay), the frame uniforms, and the depth/colour targets.
    Called once per frame with a ready swapchain view.

``ViewportHost.h``
    Abstract base both platform shells implement: ``present()``,
    ``requestFrame()``, the input event struct. Keeps the core free of
    windowing concerns.

``ViewportWindow.{h,cpp}`` (desktop)
    ``QWindow``-derived host. Receives mouse / wheel / key events, creates
    the WGPU surface for the native handle, and drives the frame via a
    QTimer tied to vsync.

``WebViewportHost.{h,cpp}`` (web)
    Same role as ``ViewportWindow`` but for a ``<canvas>`` and the
    requestAnimationFrame loop. Owns the Dawn-web surface and the
    JS→wasm input bridge.

``CameraMath.h``
    Orbit camera algebra. Target / distance / yaw / pitch → view matrix,
    plus the inverse used by picking rays.

Overlays and HUD
----------------

``OverlayRenderer.{h,cpp}`` — the second render pass: axes gizmo,
section-plane outline, selection halo, world grid. Driven by
``OverlayFrame.h`` state produced by ``ViewportCore``.

``AxisIndicatorRenderer.{h,cpp}`` — the bottom-left RGB axis gizmo.

``SectionGizmoRenderer.{h,cpp}`` — the draggable section-plane handles.

Measurement
-----------

``AreaMeasurement.{h,cpp}`` and ``LengthMeasurement.{h,cpp}`` — picking
tools built on top of ``ViewportWindow``. Desktop-only today;
web-exposed later as a scripting hook.

Application plumbing (desktop only)
-----------------------------------

``AppSettings.{h,cpp}`` — ``QObject`` holding user preferences.

``Log.h`` / ``LogQt.h`` — threadsafe logging. ``LogQt.h`` adds a Qt sink;
``Log.h`` is the portable interface that the core uses.

``Stopwatch.h`` — tiny ``std::chrono::steady_clock`` wrapper the frame
loop and the test suite share.

Web shell
---------

``src/ifcviewer-web/main_web.cpp``
    Emscripten entry. Instantiates ``ViewportCore`` on a Dawn surface,
    wires the input bridge, publishes ``_app_ptr`` for the JS RAF loop,
    and exports the ``_ifcv_*`` C ABI functions documented in
    :doc:`api-web`.

``src/ifcviewer-web/web/ifcviewer.js``
    The JavaScript integration layer: marshals arrays through the wasm
    heap, pack colours, wraps the C ABI into the ``IfcViewer`` namespace,
    and implements the OPFS model cache (see :doc:`caching`).

Where to look first
-------------------

By scenario:

* "Why is my chunk never resident?" → ``ChunkPlanner`` → ``GpuBudget``.
* "Why does my object pick the wrong one?" → ``ViewportCore`` picking
  pass + ``SelectionState``.
* "Why do two models not line up?" → ``Federation`` + ``FederationMath``,
  plus ``getModelGeoref`` to inspect what each one actually carries.
* "Why is the browser build 70 MB of wasm?" → ``CMakeLists.txt`` in
  ``ifcviewer-web`` + Emscripten link options.
