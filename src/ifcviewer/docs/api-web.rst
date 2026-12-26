Chapter 4 — Web / JavaScript API
================================

The ``IfcViewer`` namespace exposed by ``web/ifcviewer.js``. The
implementation is ~1100 lines; this chapter is the exhaustive public
surface. Types are TypeScript-flavoured pseudocode.

Top-level factory
-----------------

.. code-block:: typescript

   namespace IfcViewer {
     function create(opts: CreateOpts): Promise<Viewer>;
     function sizeUrl(url: string): Promise<number>;      // HEAD / Range probe
     function packColor(c: Color | null): number;         // RGBA → u32
   }

``CreateOpts``:

.. list-table::
   :header-rows: 1
   :widths: 22 78

   * - Field
     - Meaning
   * - ``canvas``
     - The ``<canvas id="viewer-canvas">``. **Required.**
   * - ``navPreset``
     - ``'blender' | 'rhino' | 'revit' | 'web'``. Default ``'web'``.
   * - ``onReady(v)``
     - Fires when ``v.ready`` resolves.
   * - ``onFrame(v)``
     - Fires every rendered frame.
   * - ``print`` / ``printErr``
     - Emscripten stdout / stderr. Defaults log to the console.
   * - ``moduleFactory``
     - Override ``globalThis.createIfcViewer`` — useful in tests.
   * - ``exposeAsModuleGlobal``
     - Set ``globalThis.Module`` to the raw Emscripten module.

Lifecycle
---------

* ``viewer.ready: Promise<Viewer>`` — resolves once the GPU app is live.
* ``viewer.isLive(): boolean`` — synchronous check for the same.
* ``viewer.module`` — the raw Emscripten module (escape hatch).

Events
------

.. code-block:: typescript

   onSelect(cb): unsubscribe       // single-object pick (click)
   onSelectionChange(cb): unsub    // any selection change, incl. box-select
   onModelLoaded(cb): unsub        // one model fully in the scene

``onSelect`` payload: ``{ objectId, guid, modelIndex, sourceId }`` (nulls
on clear). ``onSelectionChange`` has no payload — pull from
``getSelection()``.

Camera
------

.. code-block:: typescript

   getCamera(): { target, distance, yaw, pitch, eye, ortho };
   setCamera(c?: Partial<{ target, distance, yaw, pitch, ortho }>): void;

* ``eye`` is derived — read-only.
* Only the keys you pass change (``setCamera({ yaw: 90 })`` is a pure turn).

Navigation
----------

.. code-block:: typescript

   setNavPreset(name): void          // 'blender' | 'rhino' | 'revit' | 'web'
   setStandardView(id): void          // 0..5 = Front/Back/Left/Right/Top/Bottom
   viewAll(): void
   frameSelection(): void

Nav presets:

* ``blender`` — MMB orbit · Shift+MMB pan · LMB select
* ``rhino``   — RMB orbit · Shift+RMB pan · LMB select
* ``revit``   — Shift+MMB orbit · MMB pan · LMB select
* ``web``     — LMB orbit · MMB pan · RMB select *(default)*

Background
----------

.. code-block:: typescript

   setBackground(color: Color): void;

Alpha ``0`` is meaningful: it clears the canvas to nothing, letting
whatever is behind in the DOM show through.

Selection
---------

.. code-block:: typescript

   getSelection(): number[]                 // ascending objectIds
   getActiveObject(): number                // last pick, 0 if none
   getSelectedObjects(): Array<{...}>       // with IFC fields when known
   setSelection(x: IdLike): void            // replace, null clears
   addToSelection(x: IdLike): void
   removeFromSelection(x: IdLike): void
   clearSelection(): void

   type IdLike =
     | number                               // objectId
     | string                               // IFC GlobalId
     | { objectId?: number; guid?: string } // element row
     | Array<...> | null;

Objects
-------

.. code-block:: typescript

   getObjects(): Promise<Array<{
     objectId: number;
     guid:     string;
     name:     string;
     type:     string;      // 'IfcWall' etc.
     model:    number;      // index in load order
     sourceId: number;
   }>>;

Asynchronous — tables stream per model. Caches internally; subsequent
calls return instantly.

Visibility
----------

.. code-block:: typescript

   hide(x), show(x), setVisible(x, visible)
   showAll(), hideAll(), hideSelected(), isolateSelected()
   getHidden(): number[]
   setSelectionOutline(on: boolean)
   selectionOutlineEnabled(): boolean

Colour overrides
----------------

.. code-block:: typescript

   setColor(x: IdLike, color: Color): void   // null restores
   clearColors(): void

   type Color = `#rgb` | `#rrggbb` | `#rrggbbaa`
              | { r:0-255, g:0-255, b:0-255, a?:0-255 }
              | null;

Alpha < 255 moves the object to the transparent pass next frame.

Scene & models
--------------

.. code-block:: typescript

   clearScene(): void
   toggleXray(): void; xrayActive(): boolean

   modelCount(): number
   modelProgress(i): { resident, total }    // chunk counts
   bytes(): { total, needed, loaded }

   // Residency (by sourceId):
   unloadModel(sid), loadModel(sid): boolean
   modelUnloaded(sid): boolean
   modelVramBytes(sid): number

   addFile(file, { replace?, name? }):  Promise<sourceId>
   addUrl(url,   { replace?, name?, cache? }): Promise<sourceId>
   registerFileSource(file), registerUrlSource(url)

Frame statistics
----------------

.. code-block:: typescript

   stats(): null | {
     fps, frameTimeMs,
     objects:   { visible, total },
     triangles: { visible, total },
     drawCalls,
     vram:       { usedBytes, capacityBytes, budgetBytes },
     workingSet: { chunks, chunksMissing, missingBytes },
   };

``workingSet.chunksMissing > 0`` persistently → the scene does not fit;
unload a model.

Federation
----------

.. code-block:: typescript

   setFederationUnit({ name, prefix? })
   setFalseOrigin({ xyz?, rzDeg? })
   getFalseOrigin(): { xyz, rzDeg, explicit }

   setModelTransform(sourceId, {
     a?, b?, rotationDeg?, pivot?, aFrame?: 'global' | 'local'
   })
   clearModelTransform(sourceId)
   setModelName(sourceId, name)
   getModelGeoref(sourceId): null | {
     hasCoordinateOperation,
     matrix: number[16],            // column-major, metres
     projectLengthToMeters,
     mapUnitToMeters,
   }

See :doc:`federation` for the semantics.

Caching
-------

.. code-block:: typescript

   cacheInfo(): Promise<{ entries: [...], estimate: StorageEstimate | null }>
   clearCache(url?: string): Promise<number>

See :doc:`caching` for the OPFS model cache in detail.
