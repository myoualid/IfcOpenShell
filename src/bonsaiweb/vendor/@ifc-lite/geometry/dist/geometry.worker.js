/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { attachCanonicalMeshMetadata } from './canonical-mesh-metadata.js';
import { ownedWasmBuffer } from './wasm-owned-buffer.js';
import { readSpecularMaterial } from './mesh-specular.js';
import { publishPrepassFingerprint, runPrepassWithFingerprint } from './prepass-source-fingerprint.js';
import { canReuseWorkerSource } from './worker-prepass-source.js';
import { applyStyleFinishes } from './style-finishes.js';
import init, { initSync, IfcAPI } from '../../wasm/pkg/ifc-lite.js';
import { initWasmWithRetry } from './wasm-init-retry.js';
import { largeFilePrepassError } from './huge-file-error.js';
import { isWasmRuntimeTrap } from './wasm-runtime-trap.js';
import { freeWasmInstanceQuietly } from './wasm-instance-free.js';
import { mergeGeometryDiagnostics, buildGeometryWorkerCompleteMessage, } from './diagnostics.js';
import { extractGeometryFingerprints, writeGeometryAabbAt, } from './geometry-fingerprints.js';
import { DEFAULT_BATCH_SIZING, resolveBatchSizing, nextAdaptiveBatchJobs, } from './batch-sizing.js';
import { takeWasmPanicStash } from './wasm-panic-forward.js';
import { isColumnLengthRefusal } from './wasm-column-refusal.js';
let api = null;
/**
 * Captured at the explicit `init` message and used for every subsequent
 * lazy `await init(...)` call in this worker. When undefined, wasm-bindgen
 * falls back to its built-in `new URL('ifc-lite_bg.wasm', import.meta.url)`
 * resolution â€” which works in Vite + webpack 5 today but breaks for
 * consumers shipping the worker from a separate origin / Blob URL.
 * See `GeometryWorkerInitMessage.wasmUrl` for the rationale.
 */
let cachedWasmUrl = undefined;
/**
 * Idempotent wasm + IfcAPI initializer. Centralises the
 * `if (!api) { await init(); api = new IfcAPI(); ... }` boilerplate that
 * every message handler used to repeat. Honours `cachedWasmUrl` so the
 * explicit-URL plumbing only has to set state in one place. Returns the
 * `IfcAPI` so call sites can use the value directly without a non-null
 * assertion on the module-level `api`.
 *
 * `init` is wrapped in {@link initWasmWithRetry} so a transient engine-binary
 * download failure (a cold CDN edge, mid-deploy race, or flaky proxy) is
 * retried once before failing. `__wbg_init` only short-circuits on
 * `wasm !== undefined`, so a retry after a failed load safely re-fetches.
 */
async function ensureInit() {
    if (api)
        return api;
    await initWasmWithRetry(() => init(cachedWasmUrl), { label: 'geometry.worker' });
    api = new IfcAPI();
    mergeLayersApplied = false;
    applyMergeLayersToApi();
    geometryHashApplied = false;
    applyComputeGeometryHashesToApi();
    tessellationQualityApplied = false;
    applyTessellationQualityToApi();
    skipSmallCutsApplied = false;
    applySkipSmallCutsToApi();
    entityIndexApplied = false;
    applyEntityIndexToApi();
    prepassColumnsApplied = false;
    applyPrepassColumnsToApi();
    // Re-install the session source on a recovery re-init (api = null) so the
    // *FromSource batch path isn't silently reading an empty file â€” same replay
    // contract as the entity index. No-op before a session sets cachedSourceBytes.
    sourceBytesApplied = false;
    applySourceBytesToApi();
    return api;
}
/**
 * Cached merge-layers flag for this worker. The host may post
 * `set-merge-layers` BEFORE `init` (the controller pattern) so we
 * remember the latest value and re-apply once the IfcAPI is built.
 * The Rust agent's contract is: state lives on the IfcAPI instance,
 * so we only need to push it once per API construction.
 */
let mergeLayersFlag = false;
let mergeLayersApplied = false;
/**
 * GPU-instancing partition toggle (default on). The host disables it for FEDERATED
 * loads: the instanced render path + entity map are primary-model only (single global
 * scene, primary id space), so a federated model must receive ALL its geometry as flat
 * meshes. With this off, processBatch uses plain processGeometryBatch (no shards), so
 * opaque repeated occurrences stay in the flat stream instead of being dropped.
 */
let instancingEnabled = true;
/**
 * Push the cached `mergeLayersFlag` onto the IfcAPI. Idempotent â€” only
 * fires once per API instance unless `markMergeLayersDirty` is called
 * (used when the host updates the flag mid-session).
 */
function applyMergeLayersToApi() {
    if (!api || mergeLayersApplied)
        return;
    const merging = api;
    if (typeof merging.setMergeLayers === 'function') {
        merging.setMergeLayers(mergeLayersFlag);
    }
    mergeLayersApplied = true;
}
/**
 * Cached geometry-hash tolerance for this worker (issue #924), mirroring
 * the merge-layers replay contract: the host may post the toggle before
 * `init`, so we remember it and re-apply once the IfcAPI exists.
 */
let geometryHashTolerance = null;
let geometryHashApplied = false;
/** Push the cached geometry-hash tolerance onto the IfcAPI (once per API). */
function applyComputeGeometryHashesToApi() {
    if (!api || geometryHashApplied)
        return;
    const hashing = api;
    if (typeof hashing.setComputeGeometryHashes === 'function') {
        hashing.setComputeGeometryHashes(geometryHashTolerance);
    }
    geometryHashApplied = true;
}
/**
 * Cached tessellation-quality level for this worker (issue #976), mirroring
 * the merge-layers replay contract: the host may post the toggle before
 * `init`, so we remember it and re-apply once the IfcAPI exists. `null`
 * keeps the Rust default (Medium â€” historical densities).
 */
let tessellationQuality = null;
let tessellationQualityApplied = false;
/** Push the cached tessellation quality onto the IfcAPI (once per API). */
function applyTessellationQualityToApi() {
    if (!api || tessellationQualityApplied)
        return;
    const quality = api;
    if (typeof quality.setTessellationQuality === 'function') {
        quality.setTessellationQuality(tessellationQuality);
    }
    tessellationQualityApplied = true;
}
/**
 * Cached tier-independent small-cut skip for this worker (issue #1286), mirroring
 * the merge-layers replay contract: the host posts the toggle before `init`, so
 * remember it and re-apply once the IfcAPI exists. `false` (the default) keeps
 * every cut. Always re-sent per run, so a worker reused by a later export resets
 * to `false` and that export keeps full-fidelity geometry.
 */
let skipSmallCuts = false;
let skipSmallCutsApplied = false;
/** Push the cached small-cut skip onto the IfcAPI (once per API). */
function applySkipSmallCutsToApi() {
    if (!api || skipSmallCutsApplied)
        return;
    const cutting = api;
    if (typeof cutting.setSkipSmallCuts === 'function') {
        cutting.setSkipSmallCuts(skipSmallCuts);
    }
    skipSmallCutsApplied = true;
}
/** Retain immutable index columns for recovery re-init so a failed geometry
 * batch does not rescan the source. Cleared at stream-end and replaced per load. */
