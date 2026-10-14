/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { restashWasmPanicLocation, takeWasmPanicStash } from '../wasm-panic-forward.js';
import { convertMeshCollectionToBatch } from '../geometry-coordinate.js';
/** Apply every config field, so a changed field can never be left stale. */
export function applyRemeshConfig(api, config) {
    api.setMergeLayers(config.mergeLayers);
    api.setTessellationQuality(config.tessellationQuality);
    api.setSkipSmallCuts(config.skipSmallCuts);
    api.setRectParamFastPath(config.rectParamFastPath);
}
/** Keep the `(id, start, end)` job triplets whose id is a target. */
export function filterJobsToTargets(jobs, targets) {
    const wanted = new Set(targets);
    const kept = [];
    for (let i = 0; i + 2 < jobs.length; i += 3) {
        if (wanted.has(jobs[i]))
            kept.push(jobs[i], jobs[i + 1], jobs[i + 2]);
    }
    return Uint32Array.from(kept);
}
/**
 * Narrow the model's style wire to the ids a subgraph holds. The engine
 * builds a colour map from every entry it is sent, so sending a large model's
 * whole wire costs a map build per re-mesh. The wire is keyed by item and
 * element ids, and both are in the subgraph when they matter.
 */
export function filterStyleWire(styleIds, styleColors, keep) {
    const ids = [];
    const colors = [];
    for (let i = 0; i < styleIds.length; i++) {
        if (!keep.has(styleIds[i]))
            continue;
        ids.push(styleIds[i]);
        for (let c = 0; c < 4; c++)
            colors.push(styleColors[i * 4 + c]);
    }
    return { styleIds: Uint32Array.from(ids), styleColors: Uint8Array.from(colors) };
}
/** Always clear the cache, preserving a primary operation failure if cleanup also fails. */
function withPrepassCache(api, operation) {
    let result;
    try {
        result = operation();
    }
    catch (error) {
        const realm = typeof self === 'undefined' ? globalThis : self;
        const panic = takeWasmPanicStash(realm);
        try {
            api.clearPrePassCache();
        }
        catch (cleanupError) {
            console.warn('[remesh] clearing the failed pre-pass cache also failed:', cleanupError);
        }
        takeWasmPanicStash(realm);
        if (panic)
            restashWasmPanicLocation(realm, panic.location, panic.at, error instanceof Error ? error.message : String(error));
        throw error;
    }
    api.clearPrePassCache();
    return result;
}
/**
 * Pre-pass the subgraph, mesh the targets in the load frame, and release the
 * pre-pass cache on every exit (the per-content caches are keyed to this
 * buffer and would otherwise leak into the next request).
 */
export function remeshOnApi(api, req, now = () => performance.now()) {
    const start = now();
    return withPrepassCache(api, () => {
        // Inside the scope: a pre-pass that throws part-way may already have
        // cached this buffer's index, which the next request must not inherit.
        const prePass = api.buildPrePassOnce(req.buffer);
        const prepassDone = now();
        const jobs = filterJobsToTargets(prePass.jobs ?? new Uint32Array(), req.targets);
        if (jobs.length === 0) {
            return { meshes: [], csgFailures: 0, ms: { prepass: prepassDone - start, produce: 0 } };
        }
        const { frame } = req;
        const collection = api.processGeometryBatch(req.buffer, jobs, prePass.unitScale, frame.x, frame.y, frame.z, frame.needsShift, prePass.voidKeys, prePass.voidCounts, prePass.voidValues, req.styleIds, req.styleColors, prePass.planeAngleToRadians, req.materialElementIds, req.materialColorCounts, req.materialColors);
        // Read before conversion: `convertMeshCollectionToBatch` frees the collection.
        let csgFailures;
        try {
            const diagnostics = collection.diagnostics;
            csgFailures = diagnostics?.totalCsgFailures ?? 0;
        }
        catch (error) {
            collection.free();
            throw error;
        }
        const meshes = convertMeshCollectionToBatch(collection);
        return { meshes, csgFailures, ms: { prepass: prepassDone - start, produce: now() - prepassDone } };
    });
}
/**
 * Pre-pass a whole model once and keep only its style wire, releasing the
 * pre-pass cache. Copies each array so nothing aliases the wasm heap.
 */
export function styleWireOnApi(api, source) {
    return withPrepassCache(api, () => {
        const prePass = api.buildPrePassOnce(source);
        return {
            styleIds: prePass.styleIds.slice(),
            styleColors: prePass.styleColors.slice(),
            materialElementIds: prePass.materialElementIds?.slice() ?? new Uint32Array(),
            materialColorCounts: prePass.materialColorCounts?.slice() ?? new Uint32Array(),
            materialColors: prePass.materialColors?.slice() ?? new Uint8Array(),
        };
    });
}
//# sourceMappingURL=remesh-core.js.map