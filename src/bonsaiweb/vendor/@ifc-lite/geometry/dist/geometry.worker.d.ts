import type { MeshData, TessellationQuality } from './types.js';
import { type GeometryDiagnostics } from './diagnostics.js';
import { type BatchSizingConfig } from './batch-sizing.js';
export interface GeometryWorkerInitMessage {
    type: 'init';
    wasmModule?: WebAssembly.Module;
    /**
     * Explicit URL to the wasm-bindgen `.wasm` binary. When provided,
     * `init(wasmUrl)` is called instead of relying on wasm-bindgen's
     * default `import.meta.url`-based resolution.
     *
     * Why: consumers whose bundler doesn't transform
     * `new URL('ifc-lite_bg.wasm', import.meta.url)` inside the worker's
     * dist (or who serve the wasm from a CDN at a different origin than
     * the worker) need to resolve the URL on the main thread and pass it
     * in. Default-undefined preserves the wasm-bindgen built-in path so
     * Vite/webpack/Rollup consumers that already work keep working.
     */
    wasmUrl?: string;
}
/**
 * The host sends `stream-start` once with the session metadata (minus
 * jobs), then any number of `stream-chunk` messages with new job slices,
 * and finally `stream-end` to trigger the worker's `complete` + `memory`
 * emit.
 *
 * Used by the streaming pre-pass path so workers can begin processing
 * jobs the moment the first chunk arrives from Rust, rather than waiting
 * for the entire pre-pass to finish.
 */
export interface GeometryWorkerStreamStartMessage {
    type: 'stream-start';
    sharedBuffer: SharedArrayBuffer;
    sourceSessionId?: string;
    unitScale: number;
    rtcX: number;
    rtcY: number;
    rtcZ: number;
    needsShift: boolean;
    voidKeys: Uint32Array;
    voidCounts: Uint32Array;
    voidValues: Uint32Array;
    styleIds: Uint32Array;
    styleColors: Uint8Array;
    /** Prepass-resolved plane-angle→radians scale (meta event). Seeds each
     *  batch decoder so arc tessellation never re-pays an O(file) scan. */
    planeAngleToRadians?: number;
    /** #407/#913 §2.3 per-element material colour lists (flat encoding) —
     *  drive the transparent/opaque sub-mesh alternation. */
    materialElementIds?: Uint32Array;
    materialColorCounts?: Uint32Array;
    materialColors?: Uint8Array;
    /** #1097 optional adaptive-batch-sizing override (hardware tuning hook).
     *  Omitted ⇒ DEFAULT_BATCH_SIZING. Resolved/validated in the worker. */
    batchSizing?: Partial<BatchSizingConfig>;
}
export interface GeometryWorkerStreamChunkMessage {
    type: 'stream-chunk';
    jobsFlat: Uint32Array;
    /** Host ledger id (#4884), echoed on this slice's heartbeats and `slice-done`. */
    seq?: number;
    /** Per-call job cap (#4884): 1 re-runs a hung call's jobs one by one. */
    maxBatchJobs?: number;
}
export interface GeometryWorkerStreamEndMessage {
    type: 'stream-end';
}
/**
 * Update the active session's style/void arrays mid-stream. Used when the
 * streaming pre-pass emits its `styles` event AFTER processing has already
 * begun: workers initially process with empty styles (default per-type
 * colours) and switch to resolved styles for any subsequent batches.
 */
export interface GeometryWorkerSetStylesMessage {
    type: 'set-styles';
    voidKeys: Uint32Array;
    voidCounts: Uint32Array;
    voidValues: Uint32Array;
    styleIds: Uint32Array;
    styleColors: Uint8Array;
    styleFinishes?: Float32Array;
    /** #407/#913 §2.3 material colour lists (streamed `styles` event). */
    materialElementIds?: Uint32Array;
    materialColorCounts?: Uint32Array;
    materialColors?: Uint8Array;
}
/**
 * Install a pre-built entity index into the worker's IfcAPI. The streaming
 * pre-pass exports its already-built entity_index after the scan; without
 * this, every process worker would re-scan the entire file (~5 s on a 1 GB
 * IFC) on its first `processGeometryBatch` call. With this, the worker
 * pays ~1 s to build the FxHashMap from the input slices and skips the
 * file scan entirely.
 */
