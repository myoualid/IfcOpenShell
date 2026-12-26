Chapter 10 — Testing
====================

The viewer ships two test suites: GoogleTest unit tests for the C++ core
and Playwright specs for the browser integration.

C++ unit tests
--------------

Location: ``src/ifcviewer/tests``. The CMake build enables them when the
desktop target is built with testing on:

.. code-block:: shell

   cmake -S src/ifcviewer -B build-desktop -DBUILD_TESTING=ON
   cmake --build build-desktop -j
   ctest --test-dir build-desktop --output-on-failure

Important specs:

* ``test_chunk_planner.cpp`` — the working-set selection algorithm.
* ``test_gpu_budget.cpp`` — eviction never drops a chunk the camera
  needs; priority inversion fixes.
* ``test_streaming_loader.cpp`` — range-read coverage, retry, cancel.
* ``test_sidecar_layout.cpp`` + ``test_sidecar_compress.cpp`` — roundtrip
  through the binary format.
* ``test_federation.cpp`` — false-origin + model-transform math.
* ``test_selection.cpp`` / ``test_visibility.cpp`` — the stateful sets.
* ``test_instance_compose.cpp`` + ``test_instanced_geometry.cpp`` — the
  per-frame instance buffer writer.
* ``test_lod_builder.cpp`` — LOD simplification ratios.
* ``test_sidecar_cache.cpp`` — in-memory cache lookup.
* ``test_viewport_camera.cpp`` — orbit camera algebra, ortho toggle.
* ``test_buffer_pool.cpp`` — sub-allocator fragmentation and release.

Browser integration tests (Playwright)
--------------------------------------

Location: ``src/ifcviewer-web/tests``. Run against a built web directory:

.. code-block:: shell

   cd src/ifcviewer-web/tests
   npm install
   npx playwright install            # first time: downloads browser bundles
   # Point the harness at your built web directory:
   WEB_DIR=../../../build-web npm test

Specs:

.. list-table::
   :header-rows: 1

   * - Spec
     - What it covers
   * - ``smoke.spec.mjs``
     - Boots the viewer, waits for ``ready``, renders a frame.
   * - ``scripting.spec.mjs``
     - Every ``IfcViewer`` method on the scripting page: camera, selection,
       visibility, colour, objects.
   * - ``federation.spec.mjs``
     - False origin, per-model transforms, model georef roundtrip.
   * - ``opfs-cache.spec.mjs``
     - OPFS cache write / read / clear; ETag validation; offline load.
   * - ``memory.spec.mjs``
     - Repeated add/clearScene cycles do not leak heap.
   * - ``model-order.spec.mjs``
     - Partial load failure does not shift ``sourceId``.
   * - ``outline.spec.mjs``
     - Selection outline toggle, blue-on-blue regression.
   * - ``xray-marquee.spec.mjs``
     - Xray on + box-select interaction.
   * - ``bindgroup-heap.spec.mjs``
     - WebGPU bind-group pool exhaustion.
   * - ``background.spec.mjs``
     - Alpha-0 compositing with a sibling DOM node.
   * - ``axis.spec.mjs``
     - Axis gizmo rendering position across sizes.

The specs use ``serve.mjs`` as a static server that supports HTTP Range
(required by the viewer) and simulates slow / dropped connections where
the test needs it.

Running one spec
----------------

.. code-block:: shell

   npx playwright test scripting.spec.mjs --project=chromium
   npx playwright test opfs-cache.spec.mjs --headed    # watch it in a browser

Browser requirement: Chromium is the primary target because WebGPU is
most mature there. Firefox and WebKit configurations exist in
``playwright.config.mjs`` for the subset of tests that pass on each.
