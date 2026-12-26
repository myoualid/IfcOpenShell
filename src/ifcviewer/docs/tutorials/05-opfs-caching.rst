Tutorial 5 — OPFS Caching
=========================

Goal
----

Make a remote sidecar reload instantly on repeat visits and keep working
when the server is down.

Prerequisites
-------------

Tutorial :doc:`01-first-model` done, and a server that returns an
``ETag`` or ``Last-Modified`` on the sidecar (``python3 -m http.server``
does).

Step 1 — Opt in
---------------

.. code-block:: javascript

   await viewer.addUrl('/model.ifcview', { cache: true });

That's all it takes. The viewer now writes a copy of each byte range it
reads into OPFS, keyed by the URL and validated by the server's ETag.

Step 2 — Watch the cache fill
-----------------------------

Reload and inspect:

.. code-block:: javascript

   const info = await viewer.cacheInfo();
   for (const e of info.entries) {
     const pct = Math.round(100 * e.cachedBytes / e.size);
     console.log(`${e.url}  ${pct}%  ${e.complete ? 'complete' : 'partial'}`);
   }
   console.log('browser storage estimate:', info.estimate);

Panning around the model fills more of the entry; chunks the camera
never looks at never get cached.

Step 3 — Trigger an offline reload
----------------------------------

* Visit the page, pan the model until the cache entry is **complete**
  (``cacheInfo`` says so).
* Stop your server.
* Reload the page with ``{ cache: true }``.

The viewer loads the sidecar with **zero** network traffic. If the
entry is only partial, the viewer falls back to the network for the
missing ranges and errors out if those requests fail.

Step 4 — Clear the cache
------------------------

.. code-block:: javascript

   await viewer.clearCache('/model.ifcview');     // one URL
   await viewer.clearCache();                     // everything

Entries already in use stay open; the next load will stream from the
network again.

Step 5 — Multi-tab behaviour
----------------------------

Open the page in two tabs at once. The viewer uses an
``FileSystemSyncAccessHandle`` with an exclusive lock, so:

* The first tab writes to the OPFS entry.
* The second tab notices the lock and falls back to plain network reads.

Neither tab corrupts the entry; the slower tab just does not benefit
from the cache for that session.

When caching does nothing
-------------------------

The viewer silently falls back to plain network streaming when:

* The browser does not support OPFS sync access handles (older Safari,
  Firefox, …).
* The server does not return any validator (no ``ETag``, no
  ``Last-Modified``).
* Another tab holds the exclusive lock on this entry.

In all three cases ``addUrl`` behaves identically to the non-cached
variant.

Common pitfalls
---------------

* **Private / incognito windows** often disable OPFS. The cache will
  simply not persist across sessions.
* **CORS** — the viewer uses standard ``fetch`` with Range. The server
  must allow ranged reads cross-origin if the sidecar isn't same-origin.
* **ETag changes between visits** — the viewer evicts the old entry and
  starts fresh.

Next
----

Build it into a real page: :doc:`06-embed-dashboard`.
