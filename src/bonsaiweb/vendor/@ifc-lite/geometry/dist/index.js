/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
/**
 * @ifc-lite/geometry - Geometry processing bridge
 * Now powered by IFC-Lite native Rust WASM (exact-arithmetic CSG kernel)
 */
// IFC-Lite components (recommended - faster)
export { IfcLiteBridge } from './ifc-lite-bridge.js';
import { safeUtf8Decode } from '../../data/dist/index.js';
// Platform bridge abstraction (auto-selects WASM or native based on environment)
export { createPlatformBridge, isTauri, } from './platform-bridge.js';
export { mergeGeometryDiagnostics } from './diagnostics.js';
// Typed export-failure contract (fail-closed empty exports, mirrors Rust ExportError).
export { NO_RENDER_GEOMETRY, isNoRenderGeometryError } from './export-errors.js';
// The index-parallel layouts the geometry-hash pass emits â€” six values per id
// for the world box (#1891), one for the proved volume (#1993) â€” shared with
// consumers that read the instanced-only side-channel off the streaming `batch`
// event rather than off a `MeshData`. Both resolve the absent `NaN` sentinel to
// `undefined`, which is the only place that conversion is allowed to happen.
export { geometryAabbAt, geometryVolumeAt } from './geometry-fingerprints.js';
// Support components
export { BufferBuilder } from './buffer-builder.js';
export { CoordinateHandler, NORMAL_COORD_THRESHOLD_M } from './coordinate-handler.js';
export { computeWorkerCount, pickWorkerCount } from './worker-count.js';
export { getGeometryStreamWatchdogMs } from './watchdog.js';
export { DEFAULT_HUNG_JOB_TIMEOUT_MS } from './hung-job-recovery.js';
// Cold-start prewarm: start the shared wasm fetch+compile before a file is
// opened so the download overlaps think time instead of blocking first
// geometry. The host app decides when (idle / intent) and affordability.
export { prewarmSharedWasmModule } from './wasm-shared-module.js';
// Stale-deployment WASM-asset detection (#1363). The host app subscribes to
// WASM_ASSET_UNAVAILABLE_EVENT and uses `isWasmAssetUnavailableError` to
// reload onto the deployment; `notifyIfWasmAssetUnavailable` stays internal.
export { isWasmAssetUnavailableError, isWorkerScriptSkewMessage, WASM_ASSET_UNAVAILABLE_EVENT, } from './wasm-asset-error.js';
// WebAssembly runtime-trap contract (#1898). A trap taken by an operation
// drops only the engine handle that took it and propagates unchanged, so the
// host can report it; a trap taken while INITIALIZING cannot be recovered in
// this document and is reported as `WASM_RUNTIME_UNRECOVERABLE` + the event,
// which the host answers by offering a reload (never automatically â€” a crash
// mid-session would discard the user's work).
export { isWasmRuntimeTrap, isWasmRuntimeUnrecoverableError, WASM_RUNTIME_UNRECOVERABLE_CODE, WASM_RUNTIME_UNRECOVERABLE_EVENT, } from './wasm-runtime-trap.js';
export { 
// `isInstancedShard` / `INSTANCED_SHARD_MAGIC` / `INSTANCED_SHARD_VERSION` and the wire
// layout constants are intentionally NOT re-exported â€” no consumer outside the decoder
// + its test; `DecodedInstancedShard.carriesItemIds` is the stride answer. (#1238, #2985)
decodeInstancedShard, } from './packed-instanced-decoder.js';
export * from './types.js';
export * from './spatial-reference.js';
import { IfcLiteBridge } from './ifc-lite-bridge.js';
import { notifyIfWasmAssetUnavailable } from './wasm-asset-error.js';
import { exportMerged, planMapConversionNormalization } from './map-normalization-capability.js';
import { BufferBuilder } from './buffer-builder.js';
import { CoordinateHandler } from './coordinate-handler.js';
import { GEOM_CLASS_OCCURRENCE, geometryClassOf } from './geometry-class.js';
import { createPlatformBridge, isTauri } from './platform-bridge.js';
// Extracted sub-modules
import { getStreamingBatchSize, convertMeshCollectionToBatch, withBuildingRotation } from './geometry-coordinate.js';
import { resolveRtcFrame } from './rtc-frame.js';
import { streamNativeGeometry } from './geometry-native.js';
import { processParallel } from './geometry-parallel.js';
import { buildPrePassWithFinishes } from './style-finishes.js';
/**
 * Default quantization grid (metres) for per-entity geometry hashing,
 * mirroring `ifc_lite_geometry::DEFAULT_GEOM_HASH_TOLERANCE` on the Rust
 * side (1 mm). Used by {@link GeometryProcessor.enableGeometryHashes}.
 */