let cachedEntityIndex = null;
let entityIndexApplied = false;
/** Push the cached entity index onto the IfcAPI (once per API). */
function applyEntityIndexToApi() {
    const ifcApi = api;
    if (!ifcApi || entityIndexApplied || !cachedEntityIndex)
        return;
    ifcApi.setEntityIndex(cachedEntityIndex.ids, cachedEntityIndex.starts, cachedEntityIndex.lengths);
    entityIndexApplied = true;
}
/**
 * Cached pre-pass columns (issue #957 / #563). Same replay contract as
 * {@link cachedEntityIndex}: `setEntityIndex` CLEARS these three per-content
 * caches on the IfcAPI (content-swap semantics), so they must be re-installed
 * AFTER every entity-index apply â€” including the binary-split recovery re-init
 * that rebuilds the IfcAPI. Without replay a recovery would drop the injected
 * columns and the next batch would pay the O(file) rebuild the hoist removed.
 */
let cachedPrepassColumns = null;
let prepassColumnsApplied = false;
/**
 * Push the cached pre-pass columns onto the IfcAPI (once per API). MUST run
 * AFTER {@link applyEntityIndexToApi} â€” `setEntityIndex` clears these caches,
 * so applying columns first would have them wiped by a later index apply.
 */
function applyPrepassColumnsToApi() {
    const ifcApi = api;
    if (!ifcApi || prepassColumnsApplied || !cachedPrepassColumns)
        return;
    const c = cachedPrepassColumns;
    if (typeof ifcApi.setReferencedRepmaps === 'function') {
        ifcApi.setReferencedRepmaps(c.referencedRepmaps);
    }
    if (typeof ifcApi.setInstantiatedTypeIds === 'function') {
        ifcApi.setInstantiatedTypeIds(c.instantiatedTypeIds);
    }
    // #1623 Phase 3: install the don't-bake plan so the partitioned batch can arm
    // batch-local instancing. Empty/absent â‡’ the setter no-ops (nothing repeated).
    if (typeof ifcApi.setMappedInstancePlan === 'function' && c.mappedInstancePlan) {
        ifcApi.setMappedInstancePlan(c.mappedInstancePlan);
    }
    if (typeof ifcApi.setMaterialLayerIndex === 'function') {
        ifcApi.setMaterialLayerIndex(c.mliElementIds, c.mliAxis, c.mliLayerCounts, c.mliDirectionSense, c.mliOffset, c.mliLayerMaterialIds, c.mliLayerThicknesses);
    }
    prepassColumnsApplied = true;
}
/** One owned WASM source per load, reused from shard scanning through meshing
 * (#3989). The JS view is retained for instance recovery; all source-taking
 * callers still support older WASM. A shard scan starts the load; stream-start
 * consumes that preparation instead of discarding it. */
let cachedSourceBytes = null;
let sourceBytesApplied = false;
let sourcePreparedForStream = false;
let installedSourceSessionId;
/** Install once per API; a SAB rejection is retried by the caller with owned JS bytes. */
function applySourceBytesToApi() {
    const ifcApi = api;
    if (!ifcApi || sourceBytesApplied || !cachedSourceBytes)
        return;
    if (typeof ifcApi.setSourceBytes !== 'function')
        return;
    ifcApi.setSourceBytes(cachedSourceBytes);
    sourceBytesApplied = true;
}
/**
 * Build a Uint8Array view over the shared buffer. Modern wasm-bindgen accepts
 * SAB-backed views directly and copies them into linear memory itself, so an
 * extra JS-side `.set()` copy is wasted memory (was N Ã— file_size in the old
 * code path). If the WASM call rejects the SAB view on a given runtime, the
 * caller catches the error and retries with `materialiseSharedBytes`.
 */
function viewSharedBytes(sharedBuffer) {
    return new Uint8Array(sharedBuffer);
}
/** Fallback path: copy SAB into a fresh ArrayBuffer-backed Uint8Array. */
function materialiseSharedBytes(sharedBuffer) {
    const local = new Uint8Array(sharedBuffer.byteLength);
    local.set(new Uint8Array(sharedBuffer));
    return local;
}
/**
 * SAB-view rejection is a property of the runtime, not of one shard: if
 * wasm-bindgen refuses one view it refuses them all, and every retry
 * materialises a *file-sized* copy in this worker. The shard entry points are
 * called once per slice, so the notice is latched â€” once per worker, not once
 * per shard. The streaming-prepass paths warn on their own (they run once per
 * load); shard/finalise retries first reject runtime traps, then warn once.
 */
let sabViewFallbackWarned = false;
function prepareSabViewRetry(context, err) {
    if (isWasmRuntimeTrap(err))
        throw err;
    if (sabViewFallbackWarned)
        return;
    sabViewFallbackWarned = true;
    console.warn(`[Worker] ${context} rejected the SAB view ` +
        `(${err instanceof Error ? err.message : String(err)}); retrying with a ` +
        `materialised copy â€” each retry allocates a full copy of the file ` +
        `(further occurrences suppressed)`);
}
let activeSession = null;
/**
 * Adaptive per-call job budget for `processSliceStreaming`. The sizing formula
 * + rationale live in `./batch-sizing.ts` (pure, unit-tested); these are just
 * the running state. `batchSizing` is re-resolved per load from the optional
 * `stream-start` override (a hardware-tuning hook); `adaptiveBatchJobs` is
 * seeded at MAX and relearned each load.
 */