export interface GeometryWorkerSetEntityIndexMessage {
    type: 'set-entity-index';
    ids: Uint32Array;
    starts: Uint32Array;
    lengths: Uint32Array;
}
/**
 * Install the three per-content structures the streaming pre-pass computed
 * ONCE, so this worker's first `processGeometryBatch` skips rebuilding them
 * with its own full-file walk (issue #957 orphan/instanced type geometry +
 * #563 material-layer slicing). Without this, every worker independently
 * re-walks the whole 200-340 MB file on its first type-product / layered
 * batch — N concurrent walks contending for memory bandwidth.
 *
 * `referencedRepmaps` and `instantiatedTypeIds` are id sets; the `mli*` arrays
 * are the flat SoA encoding of the `MaterialLayerIndex` (see Rust
 * `MaterialLayerFlat`). Applied AFTER `set-entity-index` (which clears these
 * caches on content swap), so the injected values survive. Absent ⇒ the
 * worker's lazy per-batch build (the byte-identical fallback) runs instead.
 */
export interface GeometryWorkerSetPrepassColumnsMessage {
    type: 'set-prepass-columns';
    referencedRepmaps: Uint32Array;
    instantiatedTypeIds: Uint32Array;
    /** #1623 Phase 3 don't-bake plan: RepresentationMap ids an IfcMappedItem
     *  instantiates >= 2x. Installed via `setMappedInstancePlan`; absent/empty ⇒
     *  the batch never arms the don't-bake path (materializes every occurrence). */
    mappedInstancePlan?: Uint32Array;
    mliElementIds: Uint32Array;
    mliAxis: Uint32Array;
    mliLayerCounts: Uint32Array;
    mliDirectionSense: Float64Array;
    mliOffset: Float64Array;
    mliLayerMaterialIds: Uint32Array;
    mliLayerThicknesses: Float64Array;
}
/**
 * Sharded pre-pass: scan the entity index over one byte range of the
 * shared file buffer. Dispatched to each idle geometry worker up front (before
 * `stream-start`) so the N workers build the index in parallel; the main thread
 * stitches the returned `shard-result` columns. `shardIndex` echoes back so the
 * host can slot the result. Byte offsets returned are GLOBAL.
 */
export interface GeometryWorkerScanShardMessage {
    type: 'scan-shard';
    sharedBuffer: SharedArrayBuffer;
    sourceSessionId?: string;
    shardIndex: number;
    rangeStart: number;
    rangeEnd: number;
}
export interface GeometryWorkerPrePassMessage {
    type: 'prepass-streaming';
    sourceFingerprint?: SharedArrayBuffer;
    sharedBuffer: SharedArrayBuffer;
    /** Jobs per chunk (defaults to 50_000). */
    chunkSize?: number;
    /** #1097 load-time visibility filter: uppercase STEP keywords whose
     *  geometry jobs are skipped at generation (e.g. ["IFCSPACE","IFCANNOTATION"]).
     *  Toggling one back on requires a reload. Omitted ⇒ load everything. */
    disabledTypes?: string[];
    /** Skip #957 type-library (IfcTypeProduct) geometry at load (default Model
     *  view doesn't render it). Omitted ⇒ load it. */
    skipTypeGeometry?: boolean;
}
/**
 * Forward the user-facing "Merge Multilayer Walls" toggle (issue #540)
 * down to this worker's IfcAPI. Hosts should send this AFTER `init`
 * and BEFORE the first `process` / `stream-start` so the flag is
 * already in effect when geometry processing begins. Default in
 * Rust is `false` — sending `enabled: false` (or never sending the
 * message) keeps existing behaviour.
 */
export interface GeometryWorkerSetMergeLayersMessage {
    type: 'set-merge-layers';
    enabled: boolean;
}
/**
 * Toggle the GPU-instancing partition for this worker (default on). Send AFTER `init`
 * and BEFORE the first `stream-start`, mirroring `set-merge-layers`. The host disables
 * it for federated loads so a federated model's geometry stays on the flat path
 * (instancing is primary-model only).
 */
export interface GeometryWorkerSetInstancingMessage {
    type: 'set-instancing-enabled';
    enabled: boolean;
}
/**
 * Forward the model-diff "compute geometry hashes" toggle (issue #924) down
 * to this worker's IfcAPI. Send AFTER `init` and BEFORE the first
 * `stream-start`, mirroring `set-merge-layers`. A positive `tolerance`
 * (metres) enables fingerprinting; `null` disables. Default Rust state is
 * off, so never sending the message keeps zero overhead.
 */
export interface GeometryWorkerSetComputeGeometryHashesMessage {
    type: 'set-compute-geometry-hashes';
    tolerance: number | null;
}
/**
 * Forward the consumer-selected tessellation detail level (issue #976) down
 * to this worker's IfcAPI. Send AFTER `init` and BEFORE the first
 * `stream-start`, mirroring `set-merge-layers`. `null` keeps the engine
 * default (`'medium'` — output identical to the pre-quality pipeline), so
 * never sending the message changes nothing.
 */
export interface GeometryWorkerSetTessellationQualityMessage {
    type: 'set-tessellation-quality';
    level: TessellationQuality | null;
}
/**
 * Forward the tier-independent small-cut skip (issue #1286) to this worker's
 * IfcAPI. Sent AFTER `init` and BEFORE the first `stream-start`, mirroring
 * `set-tessellation-quality`. `false` (the default) keeps every cut, so never
 * sending the message changes nothing.
 */
