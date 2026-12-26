Chapter 7 — Caching
===================

The viewer caches sidecar bytes in two places:

* **Desktop** — the OS page cache does the heavy lifting; the viewer
  keeps a per-model LRU of decompressed chunks (``SidecarCache``) sized
  by the GPU budget.
* **Web** — ``addUrl(url, { cache: true })`` writes an **OPFS copy of the
  sidecar**, filled from the viewer's own ranged reads.

This chapter describes the browser cache, which is the one you can turn
on and off from the API.

Why a dedicated cache
---------------------

Browsers do not populate their HTTP cache from ranged fetches: measured 0
of 78 range requests served from cache even with a strong ETag. So:

* Without the cache, every tab re-downloads every chunk.
* With the cache, chunks the camera *actually looked at* land in OPFS
  and the next visit replays them locally.

Correctness
-----------

* Entries are keyed by a hash of the URL.
* Validated by ``ETag`` (falling back to ``Last-Modified`` + size).
* A byte-span ledger records which ranges are really on disk, so a
  partial copy is never mistaken for a whole one — a read is served
  locally only when its span is fully covered.
* On the next visit a complete, validated copy loads with zero geometry
  traffic.
* If the server is unreachable, the newest complete copy is used as-is
  (offline mode).

Concurrency and performance
---------------------------

Writes go through a dedicated worker holding a
``FileSystemSyncAccessHandle``:

* Positional writes with no copy-on-open.
  (``createWritable({ keepExistingData })`` copies the whole existing
  file into a swap file per open — quadratic as the cache fills.)
* The handle's exclusive lock makes a second tab fall back to plain
  network instead of corrupting the entry.
* Browsers without sync access handles never cache — behaviour is exactly
  as without the flag.

Enabling the cache
------------------

.. code-block:: javascript

   const sid = await viewer.addUrl('/model.ifcview', { cache: true });

Falls back to plain URL streaming anywhere the cache cannot help (no
OPFS, no validators from the server, another tab already filling this
entry).

Inspecting the cache
--------------------

.. code-block:: javascript

   const info = await viewer.cacheInfo();
   // info.entries: [{ url, size, cachedBytes, complete }, ...]
   // info.estimate: StorageEstimate | null  (navigator.storage.estimate())

   for (const e of info.entries) {
     console.log(`${e.url}  ${e.cachedBytes}/${e.size} ${e.complete ? '✓' : '…'}`);
   }

Entries whose ledger has not caught up with the last few reads
*under-report* slightly; nothing ever over-reports.

Clearing the cache
------------------

.. code-block:: javascript

   await viewer.clearCache();                     // everything
   await viewer.clearCache('/model.ifcview');     // one URL

Sources already handed to the viewer keep working (open handles stay
readable); the *next* visit will stream from the network again.

Server requirements
-------------------

The server must support any of:

* ``HEAD`` returning ``Content-Length`` (preferred), **or**
* ``Range: bytes=0-0`` returning ``Content-Range: bytes 0-0/<total>``.

And one of:

* ``ETag`` on the sidecar, **or**
* ``Last-Modified``.

Without validators the cache cannot verify a stale entry and will skip
caching for that URL.
