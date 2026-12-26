Tutorial 4 — Federate Two Models
================================

Goal
----

Load an architectural model and a structural model, set a shared
federation unit, and nudge the second model 10 m east.

Background
----------

When two models share an ``IfcCoordinateOperation``, they already line
up — the viewer applies each model's op on load. Only reach for a
per-model transform when the models were authored in different frames.

See :doc:`../federation` for the full narrative.

Step 1 — Pick a federation unit
-------------------------------

The federation unit is the value space for ``b``, ``pivot``, and the
false origin. Set it **before** loading anything that uses one.

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         viewer.setFederationUnit({ name: 'METRE' });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         fed.setFederationUnit({ "METRE", "" });

Step 2 — Load the first model and listen for completion
-------------------------------------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         viewer.onModelLoaded(({ sourceId }) => {
           console.log('loaded source', sourceId);
         });
         const archSid = await viewer.addUrl('/arch.ifcview', { name: 'Arch' });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         QObject::connect(&fed, &Federation::modelLoaded,
             [](int sid, quint32){ qDebug() << "loaded" << sid; });
         int archSid = fed.addSidecarFromPath("arch.ifcview");

The first model's load also fixes the automatic false origin. If you
want to set your own, do it **before** this call.

Step 3 — Load the second model and offset it
--------------------------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         const structSid = await viewer.addUrl('/struct.ifcview',
                                               { name: 'Struct' });
         viewer.setModelTransform(structSid, {
           a: [0, 0, 0],              // the struct origin...
           b: [10, 0, 0],             // ...moves to +10 m east in the federation
           rotationDeg: [0, 0, 0],
           aFrame: 'local',
         });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         int structSid = fed.addSidecarFromPath("struct.ifcview");
         ModelTransformation xf;
         xf.a = {0, 0, 0}; xf.b = {10, 0, 0};
         xf.aFrame = ModelTransformation::AFrame::Local;
         fed.setModelTransform(structSid, xf);

The transform is **safe to apply before the model has streamed** — the
federation layer stages it and applies it on load, so the model never
visibly jumps.

Step 4 — Verify the alignment
-----------------------------

Read back each model's georef:

.. code-block:: javascript

   const g = viewer.getModelGeoref(structSid);
   // { hasCoordinateOperation, matrix:[16], projectLengthToMeters, mapUnitToMeters }

Rotate the struct 15° about its own origin
------------------------------------------

.. code-block:: javascript

   viewer.setModelTransform(structSid, {
     a: [0, 0, 0], b: [10, 0, 0],
     rotationDeg: [0, 0, 15],
     pivot: [0, 0, 0],
     aFrame: 'local',
   });

Clear the transform (back to the model's native placement):

.. code-block:: javascript

   viewer.clearModelTransform(structSid);

Overriding the automatic false origin
-------------------------------------

If both models carry surveyor coordinates and you want the scene to
sit near a specific point, set the origin **before** adding anything:

.. code-block:: javascript

   viewer.setFederationUnit({ name: 'METRE' });
   viewer.setFalseOrigin({
     xyz:   [4_194_000, 5_678_000, 100],
     rzDeg: 2.3,
   });
   await viewer.addUrl('/arch.ifcview');
   await viewer.addUrl('/struct.ifcview');

Troubleshooting
---------------

* **Models stacked on top of each other** — they share a coordinate op
  and already line up. Give them different transforms deliberately.
* **One model is kilometres away** — mismatched units; set the correct
  federation unit, or convert the model's own CoordinateOperation at
  build time.
* **Jitter / twinkle in distant geometry** — vertex precision loss.
  Call ``setFalseOrigin`` nearer the content.

Next
----

Make reloads instant and offline-capable:
:doc:`05-opfs-caching`.