let batchSizing = DEFAULT_BATCH_SIZING;
let adaptiveBatchJobs = batchSizing.maxJobs;
/** Liveness ping (no slice context) for recovery paths that recurse/re-init. */
function postWorkerHeartbeat() {
    self.postMessage({ type: 'progress', processedJobs: 0, totalJobs: 0 });
}
function startSession(input) {
    return {
        sharedBuffer: input.sharedBuffer,
        localBytes: viewSharedBytes(input.sharedBuffer),
        sabFallbackTaken: false,
        unitScale: input.unitScale,
        rtcX: input.rtcX, rtcY: input.rtcY, rtcZ: input.rtcZ,
        needsShift: input.needsShift,
        voidKeys: input.voidKeys,
        voidCounts: input.voidCounts,
        voidValues: input.voidValues,
        styleIds: input.styleIds,
        styleColors: input.styleColors,
        styleFinishes: undefined,
        planeAngleToRadians: input.planeAngleToRadians,
        materialElementIds: input.materialElementIds,
        materialColorCounts: input.materialColorCounts,
        materialColors: input.materialColors,
        pendingMeshes: [],
        pendingTransfers: [],
        pendingInstancedShards: [],
        pendingInstancedOccurrences: 0,
        pendingInstancedGeometry: new Map(),
        totalMeshesEmitted: 0,
        cumulativeMeshBytes: 0,
        diagnostics: null,
    };
}
function flushPending(session) {
    const instancedShards = session.pendingInstancedShards;
    session.pendingInstancedShards = [];
    const instancedOccurrences = session.pendingInstancedOccurrences;
    session.pendingInstancedOccurrences = 0;
    // Drain the instanced-only geometry-fingerprint side-channel into transferable
    // arrays (#924 / #1891 compare parity). Cleared every flush so it can't leak
    // across batches.
    const fingerprintEntries = session.pendingInstancedGeometry;
    session.pendingInstancedGeometry = new Map();
    if (session.pendingMeshes.length === 0 &&
        instancedShards.length === 0 &&
        fingerprintEntries.size === 0) {
        return;
    }
    const meshes = session.pendingMeshes;
    const transfers = session.pendingTransfers;
    session.pendingMeshes = [];
    session.pendingTransfers = [];
    let instancedGeometryHashIds;
    let instancedGeometryHashValues;
    let instancedGeometryAabbValues;
    let instancedGeometryVolumeValues;
    if (fingerprintEntries.size > 0) {
        instancedGeometryHashIds = new Uint32Array(fingerprintEntries.size);
        instancedGeometryHashValues = new BigUint64Array(fingerprintEntries.size);
        // Six values per id, mirroring `MeshCollection.geometryAabbValues`: an entry
        // with no box reserves its span as NaN rather than shortening the array,
        // because the receiver reads purely by index and a gap would mis-attribute
        // every later box. Allocated only once a box is actually seen â€” an older
        // wasm build (or an all-boxless batch) ships nothing at all.
        let k = 0;
        for (const [id, fingerprint] of fingerprintEntries) {
            instancedGeometryHashIds[k] = id;
            instancedGeometryHashValues[k] = fingerprint.hash;
            if (fingerprint.aabb) {
                if (!instancedGeometryAabbValues) {
                    instancedGeometryAabbValues = new Float64Array(fingerprintEntries.size * 6).fill(NaN);
                }
                writeGeometryAabbAt(instancedGeometryAabbValues, k, fingerprint.aabb);
            }
            // One value per id, mirroring `MeshCollection.geometryVolumeValues`, with
            // `NaN` reserving the slot of an entity whose volume was not proved â€” the
            // index-parallel invariant is the same one the boxes have, and so is the
            // allocate-on-first-sighting rule.
            if (fingerprint.volume !== undefined) {
                if (!instancedGeometryVolumeValues) {
                    instancedGeometryVolumeValues = new Float64Array(fingerprintEntries.size).fill(NaN);
                }
                instancedGeometryVolumeValues[k] = fingerprint.volume;
            }
            k += 1;
        }
        // Freshly allocated above, so `.buffer` is a real ArrayBuffer (TS widens it
        // to ArrayBufferLike); safe to transfer.
        transfers.push(instancedGeometryHashIds.buffer, instancedGeometryHashValues.buffer);
        if (instancedGeometryAabbValues) {
            transfers.push(instancedGeometryAabbValues.buffer);
        }
        if (instancedGeometryVolumeValues) {
            transfers.push(instancedGeometryVolumeValues.buffer);
        }
    }
    // Total counts both routes: flat meshes + instanced occurrences (the latter
    // left the flat array but are still rendered geometry).
    session.totalMeshesEmitted += meshes.length + instancedOccurrences;
    self.postMessage({
        type: 'batch',
        meshes,
        ...(instancedShards.length > 0 ? { instancedShards } : {}),
        ...(instancedOccurrences > 0 ? { instancedOccurrences } : {}),
        ...(instancedGeometryHashIds ? { instancedGeometryHashIds } : {}),
        ...(instancedGeometryHashValues ? { instancedGeometryHashValues } : {}),
        ...(instancedGeometryAabbValues ? { instancedGeometryAabbValues } : {}),
        ...(instancedGeometryVolumeValues ? { instancedGeometryVolumeValues } : {}),
    }, [...transfers, ...instancedShards]);
}
function collectMeshes(session, collection) {
    try {
        // Per-entity geometry fingerprints â€” hash (#924) plus the absolute world
        // box (#1891) and the proved enclosed volume (#1993) â€” empty unless
        // hashing was enabled via
        // `set-compute-geometry-hashes`. Read inside the try so
        // `collection.free()` in finally still runs if extraction throws.
        const geometryFingerprints = extractGeometryFingerprints(collection);
        // Track which entities got a flat mesh; any hashed entity NOT seen here had
        // all its meshes routed to the instanced shard, so its geometry-diff hash
        // would otherwise be dropped (it rides on flat MeshData). Captured below
        // and emitted via a side-channel so compare still sees instanced geometry.
        const flatMeshedIds = new Set();
        for (let i = 0; i < collection.length; i++) {
            // #1097: takeMesh MOVES the mesh out (no clone) â€” each mesh is read once.
            const mesh = collection.takeMesh(i);
            if (!mesh)
                continue;
            try {
                // #3989: Getters already own JS arrays; retain through free() and transfer.
                const positions = mesh.positions;
                const normals = mesh.normals;
                const indices = mesh.indices;
                // Read the WASM copy-to-JS color getter once; indexing it directly
                // would copy a fresh Float32Array out of WASM per access.
                const color = mesh.color;
                // Optional SurfaceColour for the GLB exporter's "Shading" mode â€”
                // parity with the single-thread converter in geometry-coordinate.ts.
                const shadingArray = mesh.shadingColor;
                const shadingColor = shadingArray && shadingArray.length === 4
                    ? [shadingArray[0], shadingArray[1], shadingArray[2], shadingArray[3]]
                    : undefined;
                const fingerprint = geometryFingerprints.get(mesh.expressId);
                // Per-element local-frame origin (world = origin + position). Older wasm
                // bundles lack the getter; [0,0,0] means absolute. Metadata only â€” the
                // 3-tuple rides structured-clone, NOT pendingTransfers.
                const originArr = mesh.origin;
                const origin = originArr && originArr.length === 3 && (originArr[0] || originArr[1] || originArr[2])
                    ? [originArr[0], originArr[1], originArr[2]]
                    : undefined;
                // Local (pre-placement) AABB + placement transform (#1474); absent w/o a getter or when not captured.
                const localBoundsArr = mesh.localBounds;
                const localBounds = localBoundsArr && localBoundsArr.length === 6
                    ? {
                        min: [localBoundsArr[0], localBoundsArr[1], localBoundsArr[2]],
                        max: [localBoundsArr[3], localBoundsArr[4], localBoundsArr[5]],
                    }
                    : undefined;
                const localToWorldArr = mesh.localToWorld;
                const localToWorld = localToWorldArr && localToWorldArr.length === 16 ? Array.from(localToWorldArr) : undefined;
                const specularMaterial = readSpecularMaterial(mesh); // #5582
                const meshData = {
                    expressId: mesh.expressId,
                    ifcType: mesh.ifcType,
                    positions, normals, indices,
                    color: [color[0], color[1], color[2], color[3]],
                    ...(shadingColor ? { shadingColor } : {}),
                    ...(origin ? { origin } : {}),
                    ...(localBounds ? { localBounds } : {}),
                    ...(localToWorld ? { localToWorld } : {}),
                    geometryClass: mesh.geometryClass ?? 0, // 0=occurrence 1=orphan type 2=instanced type; older wasm lacks all three getters here
                    ...(mesh.geometryItemId !== undefined ? { geometryItemId: mesh.geometryItemId } : {}), // #3199: two DISJOINT ids, TWO
                    ...(mesh.materialId !== undefined ? { materialId: mesh.materialId } : {}), // spreads as in convertMeshCollectionToBatch
                    ...(specularMaterial ? { material: specularMaterial } : {}), // #5582
                };
                session.pendingTransfers.push(ownedWasmBuffer(positions), ownedWasmBuffer(normals), ownedWasmBuffer(indices));
                session.cumulativeMeshBytes += positions.byteLength + normals.byteLength + indices.byteLength;
                // #961: surface texture + per-vertex UVs (decoded to RGBA8 in Rust). Carried
                // as transferables so there is no SABâ†’scratch copy (see SAB-streaming memo).
                if (mesh.hasTexture) {
                    const uvs = mesh.uvs;
                    const rgba = mesh.textureRgba;
                    meshData.uvs = uvs;
                    meshData.texture = {
                        rgba,
                        width: mesh.textureWidth,
                        height: mesh.textureHeight,
                        repeatS: mesh.textureRepeatS,
                        repeatT: mesh.textureRepeatT,
                    };
                    session.pendingTransfers.push(ownedWasmBuffer(uvs), ownedWasmBuffer(rgba));
                    session.cumulativeMeshBytes += uvs.byteLength + rgba.byteLength;
                }
                else if (mesh.textureUrl) {
                    // #1781: external image reference (`IfcImageTexture`) â€” UVs travel as
                    // a transferable like #961, but the texture itself is only a URL +
                    // repeat flags; the main thread resolves it against the `.ifcZIP`
                    // sibling images and decodes ONCE per `textureId`.
                    const uvs = mesh.uvs;
                    meshData.uvs = uvs;
                    meshData.textureRef = {
                        textureId: mesh.textureId,
                        url: mesh.textureUrl,
                        repeatS: mesh.textureRepeatS,
                        repeatT: mesh.textureRepeatT,
                    };
                    session.pendingTransfers.push(ownedWasmBuffer(uvs));
                    session.cumulativeMeshBytes += uvs.byteLength;
                }
                attachCanonicalMeshMetadata(meshData, fingerprint);
                flatMeshedIds.add(mesh.expressId);
                session.pendingMeshes.push(meshData);
            }
            finally {
                mesh.free();
            }
        }
        // Instanced-only entities: hashes present in the collection but with no flat
        // mesh emitted this batch. Carry them so the compare fingerprint builder can
        // still detect geometry changes on repeated opaque elements. (#1238 / #924)
        for (const [id, fingerprint] of geometryFingerprints) {
            if (!flatMeshedIds.has(id))
                session.pendingInstancedGeometry.set(id, fingerprint);
        }
        // CSG / opening diagnostics: merge into the per-load accumulator only AFTER
        // mesh extraction succeeds (both batch paths attach a GeometryDiagnostics to
        // the collection). A batch that throws is binary-split + re-run by
        // processBatch; doing the merge here means the failed attempt contributes
        // nothing and the re-run is the sole contributor, so totalCsgFailures and the
        // classification counts stay exact. The diagnostics field is not consumed by
        // takeMesh, so it is still readable after the extraction loop.
        session.diagnostics = mergeGeometryDiagnostics(session.diagnostics, collection.diagnostics);
    }
    finally {
        collection.free();
    }
}
/**
 * Drain a PartitionedBatch result (legacy OR `*FromSource`): move the flat
 * MeshCollection into the session, push the IFNS instancing shard, fold the
 * instanced-occurrence count, and free the now-empty wrapper. Shared by both
 * call sites so the lever-1c FromSource path is byte-for-byte the legacy path
 * minus the per-call file copy.
 */