export interface GeometryWorkerSetSkipSmallCutsMessage {
    type: 'set-skip-small-cuts';
    enabled: boolean;
}
export type GeometryWorkerRequest = GeometryWorkerInitMessage | GeometryWorkerStreamStartMessage | GeometryWorkerStreamChunkMessage | GeometryWorkerStreamEndMessage | GeometryWorkerSetStylesMessage | GeometryWorkerSetEntityIndexMessage | GeometryWorkerSetPrepassColumnsMessage | GeometryWorkerSetMergeLayersMessage | GeometryWorkerSetInstancingMessage | GeometryWorkerSetComputeGeometryHashesMessage | GeometryWorkerSetTessellationQualityMessage | GeometryWorkerSetSkipSmallCutsMessage | GeometryWorkerScanShardMessage | GeometryWorkerResolveStylesShardMessage | GeometryWorkerPrePassShardedMessage | GeometryWorkerFinalizeStylesMessage | GeometryWorkerPrePassMessage;
/**
 * SPIKE response to `scan-shard`: one shard's entity-index columns + the
 * handoff (global start of the first entity at/after `rangeEnd`, or `-1` at
 * EOF). Columns are transferred back to the main thread for stitching.
 */
export interface GeometryWorkerShardResultMessage {
    type: 'shard-result';
    shardIndex: number;
    ids: Uint32Array;
    starts: Uint32Array;
    lengths: Uint32Array;
    /** Per-record prepass class (PREPASS_CLASS_*; 4 = IfcStyledItem). */
    classes: Uint8Array;
    handoff: number;
    /** Global starts of records this shard refused above the u32 express-id bound
     * (#3395); `shard-stitch.ts` attributes them. Absent on an older wasm. */
    oversizedIdStarts?: Uint32Array;
    /** Global start of the record this shard's scan stopped at because a string
     * or comment never closed (#3790); `shard-stitch.ts` attributes it.
     * TODO(#3699): the Rust sharded scan returns no such offset yet. */
    malformedStart?: number;
}
/**
 * Sharded pre-pass: resolve one contiguous (file-ordered) slice of the
 * styled-item span list on this worker (must arrive AFTER set-entity-index —
 * workers apply messages FIFO). `spans` is [id, start, len] triples.
 */
export interface GeometryWorkerResolveStylesShardMessage {
    type: 'resolve-styles-shard';
    sharedBuffer: SharedArrayBuffer;
    sourceSessionId?: string;
    sliceIndex: number;
    spans: Uint32Array;
}
/** Response to resolve-styles-shard: raw resolved style maps as flat columns. */
export interface GeometryWorkerStylesShardResultMessage {
    type: 'styles-shard-result';
    sliceIndex: number;
    orphanIds: Uint32Array;
    orphanColors: Float32Array;
    geomIds: Uint32Array;
    geomColors: Float32Array;
    geomFinishes?: Float32Array;
    /** Set when resolution threw; the host falls back / logs. */
    error?: string;
}
/**
 * Sharded pre-pass main call: like prepass-streaming but with the PREBUILT
 * (stitched) entity index columns, and styles resolution EXTERNAL (no styles
 * event from this call — the host finalizes via finalize-styles below).
 */
export interface GeometryWorkerPrePassShardedMessage {
    type: 'prepass-streaming-sharded';
    sourceFingerprint?: SharedArrayBuffer;
    sharedBuffer: SharedArrayBuffer;
    chunkSize?: number;
    disabledTypes?: string[];
    skipTypeGeometry?: boolean;
    indexIds: Uint32Array;
    indexStarts: Uint32Array;
    indexLengths: Uint32Array;
    /** Per-record prepass classes — drives columns discovery (no byte scan). */
    indexClasses: Uint8Array;
}
/**
 * Sharded pre-pass: merge the shard-resolved styled maps with the stashed
 * support spans and emit the canonical `styles` event through the same
 * prepass-stream channel. Queued behind prepass-streaming-sharded (FIFO), so
 * the stash is always present when it runs.
 */
