Tutorial 2 — Selection and Click Events
========================================

Goal
----

React to a user picking an object: print its ``GlobalId``, highlight
other objects of the same type, and clear the selection.

Prerequisites
-------------

Tutorial :doc:`01-first-model` done.

Step 1 — Register a pick handler
--------------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         viewer.onSelect(sel => {
           if (!sel.guid) {
             console.log('cleared');
             return;
           }
           console.log('picked:', sel.guid, '(model', sel.modelIndex, ')');
         });

      ``onSelect`` fires on **single-object** picks. A box-select does not
      fire it — use ``onSelectionChange`` for the aggregate.

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         QObject::connect(&fed, &Federation::objectPicked,
             [](quint32 /*objectId*/, QString guid,
                int modelIndex, int /*sourceId*/) {
                 qDebug() << "picked:" << guid << "model" << modelIndex;
             });

Step 2 — Load the element table so GlobalIds work
-------------------------------------------------

Several selection paths accept IFC ``GlobalId`` strings. The lookup
table is built lazily, so call ``getObjects()`` once first.

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         const objects = await viewer.getObjects();
         // objects: [{ objectId, guid, name, type, model, sourceId }, ...]
         console.log(`${objects.length} elements`);

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         // The desktop viewer has the table in memory as soon as the
         // sidecar is loaded. Access it through SceneLoader / Federation.
         const auto& elements = fed.elements();
         qDebug() << elements.size() << "elements";

Step 3 — Select every element of the same type
----------------------------------------------

When the user clicks a wall, highlight all walls.

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         let allObjects = null;

         viewer.onSelect(async sel => {
           if (!sel.objectId) return;
           allObjects ??= await viewer.getObjects();
           const picked = allObjects.find(o => o.objectId === sel.objectId);
           if (!picked) return;

           const kin = allObjects.filter(o => o.type === picked.type);
           viewer.setSelection(kin);        // accepts element rows directly
         });

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         QObject::connect(&fed, &Federation::objectPicked,
             [&](quint32 objectId, QString, int, int) {
                 auto* vp = window.viewportCore();
                 const auto& all = fed.elements();
                 auto it = std::find_if(all.begin(), all.end(),
                     [&](auto& e){ return e.objectId == objectId; });
                 if (it == all.end()) return;

                 std::vector<quint32> kin;
                 for (auto& e : all)
                     if (e.type == it->type) kin.push_back(e.objectId);
                 vp->selection().set(kin);
             });

Step 4 — Clear the selection
----------------------------

.. tab-set::

   .. tab-item:: JavaScript (Web)
      :sync: js

      .. code-block:: javascript

         // Any of these:
         viewer.clearSelection();
         viewer.setSelection(null);
         viewer.setSelection([]);

   .. tab-item:: C++ (Desktop)
      :sync: cpp

      .. code-block:: cpp

         window.viewportCore()->selection().clear();

Step 5 — Listen for *any* selection change
------------------------------------------

For aggregate updates (click, box-select, programmatic setters), use
``onSelectionChange``:

.. code-block:: javascript

   viewer.onSelectionChange(ids => {
     document.title = `${ids.length} selected`;
   });

Common pitfalls
---------------

* **GlobalId error** — ``setSelection(['3vB...'])`` throws if
  ``getObjects()`` has never resolved. Call it first.
* **``onSelect`` never fires on box-select** — correct; by design.
  ``onSelectionChange`` does.

Next
----

Change what the viewer shows: :doc:`03-color-and-visibility`.
