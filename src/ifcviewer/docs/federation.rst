Chapter 6 — Federation
======================

Multiple models in one scene. The viewer treats a *federation* as a flat
list of loaded sidecars; three parameters make them line up:

1. **Federation unit** — the value space the host speaks in.
2. **False origin** — the point in surveyor coordinates the scene treats
   as ``(0, 0, 0)``.
3. **Per-model transform** — a rotation about a pivot, then a translation
   that moves ``a`` onto ``b``.

How models resolve to global coordinates
----------------------------------------

By default, each model is placed by its own ``IfcCoordinateOperation``,
baked into the sidecar at build time. Models with different map
conversions line up without any host intervention.

The **first model also sets a false origin automatically**, keeping the
scene near the origin — necessary because per-instance transforms are
``float32`` and raw surveyor coordinates quantise to ~0.5 m. You can
override: ``setFalseOrigin(...)`` suppresses the guess and uses yours.

Why a false origin at all
-------------------------

Pick coordinates like ``(4,194,000, 5,678,000, 100)`` and store them in a
``float32``. The nearest representable neighbour is ~0.5 m away. Vertices
would snap to a half-metre grid and triangles would collapse. Keeping
instance world matrices referenced to a nearby origin (and the matrix
itself in doubles until it reaches the GPU) is the cheap fix.

Federation unit
---------------

The federation unit sets the value space of ``b``, ``pivot``, and
``false origin``. Give an IfcSIUnit:

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         viewer.setFederationUnit({ name: 'METRE' });
         viewer.setFederationUnit({ name: 'METRE', prefix: 'MILLI' });
         viewer.setFederationUnit({ name: 'foot' });        // conversion-based

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         fed.setFederationUnit({ "METRE", "" });            // SI
         fed.setFederationUnit({ "METRE", "MILLI" });
         fed.setFederationUnit({ "foot", "" });             // conversion

Setting a false origin
----------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         viewer.setFederationUnit({ name: 'METRE' });
         viewer.setFalseOrigin({
           xyz:   [4_194_000, 5_678_000, 100],   // the point in your unit
           rzDeg: 2.3,                            // optional grid-north
         });

         const o = viewer.getFalseOrigin();        // { xyz, rzDeg, explicit }

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         fed.setFederationUnit({ "METRE", "" });
         fed.setFalseOrigin({ /*xyz=*/{4194000.0, 5678000.0, 100.0},
                              /*rzDeg=*/2.3 });

         auto o = fed.falseOrigin();      // FederatedFalseOrigin{ xyz, rzDeg, explicit }

Per-model transform
-------------------

Place a model by rotating about ``pivot``, then translating so point
``a`` lands on point ``b``.

``aFrame`` picks the frame ``a`` is expressed in:

* ``'global'`` *(default)* — post-CoordinateOperation, in the model's map
  unit (real-world coordinates).
* ``'local'`` — pre-CoordinateOperation, in the model's own project unit.

``b``, ``pivot``, and the origin are in the **federation unit**.
Rotation is degrees, intrinsic XYZ.

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         const sid = await viewer.addUrl('/arch.ifcview');
         viewer.setModelTransform(sid, {
           a: [0, 0, 0],              // local origin of arch
           b: [10, 20, 0],            // placed 10 m east, 20 m north
           rotationDeg: [0, 0, 45],   // 45° yaw
           pivot: [0, 0, 0],
           aFrame: 'local',
         });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         int sid = fed.addSidecarFromPath("arch.ifcview");
         ModelTransformation xf;
         xf.a           = {0, 0, 0};
         xf.b           = {10, 20, 0};
         xf.rotationDeg = {0, 0, 45};
         xf.pivot       = {0, 0, 0};
         xf.aFrame      = ModelTransformation::AFrame::Local;
         fed.setModelTransform(sid, xf);

Transforms are **safe to call before the model has finished streaming** —
they are applied when the load completes, so the model never visibly
jumps.

Reading a model's georef
------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         viewer.onModelLoaded(({ sourceId }) => {
           const g = viewer.getModelGeoref(sourceId);
           console.log(g.hasCoordinateOperation, g.matrix, g.mapUnitToMeters);
         });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         QObject::connect(&fed, &Federation::modelLoaded,
             [&](int sid, quint32 /*sessionModelId*/) {
                 auto g = fed.modelGeoref(sid);
                 qDebug() << g.hasCoordinateOperation << g.mapUnitToMeters;
             });

The matrix is 16 doubles, column-major, in metres.