export const DEFAULT_GEOM_HASH_TOLERANCE = 1.0e-3;
let activeWasmStreamingOperation = null;
function acquireWasmStreamingOperation(operation) {
    if (activeWasmStreamingOperation) {
        throw new Error(`GeometryProcessor ${operation} cannot start while ${activeWasmStreamingOperation} is still running. ` +
            'Wait for the active stream to finish, or cancel it before starting another geometry operation.');
    }
    activeWasmStreamingOperation = operation;
    return () => {
        if (activeWasmStreamingOperation === operation) {
            activeWasmStreamingOperation = null;
        }
    };
}
// QueuedNativeStreamingEvent, native stream constants, and yieldToEventLoop
// have been extracted to ./geometry-native.ts
export class GeometryProcessor {
    static largeFileByteStreamingThreshold = 256 * 1024 * 1024;
    bridge = null;
    platformBridge = null;
    bufferBuilder;
    coordinateHandler;
    isNative = false;
    lastNativeStats = null;
    mergeLayers;
    enableInstancing;
    tessellationQuality;
    skipSmallCuts;
    constructor(options = {}) {
        this.bufferBuilder = new BufferBuilder();
        this.coordinateHandler = new CoordinateHandler();
        this.isNative = options.preferNative !== false && isTauri();
        this.mergeLayers = options.mergeLayers === true;
        this.enableInstancing = options.enableInstancing !== false;
        this.tessellationQuality = options.tessellationQuality ?? null;
        this.skipSmallCuts = options.skipSmallCuts === true;
        if (!this.isNative) {
            this.bridge = new IfcLiteBridge();
            // Cache the merge-layers flag on the bridge eagerly â€” if init() hasn't
            // run yet the bridge stores the value and replays it on the freshly-
            // built IfcAPI. Call sites opt in via { mergeLayers: true }.
            this.bridge.setMergeLayers(this.mergeLayers);
            // Same eager cache-and-replay for the tessellation level (#976).
            this.bridge.setTessellationQuality(this.tessellationQuality);
            // â€¦and the tier-independent small-cut skip (#1286).
            this.bridge.setSkipSmallCuts(this.skipSmallCuts);
        }
    }
    /**
     * Initialize the geometry processor
     * In Tauri: Creates platform bridge for native Rust processing
     * In browser: Loads WASM
     */
    async init() {
        if (this.isNative) {
            // Create platform bridge for native processing
            this.platformBridge = await createPlatformBridge();
            await this.platformBridge.init();
            console.log('[GeometryProcessor] Native bridge initialized');
        }
        else {
            // WASM path
            if (this.bridge) {
                try {
                    await this.bridge.init();
                }
                catch (err) {
                    // A rotated/missing engine binary after a redeploy (#1363) can't be
                    // recovered by retrying the same hashed URL â€” signal the host to
                    // reload onto the current deployment. No-op for any other failure.
                    notifyIfWasmAssetUnavailable(err);
                    throw err;
                }
            }
        }
    }
    /**
     * Process IFC file and extract geometry (synchronous, use processStreaming for large files)
     * @param buffer IFC file buffer
     * @param entityIndex Optional entity index for priority-based loading
     */
    async process(buffer, entityIndex) {
        void entityIndex;
        let meshes;
        if (this.isNative && this.platformBridge) {
            // NATIVE PATH - Use Tauri commands
            console.time('[GeometryProcessor] native-processing');
            const result = await this.platformBridge.processGeometry(buffer);
            meshes = result.meshes;
            console.timeEnd('[GeometryProcessor] native-processing');
        }
        else {
            // WASM PATH - Synchronous processing on main thread
            // For large files, use processStreaming() instead
            if (!this.bridge?.isInitialized()) {
                await this.init();
            }
            const mainThreadResult = await this.collectMeshesMainThread(buffer);
            meshes = mainThreadResult.meshes;
            // Merge building rotation from WASM into coordinate info
            const coordinateInfoFromHandler = this.coordinateHandler.processMeshes(meshes);
            const buildingRotation = mainThreadResult.buildingRotation;
            const coordinateInfo = {
                ...coordinateInfoFromHandler,
                buildingRotation,
            };
            // Build GPU-ready buffers
            const bufferResult = this.bufferBuilder.processMeshes(meshes);
            // Combine results
            return {
                meshes: bufferResult.meshes,
                totalTriangles: bufferResult.totalTriangles,
                totalVertices: bufferResult.totalVertices,
                coordinateInfo,
            };
        }
        // Handle large coordinates by shifting to origin
        const coordinateInfo = this.coordinateHandler.processMeshes(meshes);
        // Build GPU-ready buffers
        const bufferResult = this.bufferBuilder.processMeshes(meshes);
        // Combine results
        const result = {
            meshes: bufferResult.meshes,
            totalTriangles: bufferResult.totalTriangles,
            totalVertices: bufferResult.totalVertices,
            coordinateInfo,
        };
        return result;
    }
    /**
     * Process IFC geometry directly from a filesystem path in native desktop
     * hosts. This avoids copying IFC content through JS when the host already
     * has the file path.
     */
    async processPath(path) {
        if (!this.isNative) {
            throw new Error('Path-based geometry processing is only available in native desktop builds');
        }
        if (!this.platformBridge) {
            await this.init();
        }
        if (!this.platformBridge?.processGeometryPath) {
            throw new Error('Native platform bridge does not support file-path geometry processing');
        }
        const result = await this.platformBridge.processGeometryPath(path);
        const coordinateInfo = this.coordinateHandler.processMeshes(result.meshes);
        return {
            meshes: result.meshes,
            totalTriangles: result.totalTriangles,
            totalVertices: result.totalVertices,
            coordinateInfo,
        };
    }
    /**
     * Collect ALL meshes for a buffer via the Family-A pre-pass + job-batch
     * path â€” the same WASM entry points (`buildPrePassOnce` +
     * `processGeometryBatch`) that the worker pool and the >256 MB streaming
     * path already use. This is the single main-thread mesh-production
     * implementation; it replaces the legacy whole-file
     * `IfcLiteMeshCollector` / `parseMeshes` path.
     *
     * The merge-layers toggle is stateful on the bridge's IfcAPI (applied in
     * `init()` via `bridge.setMergeLayers`), so the batch path honours it
     * without any per-call argument. Bytes are passed straight through â€”
     * no `TextDecoder` materialization of the whole file.
     */
    /**
     * Surface the worldâ†’render metadata (unit scale + applied RTC offset) from
     * a pre-pass result onto the coordinate handler (issue #945). Used by the
     * sync WASM mesh path and the streaming path; the federation-override rule
     * itself lives in `resolveRtcFrame` (rtc-frame.ts), shared with
     * `geometry-parallel.ts`.
     */
    applyPrePassMetadata(prePass, sharedRtcOffset) {
        const frame = resolveRtcFrame(prePass, sharedRtcOffset);
        this.coordinateHandler.setWasmMetadata(prePass.unitScale, frame.needsShift ? { x: frame.x, y: frame.y, z: frame.z } : null, frame);
        return frame;
    }
    collectMeshesViaPrePass(buffer, sharedRtcOffset) {
        if (!this.bridge) {
            throw new Error('WASM bridge not initialized');
        }
        const api = this.bridge.getApi();
        const prePass = buildPrePassWithFinishes(api, buffer);
        const rtc = this.applyPrePassMetadata(prePass, sharedRtcOffset);
        try {
            const meshes = [];
            const totalJobs = prePass.totalJobs ?? 0;
            if (prePass.jobs && totalJobs > 0) {
                // One batch over all jobs â€” synchronous callers want the full set.
                const collection = api.processGeometryBatch(buffer, prePass.jobs, prePass.unitScale, rtc.x, rtc.y, rtc.z, rtc.needsShift, prePass.voidKeys, prePass.voidCounts, prePass.voidValues, prePass.styleIds, prePass.styleColors, prePass.planeAngleToRadians, prePass.materialElementIds, prePass.materialColorCounts, prePass.materialColors);
                // Loop, not `push(...batch)`: spreading passes one ARGUMENT per mesh,
                // and past V8's ~65k argument ceiling that throws RangeError "Maximum
                // call stack size exceeded" â€” Holter Tower (~110k meshes) hits it.
                const batch = convertMeshCollectionToBatch(collection);
                for (let i = 0; i < batch.length; i++)
                    meshes.push(batch[i]);
            }
            return { meshes, buildingRotation: prePass.buildingRotation ?? undefined };
        }
        finally {
            // Always release the pre-pass cache â€” even if processGeometryBatch throws.
            api.clearPrePassCache?.();
        }
    }
    /**
     * Collect meshes on main thread using IFC-Lite WASM.
     */
    async collectMeshesMainThread(buffer, _entityIndex) {
        return this.collectMeshesViaPrePass(buffer);
    }
    // getStreamingBatchSize, convertMeshCollectionToBatch,
    // convertInstancedCollectionToBatch, and withBuildingRotation have been
    // extracted to ./geometry-coordinate.ts and are used as free functions.
    async *processStreamingBytes(buffer, batchConfig, 
    // Federation RTC origin, overriding the pre-pass's per-model detection so
    // every model shares one coordinate space â€” mirrors `geometry-parallel.ts`.
    sharedRtcOffset) {
        if (!this.bridge) {
            throw new Error('WASM bridge not initialized');
        }
        const api = this.bridge.getApi();
        const prePass = buildPrePassWithFinishes(api, buffer);
        const rtc = this.applyPrePassMetadata(prePass, sharedRtcOffset);
        // try/finally releases the pre-pass cache on every exit: the totalJobs===0
        // early return, a throw, or the consumer abandoning the generator.
        try {
            yield { type: 'model-open', modelID: 0 };
            // Always publish the selected frame, including authoritative false/zero.
            yield {
                type: 'rtcOffset',
                rtcOffset: { x: rtc.x, y: rtc.y, z: rtc.z },
                hasRtc: rtc.needsShift,
            };
            const buildingRotation = prePass.buildingRotation ?? undefined;
            if (!prePass.jobs || prePass.totalJobs === 0) {
                const coordinateInfo = withBuildingRotation(this.coordinateHandler.getFinalCoordinateInfo(), buildingRotation);
                yield { type: 'complete', totalMeshes: 0, coordinateInfo };
                return;
            }
            const batchSize = getStreamingBatchSize(buffer, batchConfig);
            // Cap at ~30 batches max to avoid excessive per-batch overhead
            const maxBatches = 30;
            const effectiveBatchSize = Math.max(batchSize, Math.ceil(prePass.totalJobs / maxBatches));
            let totalMeshes = 0;
            for (let startJob = 0; startJob < prePass.totalJobs; startJob += effectiveBatchSize) {
                const endJob = Math.min(startJob + effectiveBatchSize, prePass.totalJobs);
                const jobSlice = prePass.jobs.slice(startJob * 3, endJob * 3);
                const collection = api.processGeometryBatch(buffer, jobSlice, prePass.unitScale, rtc.x, rtc.y, rtc.z, rtc.needsShift, prePass.voidKeys, prePass.voidCounts, prePass.voidValues, prePass.styleIds, prePass.styleColors, prePass.planeAngleToRadians, prePass.materialElementIds, prePass.materialColorCounts, prePass.materialColors);
                const batch = convertMeshCollectionToBatch(collection);
                if (batch.length === 0) {
                    await new Promise(resolve => setTimeout(resolve, 0));
                    continue;
                }
                this.coordinateHandler.processMeshesIncremental(batch);
                totalMeshes += batch.length;
                const currentCoordinateInfo = this.coordinateHandler.getCurrentCoordinateInfo();
                const coordinateInfo = currentCoordinateInfo
                    ? withBuildingRotation(currentCoordinateInfo, buildingRotation)
                    : null;
                yield {
                    type: 'batch',
                    meshes: batch,
                    totalSoFar: totalMeshes,
                    coordinateInfo: coordinateInfo || undefined,
                };
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            const coordinateInfo = withBuildingRotation(this.coordinateHandler.getFinalCoordinateInfo(), buildingRotation);
            yield { type: 'complete', totalMeshes, coordinateInfo };
        }
        finally {
            api.clearPrePassCache?.();
        }
    }
    /**
     * Process IFC file with streaming output for progressive rendering
     * Uses native Rust in Tauri, WASM in browser
     * @param buffer IFC file buffer
     * @param entityIndex Optional entity index for priority-based loading
     * @param batchConfig Dynamic batch configuration or fixed batch size
     */
    async *processStreaming(buffer, _entityIndex, batchConfig = 25, sharedRtcOffset) {
        const releaseWasmOperation = this.isNative
            ? null
            : acquireWasmStreamingOperation('processStreaming');
        try {
            yield* this.processStreamingUnlocked(buffer, _entityIndex, batchConfig, sharedRtcOffset);
        }
        finally {
            releaseWasmOperation?.();
        }
    }
    async *processStreamingUnlocked(buffer, _entityIndex, batchConfig = 25, sharedRtcOffset) {
        // Initialize if needed
        if (this.isNative) {
            if (!this.platformBridge) {
                await this.init();
            }
        }
        else if (!this.bridge?.isInitialized()) {
            await this.init();
        }
        // Reset coordinate handler for new file
        this.coordinateHandler.reset();
        if (this.isNative && this.platformBridge) {
            // NATIVE PATH â€” Tauri streaming. This used to carry its own near-identical
            // copy of the drain loop, which meant the stream-failure handling in
            // `streamNativeGeometry` (hang on a bare rejection, `complete` for a
            // stream that reported `onError`, a post-completion teardown rejection
            // retro-failing a finished load) had to be fixed and tested twice â€” and
            // only the copy in `geometry-native.ts` had tests. The two differed on
            // exactly two axes, both now explicit options; the loop itself is shared,
            // so one test covers every native route.
            console.time('[GeometryProcessor] native-streaming');
            try {
                yield* streamNativeGeometry((options) => this.platformBridge.processGeometryStreaming(buffer, options), buffer.length / 1000, this.coordinateHandler, (stats) => { this.lastNativeStats = stats; }, {
                    coalesce: false,
                    processMeshes: (meshes) => this.coordinateHandler.processMeshesIncremental(meshes),
                });
            }
            finally {
                // In a `finally` because the loop can now throw: leaving the timer open
                // makes the next load's `console.time` warn about a duplicate label.
                console.timeEnd('[GeometryProcessor] native-streaming');
            }
        }
        else {
            // Yield start event FIRST so UI can update before heavy processing
            // (the native branch above emits its own `start` / `model-open` pair).
            yield { type: 'start', totalEstimate: buffer.length / 1000 };
            // Yield to main thread before heavy processing begins
            await new Promise(resolve => setTimeout(resolve, 0));
            // WASM PATH â€” single-threaded fallback (no SAB / Worker). Route ALL
            // sizes through the Family-A pre-pass + job-batch streamer; the old
            // 256 MB gate (above which we already used `processStreamingBytes`)
            // is gone, so there is one byte-based streaming implementation and
            // the legacy whole-file `IfcLiteMeshCollector` is no longer used.
            if (!this.bridge) {
                throw new Error('WASM bridge not initialized');
            }
            yield* this.processStreamingBytes(buffer, batchConfig, sharedRtcOffset);
        }
    }
    /**
     * Stream geometry directly from a filesystem path in native desktop hosts.
     * This avoids copying very large IFC files through JS and Tauri IPC.
     */
    async *processStreamingPath(path, estimatedBytes = 0, cacheKey) {
        if (!this.isNative) {
            throw new Error('File-path geometry streaming is only available in native desktop builds');
        }
        if (!this.platformBridge) {
            await this.init();
        }
        if (!this.platformBridge?.processGeometryStreamingPath) {
            throw new Error('Native platform bridge does not support file-path streaming');
        }
        yield* streamNativeGeometry((options) => this.platformBridge.processGeometryStreamingPath(path, options, cacheKey), estimatedBytes > 0 ? estimatedBytes / 1000 : 0, this.coordinateHandler, (stats) => { this.lastNativeStats = stats; });
    }
    async *processStreamingCache(cacheKey) {
        if (!this.isNative) {
            throw new Error('Native cached geometry streaming is only available in native desktop builds');
        }
        if (!this.platformBridge) {
            await this.init();
        }
        if (!this.platformBridge?.processGeometryStreamingCache) {
            throw new Error('Native platform bridge does not support cached geometry streaming');
        }
        yield* streamNativeGeometry((options) => this.platformBridge.processGeometryStreamingCache(cacheKey, options), 0, this.coordinateHandler, (stats) => { this.lastNativeStats = stats; });
    }
    /**
     * Process IFC file in parallel using Web Workers.
     * Each worker gets its own WASM instance and processes a disjoint slice
     * of the geometry entity list. Batches are yielded as they arrive from
     * any worker, enabling progressive rendering while utilizing multiple cores.
     *
     * @param buffer IFC file buffer
     */
    async *processParallel(buffer, sharedRtcOffset, 
    /** Reuse a SAB the caller has already shared with another worker. */
    existingSab, 
    /** Callback fired when the streaming pre-pass exports its entity index. */
    onEntityIndex, 
    /**
     * Explicit wasm asset URL forwarded to the worker pool. See
     * `ProcessParallelOptions.wasmUrls` in `geometry-parallel.ts` for
     * the full rationale â€” needed only for bundlers that can't transform
     * `new URL('ifc-lite_bg.wasm', import.meta.url)` inside the worker
     * dist (or deployments that serve wasm from a separate origin).
     * Vite + webpack 5 consumers leave this undefined.
     */
    wasmUrls, 
    /**
     * Explicit geometry-worker count for A/B tuning (the viewer's
     * `?geomWorkers=N` knob). Overrides the cores-tier heuristic but stays
     * clamped to the memory budget. Geometry output is unaffected (workers
     * process disjoint, deterministic element slices). Undefined â‡’ heuristic.
     */
    workerCountOverride, sourceFingerprint, 
    /** Terminates the worker pool and ends the stream (#4884). */
    signal, 
    /** Opt in to hung-call recovery; see `ProcessParallelOptions.hungJobTimeoutMs` (#4884). */
    hungJobTimeoutMs, 
    /** See `ProcessParallelOptions.stallPhaseHandle` (#4902). */
    stallPhaseHandle) {
        // Initialize if needed
        if (!this.bridge?.isInitialized()) {
            await this.init();
        }
        yield* processParallel(buffer, this.coordinateHandler, sharedRtcOffset, existingSab, {
            onEntityIndex,
            sourceFingerprint,
            signal,
            hungJobTimeoutMs,
            stallPhaseHandle,
            // Issue #540: forward the merge-layers preference snapshotted
            // at construction time. processParallel posts `set-merge-layers`
            // to every spawned worker right after `init`.
            mergeLayers: this.mergeLayers,
            // Federated loads disable instancing (primary-only render path).
            enableInstancing: this.enableInstancing,
            // Issue #924: forward the geometry-hash tolerance the host enabled via
            // `enableGeometryHashes()` so the worker pool fingerprints too.
            geometryHashTolerance: this.bridge?.getComputeGeometryHashes() ?? null,
            // Issue #976: forward the tessellation level so every pool worker's
            // IfcAPI tessellates at the same density as the main-thread paths.
            tessellationQuality: this.tessellationQuality,
            // Issue #1286: forward the small-cut skip so every pool worker drops the
            // same tiny detail cuts as the main-thread paths. Forwarded every run, so
            // an export processor (default false) never inherits a prior load's skip.
            skipSmallCuts: this.skipSmallCuts,
            wasmUrls,
            workerCountOverride,
        });
    }
    /**
     * Adaptive processing: Choose sync or streaming based on file size
     * Small files (< threshold): Load all at once for instant display
     * Large files (>= threshold): Stream for fast first frame
     * @param buffer IFC file buffer
     * @param options Configuration options
     * @param options.sizeThreshold File size threshold in bytes (default: 2MB)
     * @param options.batchSize Number of meshes per batch for streaming (default: 25)
     * @param options.entityIndex Optional entity index for priority-based loading
     * @yields StreamingGeometryEvent with 'batch' events containing MeshData[].
     *   Multiple meshes may share the same expressId (one per material/part).
     *   Consumers should group by expressId for per-element rendering or picking.
     */
    async *processAdaptive(buffer, options = {}) {
        const sizeThreshold = options.sizeThreshold ?? 2 * 1024 * 1024; // Default 2MB
        const batchConfig = options.batchSize ?? 25;
        // Initialize if needed
        if (this.isNative) {
            if (!this.platformBridge) {
                await this.init();
            }
        }
        else if (!this.bridge?.isInitialized()) {
            await this.init();
        }
        // Reset coordinate handler for new file
        this.coordinateHandler.reset();
        // Small files: Load all at once (sync)
        if (buffer.length < sizeThreshold) {
            yield { type: 'start', totalEstimate: buffer.length / 1000 };
            yield { type: 'model-open', modelID: 0 };
            let allMeshes;
            let buildingRotation;
            if (this.isNative && this.platformBridge) {
                // NATIVE PATH - single batch processing
                console.time('[GeometryProcessor] native-adaptive-sync');
                const result = await this.platformBridge.processGeometry(buffer);
                allMeshes = result.meshes;
                console.timeEnd('[GeometryProcessor] native-adaptive-sync');
            }
            else {
                // WASM PATH â€” Family-A pre-pass + job batches (SAB-safe, bytes in).
                const collected = this.collectMeshesViaPrePass(buffer, options.sharedRtcOffset);
                allMeshes = collected.meshes;
                buildingRotation = collected.buildingRotation;
            }
            // Process coordinate shifts
            this.coordinateHandler.processMeshesIncremental(allMeshes);
            const coordinateInfo = withBuildingRotation(this.coordinateHandler.getFinalCoordinateInfo(), buildingRotation);
            // Emit as single batch for immediate rendering
            yield {
                type: 'batch',
                meshes: allMeshes,
                totalSoFar: allMeshes.length,
                coordinateInfo: coordinateInfo || undefined,
            };
            yield { type: 'complete', totalMeshes: allMeshes.length, coordinateInfo };
        }
        else {
            // Large files: parallel or streaming
            const useParallel = typeof SharedArrayBuffer !== 'undefined'
                && typeof Worker !== 'undefined'
                && typeof navigator !== 'undefined'
                && (navigator.hardwareConcurrency ?? 1) > 1;
            if (useParallel) {
                yield* this.processParallel(buffer, options.sharedRtcOffset, options.existingSab, options.onEntityIndex, options.wasmUrls, options.workerCountOverride, options.sourceFingerprint, options.signal, options.hungJobTimeoutMs, options.stallPhaseHandle);
            }
            else {
                yield* this.processStreaming(buffer, options.entityIndex, batchConfig, options.sharedRtcOffset);
            }
        }
    }
    /**
     * Enable per-entity geometry fingerprinting on the WASM mesh pass
     * (issue #924). Once on, every `processGeometryBatch` populates
     * `MeshCollection.geometryHashValues`, which `convertMeshCollectionToBatch`
     * attaches to each `MeshData.geometryHash`. RTC-invariant + tolerance-
     * quantized; default tolerance is {@link DEFAULT_GEOM_HASH_TOLERANCE} (1 mm).
     *
     * The same switch also populates `MeshCollection.geometryAabbValues`, which
     * lands on `MeshData.geometryAabb` (#1891) â€” the absolute world box that lets
     * a consumer tell a move from a reshape instead of reading one changed-hash
     * bit â€” and `MeshCollection.geometryVolumeValues`, which lands on
     * `MeshData.geometryVolume` (#1993), the proved enclosed volume the diff
     * engine's split/merge detector weighs one element against several. Nothing
     * is computed while this is off.
     *
     * Safe to call before `init()` â€” the bridge caches the value and replays
     * it on the freshly-built IfcAPI. No-op on the native/desktop path (the
     * Tauri pipeline does not emit hashes yet). Pass `null` to disable.
     */
    enableGeometryHashes(tolerance = DEFAULT_GEOM_HASH_TOLERANCE) {
        this.bridge?.setComputeGeometryHashes(tolerance);
    }
    /**
     * Select the tessellation detail level for curved geometry (issue #976).
     * Equivalent to the `tessellationQuality` constructor option; `null`
     * restores the engine default (`'medium'` â€” output identical to the
     * pre-quality pipeline). Applies to geometry processed AFTER the call
     * (set before `process*` â€” already-emitted meshes are not regenerated).
     *
     * Safe to call before `init()` â€” the bridge caches the value and replays
     * it on the freshly-built IfcAPI. No-op on the native/desktop path (the
     * Tauri pipeline does not consume the level yet).
     */
    setTessellationQuality(level) {
        this.tessellationQuality = level;
        this.bridge?.setTessellationQuality(level);
    }
    /** Read back the active tessellation quality (null = engine default). */
    getTessellationQuality() {
        return this.tessellationQuality;
    }
    /**
     * Get the WASM API instance for advanced operations (e.g., entity scanning)
     */
    getApi() {
        if (!this.bridge || !this.bridge.isInitialized()) {
            return null;
        }
        return this.bridge.getApi();
    }
    getLastNativeStats() {
        return this.lastNativeStats;
    }
    // enqueueNativeStreamingEvent and streamNativeGeometry have been
    // extracted to ./geometry-native.ts
    /**
     * Parse symbolic representations (Plan, Annotation, FootPrint) from IFC content
     * These are pre-authored 2D curves for architectural drawings (door swings, window cuts, etc.)
     * @param buffer IFC file buffer
     * @returns Collection of symbolic polylines and circles
     */
    parseSymbolicRepresentations(buffer, frame) {
        if (!this.bridge || !this.bridge.isInitialized()) {
            return null;
        }
        // SAB-safe: caller may pass a SharedArrayBuffer-backed view, which
        // both Firefox and Chromium reject in raw `TextDecoder.decode`.
        const content = safeUtf8Decode(buffer);
        return this.bridge.parseSymbolicRepresentations(content, frame);
    }
    /**
     * Parse IfcAlignment directrix curves into a flat Float32Array of 3D
     * line-list vertices `[x0,y0,z0, x1,y1,z1, â€¦]` in renderer Y-up world space
     * (RTC-subtracted, metres). Rendered as thin lines (not a ribbon mesh) to
     * match IfcGrid / IfcAnnotation. Feed straight to `renderer.setLineOverlay('alignment', â€¦)`.
     * @param buffer IFC file buffer
     * @returns Flat line-list vertices, or null if not initialized
     */
    parseAlignmentLines(buffer, frame) {
        if (!this.bridge || !this.bridge.isInitialized()) {
            return null;
        }
        // SAB-safe: caller may pass a SharedArrayBuffer-backed view, which
        // both Firefox and Chromium reject in raw `TextDecoder.decode`.
        const content = safeUtf8Decode(buffer);
        return this.bridge.parseAlignmentLines(content, frame);
    }
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into a flat Float32Array of 3D line-list
     * vertices `[x0,y0,z0, x1,y1,z1, â€¦]` (one segment per axis) in renderer Y-up
     * world space (RTC-subtracted, metres) â€” the same frame the streamed meshes
     * render in, so grids overlay the model by construction (issue #945). Feed to
     * `setLineOverlay('grid', â€¦)`, NOT `'annotation'` (it expands bounds, #967).
     * @param buffer IFC file buffer
     * @returns Flat line-list vertices, or null if not initialized
     */
    parseGridLines(buffer, frame) {
        if (!this.bridge || !this.bridge.isInitialized()) {
            return null;
        }
        const content = safeUtf8Decode(buffer);
        return this.bridge.parseGridLines(content, frame);
    }
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into structured per-axis data (tag +
     * endpoints) in renderer Y-up world space (RTC-subtracted, metres). Use when
     * you also need the axis tags to render grid bubbles / labels (issue #945).
     *
     * Returns plain {@link GridAxis} objects (the underlying zero-copy WASM
     * collection is consumed internally), or null if not initialized.
     * @param buffer IFC file buffer
     */
    parseGridAxes(buffer, frame) {
        if (!this.bridge || !this.bridge.isInitialized()) {
            return null;
        }
        const content = safeUtf8Decode(buffer);
        // GridAxisCollection and each GridAxisJs from getAxis are wasm-bindgen
        // handles owning WASM memory â€” free them deterministically (AGENTS.md Â§7).
        const collection = this.bridge.parseGridAxes(content, frame);
        try {
            const axes = [];
            for (let i = 0; i < collection.length; i++) {
                const a = collection.getAxis(i);
                if (!a)
                    continue;
                try {
                    const start = a.start;
                    const end = a.end;
                    axes.push({
                        gridId: a.gridId,
                        axisId: a.axisId,
                        tag: a.tag,
                        start: [start[0], start[1], start[2]],
                        end: [end[0], end[1], end[2]],
                    });
                }
                finally {
                    a.free();
                }
            }
            return axes;
        }
        finally {
            collection.free();
        }
    }
    /** IFC Z-up swept-disk curves in metres; omitted IDs select all, empty IDs none; null until init. */
    extractSweptDiskDescriptions(buffer, ids) {
        return this.bridge?.isInitialized() ? this.bridge.extractSweptDiskDescriptions(buffer, ids) : null;
    }
    /** Exact extrusion sources in file units and world-metre uses; omitted IDs select all, empty IDs none; null until init. */
    extractExtrusionDefinitions(buffer, ids) {
        return this.bridge?.isInitialized() ? this.bridge.extractExtrusionDefinitions(buffer, ids) : null;
    }
    /** Extract IfcExtrudedAreaSolid profiles and transforms for 2D projection.
     * `modelIndex` is the federation index; null until initialized. */
    extractProfiles(buffer, modelIndex = 0) {
        if (!this.bridge?.isInitialized())
            return null;
        // SAB-safe: caller may pass a SharedArrayBuffer-backed view, which
        // both Firefox and Chromium reject in raw `TextDecoder.decode`.
        const content = safeUtf8Decode(buffer);
        return this.bridge.extractProfiles(content, modelIndex);
    }
    /** Rust domain exporters return bytes to avoid V8 string-size limits; decode
     * text with TextDecoder. They return null before init(). `isolated`:
     * undefined selects all; an empty array hides every mesh. Keep distinct. */
    exportObj(buffer, includeNormals = true, hidden = new Uint32Array(), isolated = undefined) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportObj(buffer, includeNormals, hidden, isolated);
    }
    /**
     * Export render geometry as a binary GLB. Fails closed: a model whose visible
     * mesh set is empty throws the typed `NO_RENDER_GEOMETRY` error (match with
     * `isNoRenderGeometryError`) instead of returning a valid but empty GLB.
     */
    exportGlb(buffer, includeMetadata = false, hidden = new Uint32Array(), isolated = undefined, hiddenTypesCsv = '', lit = true, emissive = false) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportGlb(buffer, includeMetadata, hidden, isolated, hiddenTypesCsv, lit, emissive);
    }
    /**
     * Run geometry extraction on `buffer` and return its typed CSG / opening
     * diagnostics (the `GeometryDiagnostics` contract), or `undefined` when nothing
     * diagnostic-worthy happened or the bridge is not initialized. The meshes are
     * discarded - this is the diagnostics-only surface for the CLI / SDK.
     */
    diagnoseGeometry(buffer) {
        if (!this.bridge?.isInitialized())
            return undefined;
        return this.bridge.diagnoseGeometry(buffer);
    }
    exportCsv(buffer, mode = 'entities', delimiter = ',', includeProperties = false) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportCsv(buffer, mode, delimiter, includeProperties);
    }
    exportJson(buffer, pretty = false, includeProperties = true, includeQuantities = true) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportJson(buffer, pretty, includeProperties, includeQuantities);
    }
    exportJsonld(buffer, context = '', includeProperties = true, includeQuantities = false, pretty = false, included = undefined) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportJsonld(buffer, context, includeProperties, includeQuantities, pretty, included);
    }
    /** Canonical Rust plan; unsupported platforms refuse explicitly. */
    planMapConversionNormalization(buffer) { return planMapConversionNormalization(this.bridge, this.platformBridge, buffer); }
    exportStep(buffer, schema = '', included = undefined, mutationsJson = '') {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportStep(buffer, schema, included, mutationsJson);
    }
    exportIfcx(buffer, onlyKnownProperties = true, pretty = false) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportIfcx(buffer, onlyKnownProperties, pretty);
    }
    /** Export OpenUSD (`.usda` ASCII) â€” a real Z-up USD stage (geometry-backed). */
    exportUsd(buffer) {
        if (!this.bridge?.isInitialized())
            return null;
        return this.bridge.exportUsd(buffer);
    }
    /** Merge several IFC models (raw byte buffers) into one STEP/IFC UTF-8 byte buffer. */
    exportMerged(buffers, schema = '') {
        return exportMerged(this.bridge, buffers, schema);
    }
    /**
     * Assemble a GLB from already-produced meshes (no re-meshing) â€” the viewer path.
     * Flattens `MeshData[]` into the wasm binding's parallel arrays. The caller passes
     * exactly the meshes it wants emitted (its own visibility filtering). `lit` emits
     * standard PBR materials that shade from normals; `false` â‡’ flat
     * `KHR_materials_unlit` (the historical look â€” #1321). `emissive` self-illuminates
     * each material at its base colour (core glTF `emissiveFactor`) so renderers with
     * no ambient/IBL â€” Google Earth â€” don't render it near-black (#1427).
     */
    exportGlbFromMeshes(meshes, includeMetadata = false, lit = true, emissive = false) {
        if (!this.bridge?.isInitialized())
            return null;
        let totalV = 0;
        let totalI = 0;
        for (const m of meshes) {
            totalV += m.positions.length;
            totalI += m.indices.length;
        }
        const positions = new Float32Array(totalV);
        const normals = new Float32Array(totalV);
        const indices = new Uint32Array(totalI);
        const vertexCounts = new Uint32Array(meshes.length);
        const indexCounts = new Uint32Array(meshes.length);
        const colors = new Float32Array(meshes.length * 4);
        const origins = new Float64Array(meshes.length * 3);
        const expressIds = new Uint32Array(meshes.length);
        let vo = 0;
        let io = 0;
        for (let i = 0; i < meshes.length; i++) {
            const m = meshes[i];
            positions.set(m.positions, vo);
            if (m.normals && m.normals.length === m.positions.length)
                normals.set(m.normals, vo);
            indices.set(m.indices, io);
            vertexCounts[i] = m.positions.length / 3;
            indexCounts[i] = m.indices.length;
            const c = m.color ?? [0.8, 0.8, 0.8, 1];
            colors[i * 4] = c[0];
            colors[i * 4 + 1] = c[1];
            colors[i * 4 + 2] = c[2];
            colors[i * 4 + 3] = c[3];
            const o = m.origin ?? [0, 0, 0];
            origins[i * 3] = o[0];
            origins[i * 3 + 1] = o[1];
            origins[i * 3 + 2] = o[2];
            expressIds[i] = m.expressId ?? 0;
            vo += m.positions.length;
            io += m.indices.length;
        }
        return this.bridge.exportGlbFromMeshes(positions, normals, indices, vertexCounts, indexCounts, colors, origins, expressIds, includeMetadata, lit, emissive);
    }
    /**
     * Demesher: simplify already-produced element meshes at per-element levels
     * (1-4 = cavity removal + clustering at 0.5/0.25/0.10/0.03 triangle ratio,
     * 5 = bounding box). Pass ALL of the target elements' MeshData records
     * (per-material submeshes included); non-occurrence records (type-library
     * shapes) are ignored. Returns replacement meshes (swap into the scene via
     * `removeMeshesForEntities` + `addMeshes`) plus each element's geometry in
     * its IFC object-placement frame in file units, for `applySimplifiedGeometry`.
     *
     * `originShift` is `coordinateInfo.originShift` (IFC Z-up metres);
     * `unitScale` is metres per project length unit (defaults to 1 = metres).
     * Returns null if the wasm bridge is not initialized.
     */
    simplifyMeshes(meshes, levels, options = {}) {
        if (!this.bridge?.isInitialized())
            return null;
        const records = meshes.filter((m) => geometryClassOf(m) === GEOM_CLASS_OCCURRENCE && levels.has(m.expressId) && m.indices.length >= 3);
        const requested = new Set(levels.keys());
        const covered = new Set(records.map((m) => m.expressId));
        const result = { elements: [], skipped: [] };
        for (const id of requested) {
            if (!covered.has(id))
                result.skipped.push({ expressId: id, reason: 'no-records' });
        }
        if (records.length === 0)
            return result;
        let totalV = 0;
        let totalI = 0;
        for (const m of records) {
            totalV += m.positions.length;
            totalI += m.indices.length;
        }
        const positions = new Float32Array(totalV);
        const normals = new Float32Array(totalV);
        const indices = new Uint32Array(totalI);
        const vertexCounts = new Uint32Array(records.length);
        const indexCounts = new Uint32Array(records.length);
        const origins = new Float64Array(records.length * 3);
        const l2w = new Float64Array(records.length * 16);
        const l2wPresent = new Uint8Array(records.length);
        const expressIds = new Uint32Array(records.length);
        const recordLevels = new Uint8Array(records.length);
        let vo = 0;
        let io = 0;
        for (let i = 0; i < records.length; i++) {
            const m = records[i];
            positions.set(m.positions, vo);
            if (m.normals && m.normals.length === m.positions.length)
                normals.set(m.normals, vo);
            indices.set(m.indices, io);
            vertexCounts[i] = m.positions.length / 3;
            indexCounts[i] = m.indices.length;
            const o = m.origin ?? [0, 0, 0];
            origins[i * 3] = o[0];
            origins[i * 3 + 1] = o[1];
            origins[i * 3 + 2] = o[2];
            if (m.localToWorld && m.localToWorld.length === 16) {
                l2w.set(m.localToWorld, i * 16);
                l2wPresent[i] = 1;
            }
            expressIds[i] = m.expressId;
            const level = levels.get(m.expressId) ?? 1;
            // Non-finite levels clamp to 1 (NaN would silently become 0 in the
            // Uint8Array and select an undefined wasm-side level).
            recordLevels[i] = Number.isFinite(level) ? Math.min(5, Math.max(1, Math.round(level))) : 1;
            vo += m.positions.length;
            io += m.indices.length;
        }
        const shift = options.originShift ?? { x: 0, y: 0, z: 0 };
        const out = this.bridge.simplifyMeshes(expressIds, recordLevels, positions, normals, indices, vertexCounts, indexCounts, origins, l2w, l2wPresent, shift.x, shift.y, shift.z, options.unitScale ?? 1, true);
        // EVERYTHING after the wasm call runs inside the try so `out.free()` in
        // the finally covers every exception path (WASM handles must be freed
        // deterministically). Getters copy into fresh JS-owned arrays.
        try {
            // Element metadata (type/color) carried from the element's DOMINANT
            // source record â€” the per-material submesh with the most triangles
            // (deterministic: ties keep the first-seen record). The first record
            // is arbitrary submesh order; a small trim strip must not color the
            // whole simplified element.
            const metaRecord = new Map();
            for (const m of records) {
                const cur = metaRecord.get(m.expressId);
                if (!cur || m.indices.length > cur.indices.length)
                    metaRecord.set(m.expressId, m);
            }
            const outIds = out.elementIds;
            const outLevels = out.levels;
            const outVertexCounts = out.vertexCounts;
            const outIndexCounts = out.indexCounts;
            const renderPositions = out.renderPositions;
            const renderNormals = out.renderNormals;
            const renderIndices = out.renderIndices;
            const renderOrigins = out.renderOrigins;
            const localPositions = out.localPositions;
            const localIndices = out.localIndices;
            const trisBefore = out.trisBefore;
            const trisAfter = out.trisAfter;
            const cavitiesDropped = out.cavitiesDropped;
            let rvo = 0, rio = 0;
            for (let i = 0; i < outIds.length; i++) {
                const vCount = outVertexCounts[i] * 3;
                const iCount = outIndexCounts[i];
                const src = metaRecord.get(outIds[i]);
                const render = {
                    expressId: outIds[i],
                    ifcType: src?.ifcType ?? 'IfcBuildingElementProxy',
                    positions: renderPositions.slice(rvo, rvo + vCount),
                    normals: renderNormals.slice(rvo, rvo + vCount),
                    indices: renderIndices.slice(rio, rio + iCount),
                    color: src?.color ?? [0.8, 0.8, 0.8, 1],
                    origin: [renderOrigins[i * 3], renderOrigins[i * 3 + 1], renderOrigins[i * 3 + 2]],
                    geometryClass: 0,
                    ...(src?.localToWorld ? { localToWorld: src.localToWorld } : {}),
                    ...(src?.material ? { material: src.material } : {}), // #5582
                };
                result.elements.push({
                    expressId: outIds[i],
                    level: outLevels[i],
                    render,
                    localPositions: localPositions.slice(rvo, rvo + vCount),
                    localIndices: localIndices.slice(rio, rio + iCount),
                    trisBefore: trisBefore[i],
                    trisAfter: trisAfter[i],
                    cavitiesDropped: cavitiesDropped[i],
                });
                rvo += vCount;
                rio += iCount;
            }
            const skippedIds = out.skippedIds;
            const skippedReasons = out.skippedReasons;
            for (let i = 0; i < skippedIds.length; i++) {
                result.skipped.push({ expressId: skippedIds[i], reason: String(skippedReasons[i] ?? 'unknown') });
            }
            return result;
        }
        finally {
            out.free();
        }
    }
    /**
     * Build a Google-Earth-ready KMZ from already-produced meshes (no re-meshing) â€”
     * the working KMZ path (#1427). The model is embedded as COLLADA (`model.dae`),
     * the only `<Model>` format Google Earth loads (a GLB raises "Unsupported element:
     * Model"), with emission-lit double-sided materials.
     * Flattens `MeshData[]` into the wasm binding's parallel arrays.
     * `xAxisAbscissa`/`xAxisOrdinate` are the `IfcMapConversion` grid-north components
     * (pass `undefined` for heading 0). `altitudeMode` selects the KML vertical
     * placement (`'clampToGround'` default rests on the terrain and ignores `altitude`;
     * `'absolute'` places the origin at `altitude` metres MSL). Returns null if not
     * initialized.
     */
    exportKmzFromMeshes(meshes, latitude, longitude, altitude, xAxisAbscissa, xAxisOrdinate, name = 'IFC Model', altitudeMode) {
        if (!this.bridge?.isInitialized())
            return null;
        let totalV = 0;
        let totalI = 0;
        for (const m of meshes) {
            totalV += m.positions.length;
            totalI += m.indices.length;
        }
        const positions = new Float32Array(totalV);
        const normals = new Float32Array(totalV);
        const indices = new Uint32Array(totalI);
        const vertexCounts = new Uint32Array(meshes.length);
        const indexCounts = new Uint32Array(meshes.length);
        const colors = new Float32Array(meshes.length * 4);
        const origins = new Float64Array(meshes.length * 3);
        let vo = 0;
        let io = 0;
        for (let i = 0; i < meshes.length; i++) {
            const m = meshes[i];
            positions.set(m.positions, vo);
            if (m.normals && m.normals.length === m.positions.length)
                normals.set(m.normals, vo);
            indices.set(m.indices, io);
            vertexCounts[i] = m.positions.length / 3;
            indexCounts[i] = m.indices.length;
            const c = m.color ?? [0.8, 0.8, 0.8, 1];
            colors[i * 4] = c[0];
            colors[i * 4 + 1] = c[1];
            colors[i * 4 + 2] = c[2];
            colors[i * 4 + 3] = c[3];
            const o = m.origin ?? [0, 0, 0];
            origins[i * 3] = o[0];
            origins[i * 3 + 1] = o[1];
            origins[i * 3 + 2] = o[2];
            vo += m.positions.length;
            io += m.indices.length;
        }
        return this.bridge.exportKmzFromMeshes(positions, normals, indices, vertexCounts, indexCounts, colors, origins, latitude, longitude, altitude, xAxisAbscissa, xAxisOrdinate, name, altitudeMode);
    }
    /** Export the `IfcSpace` volumes in `buffer` as Honeybee HBJSON. Null if not initialized. */
    exportHbjson(buffer, name) {
        return this.bridge?.isInitialized() ? this.bridge.exportHbjson(buffer, name) : null;
    }
    /** Like {@link exportHbjson}; also returns `HbjsonStats`. Null if not initialized. */
    exportHbjsonWithStats(buffer, name) {
        return this.bridge?.isInitialized() ? this.bridge.exportHbjsonWithStats(buffer, name) : null;
    }
    /**
     * Export the `IfcSpace` volumes in `buffer` as a Dragonfly DFJSON string
     * (Ladybug Tools energy model â€” extruded `Room2D` plates). Returns null if
     * not initialized.
     *
     * WASM path only, deliberately: like {@link exportHbjson} and the other
     * analytic readers here (`extractProfiles`, `parseGridLines`,
     * `parseSymbolicRepresentations`, â€¦) this reads `this.bridge` and so returns
     * null under `isNative`. That is not an oversight specific to DFJSON â€”
     * `IPlatformBridge` declares no energy export at all, and the native path
     * needs a Tauri host (`isTauri()` requires `window.__TAURI_INTERNALS__`),
     * which no longer ships: the desktop app is decommissioned and the repo
     * carries no `src-tauri`. Giving DFJSON a native route alone would single out
     * one of eight methods for a constraint the whole family shares.
     *
     * @param buffer IFC file buffer
     * @param name Model identifier / display name
     */
    exportDfjson(buffer, name) {
        if (!this.bridge || !this.bridge.isInitialized()) {
            return null;
        }
        return this.bridge.exportDfjson(buffer, name);
    }
    /**
     * Cleanup resources: frees the underlying WASM `IfcAPI` handle
     * deterministically (AGENTS.md "Free every WASM handle deterministically").
     * `IfcLiteBridge.dispose()` also frees whatever the pre-pass / batch caches
     * were still holding on the handle (see the poisoned-mutex recovery note
     * on the Rust `IfcAPI` struct) â€” meshes and pre-pass results are already
     * freed as they're extracted (`.free()` right after copying into JS
     * arrays plus `clearPrePassCache()` in every load path's `finally`), so
     * this only needs to release the long-lived `IfcAPI` handle itself.
     *
     * The native (Tauri) path has no WASM handle to release; `platformBridge`
     * is left untouched.
     *
     * Idempotent: `IfcLiteBridge.dispose()` nulls its handle after freeing,
     * so calling this more than once (e.g. an explicit call after a `using`
     * declaration already ran `[Symbol.dispose]()`) is a no-op, not a
     * double-free.
     */
    dispose() {
        this.bridge?.dispose();
    }
    /**
     * `using processor = new GeometryProcessor(...)` support (TS 5.2+ /
     * ES2022 target): frees the WASM handle deterministically at scope exit.
     */
    [Symbol.dispose]() {
        this.dispose();
    }
}
//# sourceMappingURL=index.js.map