function consumePartitioned(session, partitioned) {
    try {
        // takeMeshes() MOVES the flat MeshCollection out (take-once); collectMeshes
        // frees it. None only on a second take â€” we call it once.
        const collection = partitioned.takeMeshes();
        if (collection)
            collectMeshes(session, collection);
        const shard = partitioned.takeShard();
        if (shard && shard.byteLength > 0) {
            // wasm-bindgen Vec<u8> returns a fresh standalone Uint8Array (offset 0,
            // exact length), so .buffer is safe to transfer. Guard defensively: if
            // it is ever a view into a larger buffer, copy out the exact bytes
            // instead of transferring (and detaching) the parent buffer.
            const exact = shard.byteOffset === 0 && shard.byteLength === shard.buffer.byteLength
                ? shard.buffer
                : shard.slice().buffer;
            session.pendingInstancedShards.push(exact);
        }
        // Fold the instanced occurrence count into the streamed mesh total so the
        // viewer's "N meshes" reflects ALL rendered geometry (flat + instanced),
        // not just the flat MeshCollection (these occurrences left the flat path).
        session.pendingInstancedOccurrences += partitioned.instancedOccurrences ?? 0;
    }
    finally {
        // Free the now-empty PartitionedBatch wrapper (its contents were moved out).
        partitioned.free?.();
    }
}
/**
 * Process a slice of jobsFlat with binary-split recovery. Mirrors the
 * pre-streaming behaviour: if WASM throws on the whole slice, split in
 * half and retry. Single-entity failures are skipped after one re-init
 * attempt because a stack overflow can corrupt the WASM heap.
 */