export interface GeometryWorkerFinalizeStylesMessage {
    type: 'finalize-styles';
    sharedBuffer: SharedArrayBuffer;
    sourceSessionId?: string;
    orphanIds: Uint32Array;
    orphanColors: Float32Array;
    geomIds: Uint32Array;
    geomColors: Float32Array;
    geomFinishes?: Float32Array;
    /** Support spans ([id,start,len] triples) extracted from the shard classes. */
    colourMapSpans: Uint32Array;
    materialDefSpans: Uint32Array;
    relMaterialSpans: Uint32Array;
    voidSpans: Uint32Array;
    fillsSpans: Uint32Array;
    aggregateSpans: Uint32Array;
    planeAngleToRadians: number;
}
export interface GeometryWorkerBatchMessage {
    type: 'batch';
    meshes: {
        expressId: number;
        ifcType?: string;
        positions: Float32Array;
        normals: Float32Array;
        indices: Uint32Array;
        color: [number, number, number, number];
        shadingColor?: [number, number, number, number];
        uvs?: MeshData['uvs'];
        texture?: MeshData['texture'];
        textureRef?: MeshData['textureRef'];
        /** RTC-invariant per-entity geometry fingerprint, present only when
         *  geometry hashing was enabled via `set-compute-geometry-hashes`.
         *  A `bigint` survives the structured-clone `postMessage`. */
        geometryHash?: bigint;
        /** Absolute world box for the whole entity (#1891), from the same pass as
         *  `geometryHash`. A plain object of numbers, so structured clone carries
         *  it — no transfer entry. */
        geometryAabb?: MeshData['geometryAabb'];
        /** Proved enclosed volume in m³ (#1993), from the same pass. A plain
         *  number; absent means the pass proved none. */
        geometryVolume?: MeshData['geometryVolume'];
    }[];
    /** GPU-instancing: per-batch IFNS shards (transferable ArrayBuffers). The
     *  renderer decodes + GPU-instances them. Opaque repeated occurrences render
     *  ONLY via these (they were taken off the flat `meshes` array). */
    instancedShards?: ArrayBuffer[];
    /** Occurrence count carried by `instancedShards` this batch — folded into the
     *  pool's running mesh total so it counts flat + instanced geometry. */
    instancedOccurrences?: number;
    /** Geometry-diff hashes (#924) for instanced-ONLY entities (no flat mesh
     *  carries them). Parallel arrays: express id → hash. Present only when
     *  geometry hashing is enabled AND a batch routed an entity's whole geometry
     *  to the instanced shard. Transferable. */
    instancedGeometryHashIds?: Uint32Array;
    instancedGeometryHashValues?: BigUint64Array;
    /** World boxes (#1891) for those same instanced-only entities, SIX values per
     *  `instancedGeometryHashIds` entry (`minXYZ` then `maxXYZ`) — the same
     *  index-parallel layout as `MeshCollection.geometryAabbValues`, NaN span for
     *  an entity with no box. Omitted entirely when no entity in the batch had
     *  one (including on a wasm build predating the getter). Transferable. */
    instancedGeometryAabbValues?: Float64Array;
    /** Proved enclosed volumes in m³ (#1993) for those same instanced-only
     *  entities, ONE value per `instancedGeometryHashIds` entry — the same
     *  index-parallel layout as `MeshCollection.geometryVolumeValues`, `NaN` for
     *  an entity whose volume the kernel could not prove. Omitted entirely when
     *  no entity in the batch had one. Transferable. */
    instancedGeometryVolumeValues?: Float64Array;
}
export interface GeometryWorkerProgressMessage {
    type: 'progress';
    /** Jobs handed to WASM so far within the current slice (pre-call count). */
    processedJobs: number;
    totalJobs: number;
    /** Slice ledger id + size of the call about to run (#4884); absent on the liveness ping. */
    seq?: number;
    callJobs?: number;
    /** Diagnostics of the calls already flushed since the last report (#4884), so a
     *  worker replaced mid-slice does not take them with it. */
    diagnostics?: GeometryDiagnostics;
}
/** Every call of slice `seq` returned (#4884): the host drops it from its ledger. */
export interface GeometryWorkerSliceDoneMessage {
    type: 'slice-done';
    seq: number;
}
export interface GeometryWorkerErrorMessage {
    type: 'error';
    message: string;
    /** This worker realm's wasm panic-location stash (#2527 follow-up), forwarded
     *  so the main thread can re-plant it on ITS global for the existing
     *  `attachWasmPanicLocation` gate. Location only, never the panic message.
     *  Absent when there was no stash (e.g. a non-panic error) or it was
     *  malformed. See `wasm-panic-forward.ts`. */
    wasmPanicLocation?: string;
    wasmPanicAt?: number;
}
/**
 * Optional memory snapshot emitted right after `complete`. Lets the main
 * thread aggregate per-worker WASM heap usage (which it cannot read
 * directly across the worker realm boundary) and total mesh bytes
 * pushed back via the transfer list.
 */
export interface GeometryWorkerMemoryMessage {
    type: 'memory';
    /** Total bytes of all positions+normals+indices typed arrays this worker emitted. */
    meshBytes: number;
    /** WebAssembly.Memory.buffer.byteLength inside this worker's WASM instance. */
    wasmHeapBytes: number;
}
//# sourceMappingURL=geometry.worker.d.ts.map