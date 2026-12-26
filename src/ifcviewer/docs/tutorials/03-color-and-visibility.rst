Tutorial 3 — Colouring & Visibility
===================================

Goal
----

Override object colours (opaque and translucent), hide a subset, and
isolate the selection.

Prerequisites
-------------

Tutorials :doc:`01-first-model` and :doc:`02-selection-events` done.

Step 1 — Paint all walls orange
-------------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         const objects = await viewer.getObjects();
         const walls = objects.filter(o => o.type === 'IfcWall');
         viewer.setColor(walls, '#ff8800');

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         auto* vp = window.viewportCore();
         for (const auto& e : fed.elements())
             if (e.type == "IfcWall")
                 vp->setObjectColor(e.objectId, Rgba8{0xff, 0x88, 0x00, 0xff});

Step 2 — Make slabs translucent
-------------------------------

An alpha below 255 moves the object to the transparent pass on the
next frame.

.. code-block:: javascript

   const slabs = objects.filter(o => o.type === 'IfcSlab');
   viewer.setColor(slabs, '#88888880');     // 50% alpha

Step 3 — Restore the model's own colour
---------------------------------------

Pass ``null`` as the colour, or call ``clearColors`` for everything.

.. code-block:: javascript

   viewer.setColor(walls, null);           // undo the orange
   viewer.clearColors();                   // undo everything

Step 4 — Hide objects
---------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         const doors = objects.filter(o => o.type === 'IfcDoor');
         viewer.hide(doors);                 // same as setVisible(doors, false)
         // ...
         viewer.show(doors);
         viewer.showAll();

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         auto& vis = window.viewportCore()->visibility();
         std::vector<quint32> doors;
         for (const auto& e : fed.elements())
             if (e.type == "IfcDoor") doors.push_back(e.objectId);
         vis.hide(doors);

Step 5 — Isolate the current selection
--------------------------------------

Hide everything *not* selected. Matches the ``Alt+H`` hotkey.

.. code-block:: javascript

   viewer.isolateSelected();
   // ...
   viewer.showAll();

Step 6 — Toggle x-ray
---------------------

X-ray makes unselected geometry translucent so the picked object pops.

.. code-block:: javascript

   viewer.toggleXray();
   console.log(viewer.xrayActive());

Step 7 — Turn off the selection outline
---------------------------------------

Useful if your model is already blue (the selection tint).

.. code-block:: javascript

   viewer.setSelectionOutline(false);

Colour reference
----------------

``setColor`` and ``setBackground`` accept:

* ``'#rgb'`` / ``'#rrggbb'`` / ``'#rrggbbaa'``
* ``{ r, g, b, a? }`` with 0–255 channels
* ``null`` *(``setColor`` only)* to restore the model's own colour

For ``setBackground``, alpha ``0`` is a sentinel: it clears the canvas
to nothing so DOM content behind the canvas shows through. There is no
depth interaction — stacked content reads as a strict backdrop.

Next
----

Place two models side by side: :doc:`04-federation-two-models`.