async function processBatch(session, jobs) {
    const numJobs = Math.floor(jobs.length / 3);
    if (numJobs === 0)
        return;
    try {
        const ifcApi = await ensureInit();
        // Cold-load lever 1c: install this worker's source bytes on the IfcAPI ONCE
        // per instance so the batch reads the file from the wasm heap instead of the
        // glue re-mallocing + memcpying the whole file on every call (~4 ms/call on
        // 169 MB; 600+ calls/worker on huge CSG-dense models). The bytes are the same
        // across a worker's calls (one model per worker), so one copy suffices and the
        // meshing reads the exact same bytes -> byte-identical output. A SAB-rejecting
        // runtime throws inside setSourceBytes during the copy, exactly as the legacy
        // per-call path would; the catch below materialises + retries, and the retry
        // re-installs the copy from the materialised buffer.
        cachedSourceBytes = session.localBytes;
        applySourceBytesToApi();
        applyStyleFinishes(ifcApi, session.styleIds, session.styleFinishes);
        // Instanced-only path: produce geometry ONCE via a partitioned batch, which
        // splits each batch into flat meshes (transparent + type-template + textured)
        // and an IFNS instancing shard (opaque, untextured ordinary occurrences). The
        // upload/memory/draw win is realised because instanced occurrences are taken
        // OFF the flat path entirely.
        //
        // Path selection, most-preferred first:
        //  1. processGeometryBatchPartitionedFromSource â€” lever 1c, no per-call copy;
        //  2. processGeometryBatchFromSource â€” flat, no per-call copy (federated /
        //     instancing off);
        //  3. processGeometryBatchPartitioned â€” legacy per-call copy (older wasm, or
        //     a SAB reject before materialise left the source uninstalled);
        //  4. processGeometryBatch â€” legacy flat per-call copy, the final fallback so
        //     the viewer stays functional rather than throwing into recovery.
        const sourced = ifcApi;
        const partitionedFromSourceFn = sourceBytesApplied
            ? sourced.processGeometryBatchPartitionedFromSource
            : undefined;
        const batchFromSourceFn = sourceBytesApplied ? sourced.processGeometryBatchFromSource : undefined;
        const partitionedFn = ifcApi.processGeometryBatchPartitioned;
        if (typeof partitionedFromSourceFn === 'function' && instancingEnabled) {
            consumePartitioned(session, partitionedFromSourceFn.call(ifcApi, jobs, session.unitScale, session.rtcX, session.rtcY, session.rtcZ, session.needsShift, session.voidKeys, session.voidCounts, session.voidValues, session.styleIds, session.styleColors, session.planeAngleToRadians, session.materialElementIds, session.materialColorCounts, session.materialColors));
        }
        else if (typeof batchFromSourceFn === 'function') {
            collectMeshes(session, batchFromSourceFn.call(ifcApi, jobs, session.unitScale, session.rtcX, session.rtcY, session.rtcZ, session.needsShift, session.voidKeys, session.voidCounts, session.voidValues, session.styleIds, session.styleColors, session.planeAngleToRadians, session.materialElementIds, session.materialColorCounts, session.materialColors));
        }
        else if (typeof partitionedFn === 'function' && instancingEnabled) {
            consumePartitioned(session, partitionedFn.call(ifcApi, session.localBytes, jobs, session.unitScale, session.rtcX, session.rtcY, session.rtcZ, session.needsShift, session.voidKeys, session.voidCounts, session.voidValues, session.styleIds, session.styleColors, session.planeAngleToRadians, session.materialElementIds, session.materialColorCounts, session.materialColors));
        }
        else {
            const collection = ifcApi.processGeometryBatch(session.localBytes, jobs, session.unitScale, session.rtcX, session.rtcY, session.rtcZ, session.needsShift, session.voidKeys, session.voidCounts, session.voidValues, session.styleIds, session.styleColors, session.planeAngleToRadians, session.materialElementIds, session.materialColorCounts, session.materialColors);
            collectMeshes(session, collection);
        }
    }
    catch (err) {
        const msg = err.message;
        // The recovery below issues more synchronous WASM work â€” a SAB-fallback
        // re-decode, two binary-split halves, or a per-entity WASM re-init â€” none
        // of which feed the host watchdog on their own. A cluster of failing
        // entities could therefore blow the silent-window budget invisibly
        // (#1097, secondary window). Ping liveness before we recurse / re-init.
        postWorkerHeartbeat();
        if (!isWasmRuntimeTrap(err) && !session.sabFallbackTaken && session.localBytes.buffer instanceof SharedArrayBuffer) {
            session.sabFallbackTaken = true;
            console.warn(`[Worker] processGeometryBatch rejected SAB view (${msg}), falling back to copy`);
            session.localBytes = materialiseSharedBytes(session.sharedBuffer);
            // The source was installed (or attempted) from the SAB view; re-install it
            // from the materialised copy on the retry so the *FromSource path reads the
            // exact same bytes (this replaces any partial/failed SAB-view install).
            cachedSourceBytes = session.localBytes;
            sourceBytesApplied = false;
            await processBatch(session, jobs);
            return;
        }
        if (numJobs === 1) {
            console.warn(`[Worker] Skipping entity #${jobs[0]}: ${msg}`);
            // Free the abandoned instance NOW rather than waiting for GC: it holds a
            // file-sized source copy (setSourceBytes), and `ensureInit` immediately
            // installs a fresh one â€” so a bare `api = null` would transiently double the
            // source in this worker's (never-shrinking) wasm heap on exactly the
            // memory-stressed models that trigger recovery. `free()` returns the block
            // to the wasm allocator so the re-install reuses it.
            freeWasmInstanceQuietly(api);
            api = null;
            return;
        }
        console.warn(`[Worker] Batch of ${numJobs} entities failed (${msg}), splittingâ€¦`);
        freeWasmInstanceQuietly(api); // see the free() rationale above
        api = null;
        const mid = Math.floor(numJobs / 2) * 3;
        await processBatch(session, jobs.slice(0, mid));
        await processBatch(session, jobs.slice(mid));
    }
}
/** Run a slice in adaptive-sized chunks, flushing after each chunk. */
async function processSliceStreaming(session, jobsFlat, seq, maxBatchJobs = Infinity) {
    const totalJobs = Math.floor(jobsFlat.length / 3);
    let jobOffset = 0;
    while (jobOffset < totalJobs) {
        const adaptive = Math.max(batchSizing.minJobs, Math.min(batchSizing.maxJobs, adaptiveBatchJobs));
        const batchJobs = Math.max(1, Math.min(maxBatchJobs, adaptive)); // #4884 cap re-runs a hung call per job
        const start = jobOffset * 3;
        const end = Math.min(start + batchJobs * 3, jobsFlat.length);
        const jobsThisBatch = (end - start) / 3;
        // Liveness heartbeat BEFORE entering the synchronous WASM call: the host
        // forwards it as a `progress` stream event so the consumer's stall
        // watchdog measures "time inside one bounded WASM call", not "time since
        // the last mesh" â€” a CSG-heavy region can legitimately produce nothing
        // for several seconds while every worker is busy. Also covers batches
        // that produce zero meshes (flushPending no-ops on empty). `seq`/`callJobs`
        // let the host replace this worker if the call never returns (#4884).
        const diagnostics = session.diagnostics ?? undefined;
        session.diagnostics = null;
        self.postMessage({ type: 'progress', processedJobs: jobOffset, totalJobs, seq, callJobs: jobsThisBatch, diagnostics });
        const callStart = performance.now();
        await processBatch(session, jobsFlat.subarray(start, end));
        flushPending(session);
        // Resize the next call from this one's measured throughput so the silent
        // window stays near TARGET_BATCH_MS regardless of CSG density (#1097).
        adaptiveBatchJobs = nextAdaptiveBatchJobs(adaptiveBatchJobs, jobsThisBatch, performance.now() - callStart, batchSizing);
        jobOffset += jobsThisBatch;
    }
    if (seq !== undefined) {
        self.postMessage({ type: 'slice-done', seq });
    }
}
function emitSessionEnd(session) {
    flushPending(session); // safety net for tail meshes
    let wasmHeapBytes = 0;
    try {
        const wasmMemory = api?.getMemory();
        wasmHeapBytes = wasmMemory?.buffer?.byteLength ?? 0;
    }
    catch (err) {
        // Memory accounting only â€” the session still ends normally, it just reports
        // a zero heap. Once per session end, so one line per worker per load.
        console.warn('[Worker] wasm heap accounting unavailable; reporting 0 bytes:', err);
    }
    self.postMessage({ type: 'memory', meshBytes: session.cumulativeMeshBytes, wasmHeapBytes });
    // The aggregate per-load console summary is logged once by the parallel loader
    // (geometry-parallel.ts), which holds the cross-worker total. This worker only
    // forwards its own subtotal on the message; logging here would print one partial
    // line per worker.
    self.postMessage(buildGeometryWorkerCompleteMessage(session.totalMeshesEmitted, session.diagnostics));
}
/**
 * Serialise message handlers via a tail promise. Web Worker `onmessage` is
 * async and the runtime dispatches the next message as soon as the
 * handler hits its first `await`. Without this serialisation a
 * `stream-start` that awaits `init()` can be overtaken by a
 * `stream-chunk` arriving on the next tick â€” and the chunk handler runs
 * before `activeSession` is set, throwing `stream-chunk received before
 * stream-start`. The tail-promise pattern queues every handler behind
 * its predecessor, restoring the FIFO contract callers expect.
 */
