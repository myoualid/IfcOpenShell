Chapter 5 — C++ Core API
========================

This chapter indexes the public C++ API of the desktop viewer and
``IfcViewerCore``. For the full signatures read the headers listed with
each class — they are heavily commented.

Federation (``Federation.h``)
-----------------------------

The top-level handle for a multi-model scene.

.. code-block:: cpp

   class Federation : public QObject {
   public:
       // Add a model. Returns a sourceId stable for the session.
       int addSidecarFromPath(const QString& path);
       int addSidecarFromUrl (const QUrl&   url);
       int addSidecarFromBlob(QIODevice* source, qint64 size, const QString& name);

       // Drop everything.
       void clearScene();

       // Federation parameters (see FederationMath.h for the value types).
       void setFederationUnit(const ModelUnits& u);
       void setFalseOrigin(const FederatedFalseOrigin& o);
       FederatedFalseOrigin falseOrigin() const;

       // Per-model placement.
       void setModelTransform(int sourceId, const ModelTransformation& xf);
       void clearModelTransform(int sourceId);
       ModelGeoref modelGeoref(int sourceId) const;

       // Residency controls (GPU memory).
       void unloadModel(int sourceId);
       bool loadModel(int sourceId);
       bool modelUnloaded(int sourceId) const;
       quint64 modelVramBytes(int sourceId) const;

   signals:
       void modelLoaded(int sourceId, quint32 sessionModelId);
       void selectionChanged();
       void objectPicked(quint32 objectId, QString guid, int modelIndex, int sourceId);
   };

See ``FederationMath.h`` for ``ModelTransformation``,
``FederatedFalseOrigin``, ``ModelUnits``, and ``ModelGeoref``.

ViewportCore (``ViewportCore.h``)
---------------------------------

The portable renderer; both the Qt window and the web host embed one.

.. code-block:: cpp

   class ViewportCore {
   public:
       ViewportCore(ViewportHost& host);
       ~ViewportCore();

       // One frame — called from the host's RAF / vsync tick.
       void renderFrame(WGPUTextureView swapchainView);

       // Camera.
       void setCamera(const CameraState& c);     // See CameraMath.h
       CameraState camera() const;
       void setOrtho(bool on);
       bool ortho() const;
       void setStandardView(int id);             // 0..5
       void viewAll();
       void frameSelection();

       // Selection / visibility / colour.
       SelectionState& selection();
       VisibilityState& visibility();
       void setObjectColor(quint32 objectId, Rgba8 color);
       void clearObjectColors();
       void setSelectionOutlineEnabled(bool on);

       // Stats / memory.
       FrameStats lastFrameStats() const;
       GpuMemoryInfo gpuMemory() const;
   };

Streaming (``GeometryStreamer.h``, ``StreamingLoader.h``, ``ChunkPlanner.h``)
-----------------------------------------------------------------------------

.. code-block:: cpp

   namespace ChunkPlanner {
       struct Plan { std::vector<ChunkId> wanted;  // priority-ordered
                     std::vector<ChunkId> evictable; };
       Plan planFrame(const SceneView& view, const Residency& res);
   }

   class GeometryStreamer : public QObject {
   public:
       void requestPlan(const ChunkPlanner::Plan& plan);
       void cancel(ChunkId id);
   signals:
       void chunkReady(ChunkId id, QByteArray decompressed);
   };

GPU memory (``BufferPool.h``, ``GpuBudget.h``)
----------------------------------------------

.. code-block:: cpp

   class BufferPool {
   public:
       BufferAlloc allocate(size_t bytes);          // ≤ pool size
       void        release(BufferAlloc&);
       GpuMemoryInfo info() const;
   };

   class GpuBudget {
   public:
       void setBudgetBytes(quint64 b);              // 0 == unbounded
       EvictionList evictFor(quint64 shortfall, const Residency&);
   };

Selection and visibility
------------------------

Simple value classes behind the API surface:

.. code-block:: cpp

   class SelectionState {
   public:
       void set(const std::vector<quint32>& ids);
       void add(quint32 id);
       void remove(quint32 id);
       void clear();
       bool contains(quint32 id) const;
       const std::vector<quint32>& ids() const;    // ascending
       quint32 active() const;                     // last-picked
   };

   class VisibilityState {
   public:
       void hide(const std::vector<quint32>& ids);
       void show(const std::vector<quint32>& ids);
       void showAll(); void hideAll();
       bool hidden(quint32 id) const;
       const std::vector<quint32>& hiddenIds() const;
   };

Sidecar I/O
-----------

See :doc:`sidecar-format` for the byte layout. The CPU-side types live in
``SidecarCache.h``:

.. code-block:: cpp

   struct SidecarChunk      { quint64 offset, size; ChunkFlags flags; };
   struct ElementTableRecord{ quint32 objectId; QString guid, name, type;
                              Aabb bounds; };
   struct SidecarData       { std::vector<SidecarChunk> chunks;
                              std::vector<ElementTableRecord> elements;
                              ModelGeoref georef; };

``SidecarBuilder`` writes a sidecar from an ``ifcopenshell::file``:

.. code-block:: cpp

   SidecarBuilder b(/*parent=*/nullptr);
   b.setSource(ifcFile);
   b.setOutputPath("model.ifcview");
   b.build();     // signals: progress(int pct), finished(bool ok)

Platform host
-------------

Both platform shells implement ``ViewportHost``:

.. code-block:: cpp

   class ViewportHost {
   public:
       virtual WGPUSurface createSurface(WGPUInstance) = 0;
       virtual QSize pixelSize() const = 0;
       virtual void requestRedraw() = 0;
       virtual void setCursor(CursorShape) = 0;
   };

Desktop: ``ViewportWindow`` (``QWindow`` subclass).
Web: ``WebViewportHost`` (``emscripten`` + Dawn surface).

Testing
-------

GoogleTest unit tests sit in ``src/ifcviewer/tests``:

* ``test_chunk_planner.cpp`` — working-set selection
* ``test_gpu_budget.cpp`` — eviction policy
* ``test_streaming_loader.cpp`` — range-read coverage
* ``test_sidecar_layout.cpp`` / ``test_sidecar_compress.cpp`` — I/O
* ``test_federation.cpp`` — false origin + transforms
* ``test_selection.cpp`` / ``test_visibility.cpp``
* ``test_instance_compose.cpp`` / ``test_instanced_geometry.cpp``
* ``test_lod_builder.cpp``, ``test_sidecar_cache.cpp``, …

See :doc:`testing` for how to run them.
