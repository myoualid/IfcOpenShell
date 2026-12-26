Chapter 8 — The ``.ifcview`` Sidecar
====================================

A ``.ifcview`` is a chunk-addressed, zstd-compressed geometry container
produced from an IFC model. The viewer never reads the raw STEP file.
This chapter is a high-level description; the authoritative source is
``SidecarLayout.{h,cpp}`` and ``SidecarCache.h``.

Design goals
------------

* **Ranged-read friendly.** Each chunk is independently addressable so a
  range read decompresses in isolation and the browser's HTTP Range
  support is enough to stream the file.
* **CPU-free rendering.** Geometry lands on the GPU as instanced meshes
  with quantised vertices; the sidecar carries the quantisation
  parameters inline.
* **Deterministic layout.** The same input produces byte-identical
  output; downstream caches / CDNs can rely on content hashes.
* **Compact element table.** Picking and property panels want fast
  access to ``{objectId → GlobalId, name, type, bounds}``; this table
  lives in a single section and compresses well.

Top-level layout
----------------

A sidecar is a sequence of sections, each described by a section-table
entry at the head of the file::

    ┌───────────────────────────────┐
    │ Magic + version               │  "IFCV" + version u32
    ├───────────────────────────────┤
    │ Section table                 │  N × (section_id, offset, size)
    ├───────────────────────────────┤
    │ Header                        │  georef, units, counts
    ├───────────────────────────────┤
    │ Element table                 │  compressed; one record per element
    ├───────────────────────────────┤
    │ Mesh index                    │  compressed; one record per mesh
    ├───────────────────────────────┤
    │ Instance index                │  compressed; one record per instance
    ├───────────────────────────────┤
    │ Chunk index                   │  (chunk_id → file_offset, csize, usize)
    ├───────────────────────────────┤
    │ Chunk 0..N (zstd-compressed)  │  geometry payload
    └───────────────────────────────┘

Element table record
--------------------

.. code-block:: cpp

   // SidecarCache.h
   struct ElementTableRecord {
       quint32 objectId;        // renderer id, per-session
       QString guid;            // IFC GlobalId — stable, 22-char base64
       QString name;            // IfcRoot.Name
       QString type;            // 'IfcWall', 'IfcSlab', …
       Aabb    bounds;          // local AABB in project units
   };

The element table is what powers ``getObjects()`` / GUID resolution.
Loaded lazily per model so first paint never waits on it.

Chunks and meshes
-----------------

A chunk is the unit of streaming. It carries one or more meshes:

* **Mesh header** — vertex count, index count, quantisation
  scale/offset.
* **Vertex data** — quantised positions (``i16`` typically) +
  dequantised normal and uv.
* **Index data** — ``u16`` or ``u32`` depending on vertex count.

The planner (``ChunkPlanner``) picks which chunks to request based on
screen-space pixel footprint and view-frustum coverage; the GPU budget
(``GpuBudget``) decides which to evict.

Georef section
--------------

A fixed-size record carrying the model's coordinate operation:

.. code-block:: cpp

   struct ModelGeoref {
       bool    hasCoordinateOperation;
       double  matrix[16];        // column-major, metres
       double  projectLengthToMeters;
       double  mapUnitToMeters;
   };

Returned to the host through ``viewer.getModelGeoref(sourceId)``
(web) / ``fed.modelGeoref(sourceId)`` (C++). Used by the federation layer
to resolve the model into the global frame.

Compression
-----------

Every variable-sized section and every chunk is compressed with zstd.
The sidecar does not use solid-mode compression — each chunk is a
self-contained frame so a range read decompresses locally.

See ``SidecarCompress.{h,cpp}`` for the wrappers.

Building a sidecar
------------------

.. tab-set::

   .. tab-item:: C++ (SidecarBuilder)
      :sync: cpp

      .. code-block:: cpp

         SidecarBuilder b;
         b.setSource(ifcopenshell::open("project.ifc"));
         b.setOutputPath("project.ifcview");
         QObject::connect(&b, &SidecarBuilder::progress,
                          [](int pct){ qDebug() << pct << "%"; });
         QObject::connect(&b, &SidecarBuilder::finished,
                          [](bool ok){ qDebug() << (ok ? "done" : "failed"); });
         b.build();

   .. tab-item:: Python (through ifcopenshell / Bonsai)
      :sync: py

      .. code-block:: python

         import ifcopenshell
         from bonsai.bim.module.ifcviewer import build_sidecar

         ifc = ifcopenshell.open("project.ifc")
         build_sidecar(ifc, out_path="project.ifcview")

Debugging tip
-------------

To understand what the viewer actually reads at run time, open the
browser's Network tab, enable "Range" and watch the sequence of 206
responses. The byte range of each request matches a chunk entry in the
chunk index.