let messageTail = Promise.resolve();
self.onmessage = (rawEvent) => {
    messageTail = messageTail.then(() => handleMessage(rawEvent)).catch((err) => {
        // #2527 follow-up: forward this realm's panic-location stash (if the
        // failure was a wasm trap) so the main thread can re-plant it on ITS
        // global for `attachWasmPanicLocation`. Read AFTER the throw, so a panic
        // synchronous with this catch has already had its hook run.
        const panic = takeWasmPanicStash(self);
        self.postMessage({
            type: 'error',
            message: err instanceof Error ? err.message : String(err),
            ...(panic ? { wasmPanicLocation: panic.location, wasmPanicAt: panic.at } : {}),
        });
    });
};
async function handleMessage(e) {
    try {
        if (e.data.type === 'resolve-styles-shard') {
            // Sharded pre-pass: resolve this worker's styled-item slice against the
            // entity index installed by the preceding set-entity-index (FIFO).
            const ifcApi = await ensureInit();
            const { sharedBuffer, sliceIndex, spans } = e.data;
            try {
                const styleApi = ifcApi;
                let res;
                try {
                    const sourceApi = ifcApi;
                    res = sourceBytesApplied && canReuseWorkerSource(installedSourceSessionId, e.data.sourceSessionId) && sourceApi.resolveStyledItemsShardFromSource
                        ? sourceApi.resolveStyledItemsShardFromSource(spans)
                        : styleApi.resolveStyledItemsShard(viewSharedBytes(sharedBuffer), spans);
                }
                catch (err) {
                    // SAB-view rejection fallback (see scan-shard above).
                    prepareSabViewRetry('resolve-styles-shard', err);
                    res = styleApi.resolveStyledItemsShard(materialiseSharedBytes(sharedBuffer), spans);
                }
                self.postMessage({
                    type: 'styles-shard-result',
                    sliceIndex,
                    orphanIds: res.orphanIds,
                    orphanColors: res.orphanColors,
                    geomIds: res.geomIds,
                    geomColors: res.geomColors,
                    geomFinishes: res.geomFinishes,
                }, [res.orphanIds.buffer, res.orphanColors.buffer, res.geomIds.buffer, res.geomColors.buffer, ...(res.geomFinishes ? [res.geomFinishes.buffer] : [])]);
            }
            catch (err) {
                if (isWasmRuntimeTrap(err))
                    throw err;
                self.postMessage({
                    type: 'styles-shard-result',
                    sliceIndex,
                    orphanIds: new Uint32Array(0),
                    orphanColors: new Float32Array(0),
                    geomIds: new Uint32Array(0),
                    geomColors: new Float32Array(0),
                    error: err instanceof Error ? err.message : String(err),
                });
            }
            return;
        }
        if (e.data.type === 'prepass-streaming-sharded') {
            // Sharded pre-pass main call: prebuilt (stitched) index, external styles.
            const ifcApi = await ensureInit();
            self.postMessage({ type: 'prepass-progress', phase: 'parsing' });
            const { sharedBuffer, indexIds, indexStarts, indexLengths, indexClasses } = e.data;
            const sourceFingerprint = e.data.sourceFingerprint;
            const chunkSize = e.data.chunkSize ?? 50_000;
            const disabledTypes = e.data.disabledTypes ?? undefined;
            const skipTypeGeometry = e.data.skipTypeGeometry === true;
            const onEvent = (event) => {
                publishPrepassFingerprint(sourceFingerprint, sharedBuffer.byteLength, event);
                self.postMessage({ type: 'prepass-stream', event });
            };
            const run = (bytes, ids, starts, lengths, classes) => runPrepassWithFingerprint(ifcApi, [bytes, onEvent, chunkSize, disabledTypes, skipTypeGeometry], sourceFingerprint, [ids, starts, lengths, classes]);
            try {
                run(viewSharedBytes(sharedBuffer), indexIds, indexStarts, indexLengths, indexClasses);
            }
            catch (err) {
                if (isColumnLengthRefusal(err))
                    throw err;
                if (isWasmRuntimeTrap(err))
                    throw largeFilePrepassError(err, sharedBuffer.byteLength) ?? err;
                const msg = err instanceof Error ? err.message : String(err);
                console.warn(`[Worker] Sharded streaming prepass with SAB view failed (${msg}), retrying with copy`);
                try {
                    // The id/start/length columns are SAB-backed too (zero-copy stitch
                    // delivery), so a SAB-view rejection needs them materialised along
                    // with the file bytes â€” `.slice()` of a SAB view yields a plain copy.
                    run(materialiseSharedBytes(sharedBuffer), indexIds.slice(), indexStarts.slice(), indexLengths.slice(), indexClasses.slice());
                }
                catch (retryErr) {
                    throw largeFilePrepassError(retryErr, sharedBuffer.byteLength) ?? retryErr;
                }
            }
            return;
        }
        if (e.data.type === 'finalize-styles') {
            // Sharded pre-pass epilogue: canonical merge + flatten of the shard-
            // resolved styled maps against the support spans. Runs on a GEOMETRY
            // worker (independent of the busy pre-pass worker); the host forwards
            // the payload into the normal styles-event path.
            const ifcApi = await ensureInit();
            const m = e.data;
            const finalizeApi = ifcApi;
            // #5582: finalize has no finishes argument and consumes this stash, so
            // it is installed before each attempt (the SAB retry below too).
            const stashFinishes = () => m.geomFinishes && finalizeApi.setPrepassGeometryFinishes?.(m.geomIds, m.geomFinishes);
            const args = [
                m.orphanIds, m.orphanColors, m.geomIds, m.geomColors,
                m.colourMapSpans, m.materialDefSpans, m.relMaterialSpans,
                m.voidSpans, m.fillsSpans, m.aggregateSpans, m.planeAngleToRadians,
            ];
            const sourceApi = ifcApi;
            const callFinalize = (bytes) => sourceBytesApplied && canReuseWorkerSource(installedSourceSessionId, m.sourceSessionId) && sourceApi.finalizePrepassStylesFromSource
                ? sourceApi.finalizePrepassStylesFromSource(...args)
                : finalizeApi.finalizePrepassStyles(bytes, ...args);
            stashFinishes();
            let payload;
            try {
                payload = callFinalize(viewSharedBytes(m.sharedBuffer));
            }
            catch (err) {
                if (isColumnLengthRefusal(err))
                    throw err;
                // SAB-view rejection fallback (see scan-shard above).
                prepareSabViewRetry('finalize-prepass-styles', err);
                stashFinishes();
                payload = finalizeApi.finalizePrepassStyles(materialiseSharedBytes(m.sharedBuffer), ...args);
            }
            self.postMessage({ type: 'styles-final', payload });
            return;
        }
        if (e.data.type === 'prepass-streaming') {
            const ifcApi = await ensureInit();
            self.postMessage({ type: 'prepass-progress', phase: 'parsing' });
            const sharedBuffer = e.data.sharedBuffer;
            const sourceFingerprint = e.data.sourceFingerprint;
            const chunkSize = e.data.chunkSize ?? 50_000;
            // #1097 load-time visibility filter (skip disabled types at job gen).
            const disabledTypes = e.data.disabledTypes ?? undefined;
            const skipTypeGeometry = e.data.skipTypeGeometry === true;
            // Forward Rust events 1:1 â€” the host (`geometry-parallel.ts`) treats
            // them as the streaming-prepass protocol. SAB-decode fallback: try the
            // zero-copy view first, fall back to a materialised copy only if
            // wasm-bindgen rejects the view.
            const onEvent = (event) => {
                publishPrepassFingerprint(sourceFingerprint, sharedBuffer.byteLength, event);
                self.postMessage({ type: 'prepass-stream', event });
            };
            const runPrepass = (bytes) => runPrepassWithFingerprint(ifcApi, [bytes, onEvent, chunkSize, disabledTypes, skipTypeGeometry], sourceFingerprint);
            try {
                runPrepass(viewSharedBytes(sharedBuffer));
            }
            catch (err) {
                if (isWasmRuntimeTrap(err))
                    throw largeFilePrepassError(err, sharedBuffer.byteLength) ?? err;
                const msg = err instanceof Error ? err.message : String(err);
                console.warn(`[Worker] Streaming prepass with SAB view failed (${msg}), retrying with copy`);
                try {
                    runPrepass(materialiseSharedBytes(sharedBuffer));
                }
                catch (retryErr) {
                    throw largeFilePrepassError(retryErr, sharedBuffer.byteLength) ?? retryErr;
                }
            }
            return;
        }
        if (e.data.type === 'scan-shard') {
            // SPIKE (sharded pre-pass): scan this worker's byte range of the file and
            // post the entity-index columns + handoff back for main-thread stitching.
            // Runs while the worker is otherwise idle (before stream-start).
            const ifcApi = await ensureInit();
            const { sharedBuffer, shardIndex, rangeStart, rangeEnd } = e.data;
            const view = viewSharedBytes(sharedBuffer);
            const scanApi = ifcApi;
            const sourceApi = ifcApi;
            sourceBytesApplied = false;
            cachedSourceBytes = view;
            sourcePreparedForStream = e.data.sourceSessionId !== undefined;
            installedSourceSessionId = e.data.sourceSessionId;
            const scan = (bytes) => {
                cachedSourceBytes = bytes;
                if (sourcePreparedForStream && sourceApi.scanEntityIndexShardFromSource)
                    applySourceBytesToApi();
                return sourceBytesApplied && sourceApi.scanEntityIndexShardFromSource
                    ? sourceApi.scanEntityIndexShardFromSource(rangeStart, rangeEnd)
                    : scanApi.scanEntityIndexShard(bytes, rangeStart, rangeEnd);
            };
            let shard;
            try {
                shard = scan(view);
            }
            catch (err) {
                // Some runtimes reject SAB-backed views at the wasm boundary (same
                // fallback the streaming pre-pass ships) â€” retry with a copy.
                prepareSabViewRetry('scan-entity-index-shard', err);
                sourceBytesApplied = false;
                shard = scan(materialiseSharedBytes(sharedBuffer));
            }
            self.postMessage({
                type: 'shard-result',
                shardIndex,
                ids: shard.ids,
                starts: shard.starts,
                lengths: shard.lengths,
                classes: shard.classes,
                handoff: shard.handoff, oversizedIdStarts: shard.oversizedIdStarts,
                malformedStart: shard.malformedStart,
            }, [shard.ids.buffer, shard.starts.buffer, shard.lengths.buffer, shard.classes.buffer, ...(shard.oversizedIdStarts ? [shard.oversizedIdStarts.buffer] : [])]);
            return;
        }
        if (e.data.type === 'init') {
            if (e.data.wasmUrl)
                cachedWasmUrl = e.data.wasmUrl;
            if (e.data.wasmModule) {
                // Instantiate from the pre-compiled module the host compiled ONCE and
                // structured-cloned to every worker â€” no per-worker recompile of the
                // multi-MB binary. NB: wasm-bindgen's `initSync` destructures the
                // `.module` key (see `initSync(module)` in the generated glue); the
                // older `{ module_or_path }` shape here silently destructured to
                // `undefined` and threw `new WebAssembly.Module(undefined)`, which is
                // why the shared-module path was never actually taken.
                initSync({ module: e.data.wasmModule });
                api = new IfcAPI();
                mergeLayersApplied = false;
                applyMergeLayersToApi();
                geometryHashApplied = false;
                applyComputeGeometryHashesToApi();
                tessellationQualityApplied = false;
                applyTessellationQualityToApi();
                skipSmallCutsApplied = false;
                applySkipSmallCutsToApi();
                entityIndexApplied = false;
                applyEntityIndexToApi();
                prepassColumnsApplied = false;
                applyPrepassColumnsToApi();
                sourceBytesApplied = false;
                applySourceBytesToApi();
            }
            else {
                await ensureInit();
            }
            self.postMessage({ type: 'ready' });
            return;
        }
        if (e.data.type === 'stream-start') {
            await ensureInit();
            // Fresh load: re-resolve the (optionally overridden) sizing config and
            // relearn batch sizing from scratch (a reused worker may carry a small
            // size from a previous dense model).
            batchSizing = resolveBatchSizing(e.data.batchSizing);
            adaptiveBatchJobs = batchSizing.maxJobs;
            // Shard scanning has already installed this load's source (#3989).
            // Non-sharded/reused loads still reset before their first geometry batch.
            if (!sourcePreparedForStream || !canReuseWorkerSource(installedSourceSessionId, e.data.sourceSessionId)) {
                sourceBytesApplied = false;
                cachedSourceBytes = null;
            }
            sourcePreparedForStream = false;
            installedSourceSessionId = e.data.sourceSessionId;
            activeSession = startSession({
                sharedBuffer: e.data.sharedBuffer,
                unitScale: e.data.unitScale,
                rtcX: e.data.rtcX, rtcY: e.data.rtcY, rtcZ: e.data.rtcZ,
                needsShift: e.data.needsShift,
                voidKeys: e.data.voidKeys,
                voidCounts: e.data.voidCounts,
                voidValues: e.data.voidValues,
                styleIds: e.data.styleIds,
                styleColors: e.data.styleColors,
                planeAngleToRadians: e.data.planeAngleToRadians,
                materialElementIds: e.data.materialElementIds,
                materialColorCounts: e.data.materialColorCounts,
                materialColors: e.data.materialColors,
            });
            return;
        }
        if (e.data.type === 'stream-chunk') {
            if (!activeSession) {
                throw new Error('stream-chunk received before stream-start');
            }
            await processSliceStreaming(activeSession, e.data.jobsFlat, e.data.seq, e.data.maxBatchJobs);
            return;
        }
        if (e.data.type === 'set-styles') {
            // Update the active session in place. The streaming pre-pass posts
            // this AFTER its main scan completes, so workers may have already
            // processed several chunks with empty styles (default per-type
            // colors). The host emits a `colorUpdate` event on the receive side
            // to retroactively fix already-emitted meshes.
            if (!activeSession)
                return;
            activeSession.styleIds = e.data.styleIds;
            activeSession.styleColors = e.data.styleColors;
            activeSession.styleFinishes = e.data.styleFinishes;
            activeSession.voidKeys = e.data.voidKeys;
            activeSession.voidCounts = e.data.voidCounts;
            activeSession.voidValues = e.data.voidValues;
            activeSession.materialElementIds = e.data.materialElementIds;
            activeSession.materialColorCounts = e.data.materialColorCounts;
            activeSession.materialColors = e.data.materialColors;
            return;
        }
        if (e.data.type === 'set-entity-index') {
            // Install the pre-pass worker's index so processGeometryBatch never
            // re-scans the whole file (the dominant time-to-first-geometry cost).
            const ifcApi = await ensureInit();
            // Install, then cache: a recovery re-init (api = null in processBatch)
            // replays the cache instead of re-scanning (#1097), and a rejected index
            // (unequal columns throw, #4614) must never be replayed. The call clears
            // the IfcAPI's pre-pass columns either way.
            cachedEntityIndex = null;
            cachedPrepassColumns = null;
            prepassColumnsApplied = false;
            ifcApi.setEntityIndex(e.data.ids, e.data.starts, e.data.lengths);
            cachedEntityIndex = { ids: e.data.ids, starts: e.data.starts, lengths: e.data.lengths };
            entityIndexApplied = true;
            return;
        }
        if (e.data.type === 'set-prepass-columns') {
            // Install the three per-content structures the pre-pass computed once
            // (issue #957 / #563) so this worker's first batch skips its own
            // full-file rebuild. Cache-and-replay like set-entity-index so a
            // recovery re-init re-installs them. Applied AFTER the entity index
            // (whose setter clears these caches); the pre-pass emits this event
            // after `entity-index`, and the worker handles messages FIFO, so the
            // ordering holds. Absent setters (older engine) â‡’ lazy rebuild fallback.
            await ensureInit();
            cachedPrepassColumns = e.data;
            prepassColumnsApplied = false;
            applyPrepassColumnsToApi();
            return;
        }
        if (e.data.type === 'set-merge-layers') {
            // Cache the requested flag â€” if the API already exists, push it
            // through immediately; otherwise the next `new IfcAPI()` path
            // will pick it up via `applyMergeLayersToApi`. Default is false
            // so omitting this message keeps existing behaviour intact.
            mergeLayersFlag = e.data.enabled === true;
            mergeLayersApplied = false;
            applyMergeLayersToApi();
            return;
        }
        if (e.data.type === 'set-instancing-enabled') {
            // Default on; the host disables it for federated loads so their geometry stays
            // on the flat path (processBatch falls back to plain processGeometryBatch).
            instancingEnabled = e.data.enabled === true;
            return;
        }
        if (e.data.type === 'set-compute-geometry-hashes') {
            // Same cache-and-replay contract as set-merge-layers (issue #924).
            const tol = e.data.tolerance;
            geometryHashTolerance = tol != null && tol > 0 ? tol : null;
            geometryHashApplied = false;
            applyComputeGeometryHashesToApi();
            return;
        }
        if (e.data.type === 'set-tessellation-quality') {
            // Same cache-and-replay contract as set-merge-layers (issue #976).
            tessellationQuality = e.data.level ?? null;
            tessellationQualityApplied = false;
            applyTessellationQualityToApi();
            return;
        }
        if (e.data.type === 'set-skip-small-cuts') {
            // Same cache-and-replay contract as set-merge-layers (issue #1286).
            skipSmallCuts = e.data.enabled === true;
            skipSmallCutsApplied = false;
            applySkipSmallCutsToApi();
            return;
        }
        if (e.data.type === 'stream-end') {
            if (!activeSession) {
                throw new Error('stream-end received before stream-start');
            }
            emitSessionEnd(activeSession);
            activeSession = null;
            // Release the per-load entity index and drop the applied flag. Workers
            // are normally terminated after a load, but a reused worker must not
            // retain the (large) index buffers across loads, nor replay a stale
            // index on a recovery re-init before the next load's set-entity-index
            // arrives. The next load re-populates via its own set-entity-index.
            cachedEntityIndex = null;
            entityIndexApplied = false;
            // Same rationale for the per-content pre-pass columns: drop them so a
            // reused worker cannot replay a previous load's referenced-repmaps /
            // material-layer index. The next load re-populates via set-prepass-columns.
            cachedPrepassColumns = null;
            prepassColumnsApplied = false;
            // Release this worker's reference to the session source bytes and drop the
            // applied flag. The wasm-side copy is reclaimed on worker termination (the
            // pool is per-load) or overwritten by the next load's setSourceBytes on a
            // reused instance; mirrors the entity index.
            cachedSourceBytes = null;
            sourceBytesApplied = false;
            sourcePreparedForStream = false;
            installedSourceSessionId = undefined;
            return;
        }
    }
    catch (err) {
        // Same #2527 follow-up forward as the top-level catch above.
        const panic = takeWasmPanicStash(self);
        self.postMessage({
            type: 'error',
            message: err instanceof Error ? err.message : String(err),
            ...(panic ? { wasmPanicLocation: panic.location, wasmPanicAt: panic.at } : {}),
        });
    }
}
//# sourceMappingURL=geometry.worker.js.map