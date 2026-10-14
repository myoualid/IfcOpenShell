/**
 * @ifc-lite/geometry - Geometry processing bridge
 * Now powered by IFC-Lite native Rust WASM (exact-arithmetic CSG kernel)
 */
export { IfcLiteBridge, type SymbolicRepresentationCollection, type SymbolicPolyline, type SymbolicCircle, type ProfileCollection, type ProfileEntryJs } from './ifc-lite-bridge.js';
export type { ExtrusionDefinitions, SweptDiskDescriptions } from './analytic-descriptions.js';
export { createPlatformBridge, isTauri, type IPlatformBridge, type GeometryProcessingResult, type GeometryStats as PlatformGeometryStats, type StreamingOptions, type StreamingProgress, type GeometryBatch, type MetadataBootstrapPayload, type MetadataBootstrapEntitySummary, type MetadataBootstrapSpatialNode, } from './platform-bridge.js';
export type { GeometryDiagnostics } from './diagnostics.js';
export { mergeGeometryDiagnostics } from './diagnostics.js';
export type { HbjsonStats } from './hbjson-stats.js';
export { NO_RENDER_GEOMETRY, isNoRenderGeometryError } from './export-errors.js';
export { geometryAabbAt, geometryVolumeAt } from './geometry-fingerprints.js';
export { BufferBuilder } from './buffer-builder.js';
export { CoordinateHandler, NORMAL_COORD_THRESHOLD_M } from './coordinate-handler.js';
export type { RtcFrame } from './rtc-frame.js';
export { computeWorkerCount, pickWorkerCount, type WorkerCountInputs, type WorkerCountResult } from './worker-count.js';
export { getGeometryStreamWatchdogMs, type WatchdogInputs } from './watchdog.js';
export { DEFAULT_HUNG_JOB_TIMEOUT_MS, type SkippedHungElements } from './hung-job-recovery.js';
export { type StallPhase, type StallPhaseHandle } from './stall-phase.js';
export { prewarmSharedWasmModule } from './wasm-shared-module.js';
export { isWasmAssetUnavailableError, isWorkerScriptSkewMessage, WASM_ASSET_UNAVAILABLE_EVENT, } from './wasm-asset-error.js';
export { isWasmRuntimeTrap, isWasmRuntimeUnrecoverableError, WASM_RUNTIME_UNRECOVERABLE_CODE, WASM_RUNTIME_UNRECOVERABLE_EVENT, } from './wasm-runtime-trap.js';
export { decodeInstancedShard, type DecodedInstancedShard, type DecodedInstancedTemplate, type DecodedInstance, } from './packed-instanced-decoder.js';
export * from './types.js';
export * from './spatial-reference.js';
import type { ExtrusionDefinitions, SweptDiskDescriptions } from './analytic-descriptions.js';
import { type GeometryStats as PlatformGeometryStats } from './platform-bridge.js';
import type { GeometryResult, MeshData, GridAxis, TessellationQuality, KmzAltitudeMode, SimplifyMeshesResult } from './types.js';
import type { HbjsonStats } from './hbjson-stats.js';
import { type RtcFrame } from './rtc-frame.js';
import type { StallPhaseHandle } from './stall-phase.js';
/**
 * Default quantization grid (metres) for per-entity geometry hashing,
 * mirroring `ifc_lite_geometry::DEFAULT_GEOM_HASH_TOLERANCE` on the Rust
 * side (1 mm). Used by {@link GeometryProcessor.enableGeometryHashes}.
 */
export declare const DEFAULT_GEOM_HASH_TOLERANCE = 0.001;
export interface GeometryProcessorOptions {
    preferNative?: boolean;
    /**
     * When true, the underlying IFC-Lite WASM API merges Revit-style
     * multilayer walls — `IfcBuildingElementPart` meshes whose parent
     * wall is sliceable are suppressed. Default `false` keeps the
     * existing per-layer rendering behaviour. See issue #540.
     */
    mergeLayers?: boolean;
    /**
     * GPU-instancing partition toggle (default true). Set false for FEDERATED loads:
     * the renderer's instanced path is primary-model only, so a federated model must
     * keep all geometry on the flat path or its opaque repeated occurrences are dropped.
     */
    enableInstancing?: boolean;
    /**
     * Tessellation detail level for curved geometry (issue #976):
     * `'lowest' | 'low' | 'medium' | 'high' | 'highest'`. Unset/`'medium'`
     * reproduces the engine's historical densities byte-for-byte. Lower
     * levels trade curved-surface smoothness for throughput; higher levels
     * reduce faceting on pipes / cylinders / NURBS at a proportional
     * triangle-count cost. Applies to the WASM paths (main-thread, streaming
     * and worker-pool); the native desktop path does not consume it yet.
     */
    tessellationQuality?: TessellationQuality;
    /**
     * Tier-independent small-cut skip (issue #1286). When true, the WASM mesh pass
     * drops `IfcBooleanResult` differences whose cutter is tiny relative to its
     * host (steel copes/notches, minor detail recesses) WITHOUT lowering the
     * tessellation tier — so curves keep full density while the dominant
     * boolean-heavy load cost is skipped. Default false ⇒ every cut runs
     * (byte-identical to before). The viewer enables it for the on-screen load;
     * exporters/drawings leave it off so their geometry stays full fidelity.
     */
    skipSmallCuts?: boolean;
}
/**
 * Dynamic batch configuration for streaming.
 *
 * The batch size is a function of the model's size alone: `getStreamingBatchSize`
 * reads `fileSizeMB` (falling back to the buffer's own length when it is absent
 * or zero) and picks a fixed value from a size ladder. There is no ramp-up, and
 * no other field on this object is consulted.
 */
export interface DynamicBatchConfig {
    /** File size in MB for adaptive sizing; omitted ⇒ measured from the buffer. */
    fileSizeMB?: number;
}
export type StreamingGeometryEvent = {
    type: 'start';
    totalEstimate: number;
} | {
    type: 'model-open';
    modelID: number;
} | {
    type: 'batch';
    meshes: MeshData[];
    totalSoFar: number;
    coordinateInfo?: import('./types.js').CoordinateInfo;
    nativeTelemetry?: import('./platform-bridge.js').NativeBatchTelemetry;
    /** Emit-both GPU-instancing: per-batch IFNS shards (transferable). The
     *  consumer decodes + uploads them as instanced overlays; present only
     *  once the wasm exposes processGeometryBatchInstanced. */
    instancedShards?: ArrayBuffer[];
    /** Geometry-diff hashes (#924) for instanced-ONLY entities — those whose
     *  whole geometry went to the shard, so no flat MeshData carries the hash.
     *  Parallel arrays (express id → hash) so compare still detects changes on
     *  repeated opaque elements. Present only when geometry hashing is on. */
    instancedGeometryHashIds?: Uint32Array;
    instancedGeometryHashValues?: BigUint64Array;
    /** World boxes (#1891) for those same instanced-only entities: SIX values
     *  per `instancedGeometryHashIds` entry, `minXYZ` then `maxXYZ`, absolute
     *  world in the renderer's Y-up frame. A NaN span means that entity
     *  produced no box; the whole array is omitted when none did. */
    instancedGeometryAabbValues?: Float64Array;
    /** Proved enclosed volumes in m³ (#1993) for those same instanced-only
     *  entities: ONE value per `instancedGeometryHashIds` entry, `NaN` where
     *  the kernel could not prove one. The whole array is omitted when no
     *  entity in the batch had a volume. */
    instancedGeometryVolumeValues?: Float64Array;
} | {
    type: 'colorUpdate';
    updates: Map<number, [number, number, number, number]>;
} | {
    type: 'rtcOffset';
    rtcOffset: {
        x: number;
        y: number;
        z: number;
    };
    hasRtc: boolean;
} | {
    /**
     * Per-worker memory snapshot, emitted once per geometry worker once
     * it has finished processing. Aggregated by the viewer's
     * `memoryAccounting` module to surface total WASM heap and mesh
     * byte counts across all parallel workers.
     */
    type: 'workerMemory';
    workerIndex: number;
    wasmHeapBytes: number;
    meshBytes: number;
}
/**
 * Liveness heartbeat from a long-running pre-pass / parallel pipeline.
 * Carries no payload other than a phase tag. Consumers should treat any
 * `progress` event as "pipeline still alive" and reset their watchdog.
 * Existing consumers safely ignore unknown discriminants — this variant
 * is additive.
 */
 | {
    type: 'progress';
    phase: 'prepass' | 'workers';
} | {
    type: 'complete';
    totalMeshes: number;
    coordinateInfo: import('./types.js').CoordinateInfo;
    /** CSG / opening diagnostics aggregated over the whole load (the
     *  GeometryDiagnostics contract). Omitted when none were recorded or on
     *  non-parallel load paths. See ./diagnostics.ts for the field semantics
     *  and which counts are exact vs batch-summed upper bounds. */
    diagnostics?: import('./diagnostics.js').GeometryDiagnostics;
    /** Elements skipped because their geometry never finished (#4884); omitted when none. */
    skippedHungElements?: import('./hung-job-recovery.js').SkippedHungElements;
};
export declare class GeometryProcessor {
    private static largeFileByteStreamingThreshold;
    private bridge;
    private platformBridge;
    private bufferBuilder;
    private coordinateHandler;
    private isNative;
    private lastNativeStats;
    private mergeLayers;
    private enableInstancing;
    private tessellationQuality;
    private skipSmallCuts;
    constructor(options?: GeometryProcessorOptions);
    /**
     * Initialize the geometry processor
     * In Tauri: Creates platform bridge for native Rust processing
     * In browser: Loads WASM
     */
    init(): Promise<void>;
    /**
     * Process IFC file and extract geometry (synchronous, use processStreaming for large files)
     * @param buffer IFC file buffer
     * @param entityIndex Optional entity index for priority-based loading
     */
    process(buffer: Uint8Array, entityIndex?: Map<number, any>): Promise<GeometryResult>;
    /**
     * Process IFC geometry directly from a filesystem path in native desktop
     * hosts. This avoids copying IFC content through JS when the host already
     * has the file path.
     */
    processPath(path: string): Promise<GeometryResult>;
    /**
     * Collect ALL meshes for a buffer via the Family-A pre-pass + job-batch
     * path — the same WASM entry points (`buildPrePassOnce` +
     * `processGeometryBatch`) that the worker pool and the >256 MB streaming
     * path already use. This is the single main-thread mesh-production
     * implementation; it replaces the legacy whole-file
     * `IfcLiteMeshCollector` / `parseMeshes` path.
     *
     * The merge-layers toggle is stateful on the bridge's IfcAPI (applied in
     * `init()` via `bridge.setMergeLayers`), so the batch path honours it
     * without any per-call argument. Bytes are passed straight through —
     * no `TextDecoder` materialization of the whole file.
     */
    /**
     * Surface the world→render metadata (unit scale + applied RTC offset) from
     * a pre-pass result onto the coordinate handler (issue #945). Used by the
     * sync WASM mesh path and the streaming path; the federation-override rule
     * itself lives in `resolveRtcFrame` (rtc-frame.ts), shared with
     * `geometry-parallel.ts`.
     */
    private applyPrePassMetadata;
    private collectMeshesViaPrePass;
    /**
     * Collect meshes on main thread using IFC-Lite WASM.
     */
    private collectMeshesMainThread;
    private processStreamingBytes;
    /**
     * Process IFC file with streaming output for progressive rendering
     * Uses native Rust in Tauri, WASM in browser
     * @param buffer IFC file buffer
     * @param entityIndex Optional entity index for priority-based loading
     * @param batchConfig Dynamic batch configuration or fixed batch size
     */
    processStreaming(buffer: Uint8Array, _entityIndex?: Map<number, any>, batchConfig?: number | DynamicBatchConfig, sharedRtcOffset?: {
        x: number;
        y: number;
        z: number;
    }): AsyncGenerator<StreamingGeometryEvent>;
    private processStreamingUnlocked;
    /**
     * Stream geometry directly from a filesystem path in native desktop hosts.
     * This avoids copying very large IFC files through JS and Tauri IPC.
     */
    processStreamingPath(path: string, estimatedBytes?: number, cacheKey?: string): AsyncGenerator<StreamingGeometryEvent>;
    processStreamingCache(cacheKey: string): AsyncGenerator<StreamingGeometryEvent>;
    /**
     * Process IFC file in parallel using Web Workers.
     * Each worker gets its own WASM instance and processes a disjoint slice
     * of the geometry entity list. Batches are yielded as they arrive from
     * any worker, enabling progressive rendering while utilizing multiple cores.
     *
     * @param buffer IFC file buffer
     */
    processParallel(buffer: Uint8Array, sharedRtcOffset?: {
        x: number;
        y: number;
        z: number;
    }, 
    /** Reuse a SAB the caller has already shared with another worker. */
    existingSab?: SharedArrayBuffer, 
    /** Callback fired when the streaming pre-pass exports its entity index. */
    onEntityIndex?: (ids: Uint32Array, starts: Uint32Array, lengths: Uint32Array, oversizedIdCount?: number, // #3395 refused records
    malformedRecordCount?: number) => void, 
    /**
     * Explicit wasm asset URL forwarded to the worker pool. See
     * `ProcessParallelOptions.wasmUrls` in `geometry-parallel.ts` for
     * the full rationale — needed only for bundlers that can't transform
     * `new URL('ifc-lite_bg.wasm', import.meta.url)` inside the worker
     * dist (or deployments that serve wasm from a separate origin).
     * Vite + webpack 5 consumers leave this undefined.
     */
    wasmUrls?: {
        wasm?: string;
    }, 
    /**
     * Explicit geometry-worker count for A/B tuning (the viewer's
     * `?geomWorkers=N` knob). Overrides the cores-tier heuristic but stays
     * clamped to the memory budget. Geometry output is unaffected (workers
     * process disjoint, deterministic element slices). Undefined ⇒ heuristic.
     */
    workerCountOverride?: number, sourceFingerprint?: SharedArrayBuffer, 
    /** Terminates the worker pool and ends the stream (#4884). */
    signal?: AbortSignal, 
    /** Opt in to hung-call recovery; see `ProcessParallelOptions.hungJobTimeoutMs` (#4884). */
    hungJobTimeoutMs?: number, 
    /** See `ProcessParallelOptions.stallPhaseHandle` (#4902). */
    stallPhaseHandle?: StallPhaseHandle): AsyncGenerator<StreamingGeometryEvent>;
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
    processAdaptive(buffer: Uint8Array, options?: {
        sizeThreshold?: number;
        batchSize?: number | DynamicBatchConfig;
        entityIndex?: Map<number, any>;
        /** Shared RTC offset from first federated model (IFC Z-up coords).
         *  Overrides per-model RTC detection for federation alignment. */
        sharedRtcOffset?: {
            x: number;
            y: number;
            z: number;
        };
        /** Reuse a SAB already populated by the caller (parser worker, etc.). */
        existingSab?: SharedArrayBuffer;
        /** Fresh per-load prepass fingerprint cell; optional optimization only. */
        sourceFingerprint?: SharedArrayBuffer;
        /**
         * Callback fired when the streaming pre-pass exports its entity
         * index. Enables a peer worker (e.g. parser) to skip its own scan.
         * Only fires on the parallel-streaming path.
         */
        onEntityIndex?: (ids: Uint32Array, starts: Uint32Array, lengths: Uint32Array, oversizedIdCount?: number, // #3395 refused records
        malformedRecordCount?: number) => void;
        /** Explicit wasm asset URL forwarded to the worker pool.
         * See `processParallel(...).wasmUrls` for rationale. */
        wasmUrls?: {
            wasm?: string;
        };
        /**
         * Explicit geometry-worker count for A/B tuning (viewer `?geomWorkers=N`).
         * Forwarded to the parallel path; clamped to the memory budget there.
         * Geometry output is unaffected by the count.
         */
        workerCountOverride?: number;
        /** Terminates the parallel worker pool; see `ProcessParallelOptions.signal` (#4884). */
        signal?: AbortSignal;
        /** Opt in to hung-call recovery on the parallel path (#4884). */
        hungJobTimeoutMs?: number;
        /** See `ProcessParallelOptions.stallPhaseHandle` (#4902); parallel path only. */
        stallPhaseHandle?: StallPhaseHandle;
    }): AsyncGenerator<StreamingGeometryEvent>;
    /**
     * Enable per-entity geometry fingerprinting on the WASM mesh pass
     * (issue #924). Once on, every `processGeometryBatch` populates
     * `MeshCollection.geometryHashValues`, which `convertMeshCollectionToBatch`
     * attaches to each `MeshData.geometryHash`. RTC-invariant + tolerance-
     * quantized; default tolerance is {@link DEFAULT_GEOM_HASH_TOLERANCE} (1 mm).
     *
     * The same switch also populates `MeshCollection.geometryAabbValues`, which
     * lands on `MeshData.geometryAabb` (#1891) — the absolute world box that lets
     * a consumer tell a move from a reshape instead of reading one changed-hash
     * bit — and `MeshCollection.geometryVolumeValues`, which lands on
     * `MeshData.geometryVolume` (#1993), the proved enclosed volume the diff
     * engine's split/merge detector weighs one element against several. Nothing
     * is computed while this is off.
     *
     * Safe to call before `init()` — the bridge caches the value and replays
     * it on the freshly-built IfcAPI. No-op on the native/desktop path (the
     * Tauri pipeline does not emit hashes yet). Pass `null` to disable.
     */
    enableGeometryHashes(tolerance?: number | null): void;
    /**
     * Select the tessellation detail level for curved geometry (issue #976).
     * Equivalent to the `tessellationQuality` constructor option; `null`
     * restores the engine default (`'medium'` — output identical to the
     * pre-quality pipeline). Applies to geometry processed AFTER the call
     * (set before `process*` — already-emitted meshes are not regenerated).
     *
     * Safe to call before `init()` — the bridge caches the value and replays
     * it on the freshly-built IfcAPI. No-op on the native/desktop path (the
     * Tauri pipeline does not consume the level yet).
     */
    setTessellationQuality(level: TessellationQuality | null): void;
    /** Read back the active tessellation quality (null = engine default). */
    getTessellationQuality(): TessellationQuality | null;
    /**
     * Get the WASM API instance for advanced operations (e.g., entity scanning)
     */
    getApi(): import("@ifc-lite/wasm").IfcAPI | null;
    getLastNativeStats(): PlatformGeometryStats | null;
    /**
     * Parse symbolic representations (Plan, Annotation, FootPrint) from IFC content
     * These are pre-authored 2D curves for architectural drawings (door swings, window cuts, etc.)
     * @param buffer IFC file buffer
     * @returns Collection of symbolic polylines and circles
     */
    parseSymbolicRepresentations(buffer: Uint8Array, frame?: RtcFrame): import('@ifc-lite/wasm').SymbolicRepresentationCollection | null;
    /**
     * Parse IfcAlignment directrix curves into a flat Float32Array of 3D
     * line-list vertices `[x0,y0,z0, x1,y1,z1, …]` in renderer Y-up world space
     * (RTC-subtracted, metres). Rendered as thin lines (not a ribbon mesh) to
     * match IfcGrid / IfcAnnotation. Feed straight to `renderer.setLineOverlay('alignment', …)`.
     * @param buffer IFC file buffer
     * @returns Flat line-list vertices, or null if not initialized
     */
    parseAlignmentLines(buffer: Uint8Array, frame?: RtcFrame): Float32Array | null;
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into a flat Float32Array of 3D line-list
     * vertices `[x0,y0,z0, x1,y1,z1, …]` (one segment per axis) in renderer Y-up
     * world space (RTC-subtracted, metres) — the same frame the streamed meshes
     * render in, so grids overlay the model by construction (issue #945). Feed to
     * `setLineOverlay('grid', …)`, NOT `'annotation'` (it expands bounds, #967).
     * @param buffer IFC file buffer
     * @returns Flat line-list vertices, or null if not initialized
     */
    parseGridLines(buffer: Uint8Array, frame?: RtcFrame): Float32Array | null;
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into structured per-axis data (tag +
     * endpoints) in renderer Y-up world space (RTC-subtracted, metres). Use when
     * you also need the axis tags to render grid bubbles / labels (issue #945).
     *
     * Returns plain {@link GridAxis} objects (the underlying zero-copy WASM
     * collection is consumed internally), or null if not initialized.
     * @param buffer IFC file buffer
     */
    parseGridAxes(buffer: Uint8Array, frame?: RtcFrame): GridAxis[] | null;
    /** IFC Z-up swept-disk curves in metres; omitted IDs select all, empty IDs none; null until init. */
    extractSweptDiskDescriptions(buffer: Uint8Array, ids?: Uint32Array): SweptDiskDescriptions | null;
    /** Exact extrusion sources in file units and world-metre uses; omitted IDs select all, empty IDs none; null until init. */
    extractExtrusionDefinitions(buffer: Uint8Array, ids?: Uint32Array): ExtrusionDefinitions | null;
    /** Extract IfcExtrudedAreaSolid profiles and transforms for 2D projection.
     * `modelIndex` is the federation index; null until initialized. */
    extractProfiles(buffer: Uint8Array, modelIndex?: number): import('@ifc-lite/wasm').ProfileCollection | null;
    /** Rust domain exporters return bytes to avoid V8 string-size limits; decode
     * text with TextDecoder. They return null before init(). `isolated`:
     * undefined selects all; an empty array hides every mesh. Keep distinct. */
    exportObj(buffer: Uint8Array, includeNormals?: boolean, hidden?: Uint32Array, isolated?: Uint32Array | undefined): Uint8Array | null;
    /**
     * Export render geometry as a binary GLB. Fails closed: a model whose visible
     * mesh set is empty throws the typed `NO_RENDER_GEOMETRY` error (match with
     * `isNoRenderGeometryError`) instead of returning a valid but empty GLB.
     */
    exportGlb(buffer: Uint8Array, includeMetadata?: boolean, hidden?: Uint32Array, isolated?: Uint32Array | undefined, hiddenTypesCsv?: string, lit?: boolean, emissive?: boolean): Uint8Array | null;
    /**
     * Run geometry extraction on `buffer` and return its typed CSG / opening
     * diagnostics (the `GeometryDiagnostics` contract), or `undefined` when nothing
     * diagnostic-worthy happened or the bridge is not initialized. The meshes are
     * discarded - this is the diagnostics-only surface for the CLI / SDK.
     */
    diagnoseGeometry(buffer: Uint8Array): import('./diagnostics.js').GeometryDiagnostics | undefined;
    exportCsv(buffer: Uint8Array, mode?: 'entities' | 'properties' | 'quantities' | 'spatial', delimiter?: string, includeProperties?: boolean): Uint8Array | null;
    exportJson(buffer: Uint8Array, pretty?: boolean, includeProperties?: boolean, includeQuantities?: boolean): Uint8Array | null;
    exportJsonld(buffer: Uint8Array, context?: string, includeProperties?: boolean, includeQuantities?: boolean, pretty?: boolean, included?: Uint32Array | undefined): Uint8Array | null;
    /** Canonical Rust plan; unsupported platforms refuse explicitly. */
    planMapConversionNormalization(buffer: Uint8Array): string;
    exportStep(buffer: Uint8Array, schema?: string, included?: Uint32Array | undefined, mutationsJson?: string): Uint8Array | null;
    exportIfcx(buffer: Uint8Array, onlyKnownProperties?: boolean, pretty?: boolean): Uint8Array | null;
    /** Export OpenUSD (`.usda` ASCII) — a real Z-up USD stage (geometry-backed). */
    exportUsd(buffer: Uint8Array): Uint8Array | null;
    /** Merge several IFC models (raw byte buffers) into one STEP/IFC UTF-8 byte buffer. */
    exportMerged(buffers: Uint8Array[], schema?: string): Uint8Array | null;
    /**
     * Assemble a GLB from already-produced meshes (no re-meshing) — the viewer path.
     * Flattens `MeshData[]` into the wasm binding's parallel arrays. The caller passes
     * exactly the meshes it wants emitted (its own visibility filtering). `lit` emits
     * standard PBR materials that shade from normals; `false` ⇒ flat
     * `KHR_materials_unlit` (the historical look — #1321). `emissive` self-illuminates
     * each material at its base colour (core glTF `emissiveFactor`) so renderers with
     * no ambient/IBL — Google Earth — don't render it near-black (#1427).
     */
    exportGlbFromMeshes(meshes: MeshData[], includeMetadata?: boolean, lit?: boolean, emissive?: boolean): Uint8Array | null;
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
    simplifyMeshes(meshes: MeshData[], levels: ReadonlyMap<number, number>, options?: {
        originShift?: {
            x: number;
            y: number;
            z: number;
        };
        unitScale?: number;
    }): SimplifyMeshesResult | null;
    /**
     * Build a Google-Earth-ready KMZ from already-produced meshes (no re-meshing) —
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
    exportKmzFromMeshes(meshes: MeshData[], latitude: number, longitude: number, altitude: number, xAxisAbscissa: number | undefined, xAxisOrdinate: number | undefined, name?: string, altitudeMode?: KmzAltitudeMode): Uint8Array | null;
    /** Export the `IfcSpace` volumes in `buffer` as Honeybee HBJSON. Null if not initialized. */
    exportHbjson(buffer: Uint8Array, name: string): Uint8Array | null;
    /** Like {@link exportHbjson}; also returns `HbjsonStats`. Null if not initialized. */
    exportHbjsonWithStats(buffer: Uint8Array, name: string): {
        content: Uint8Array;
        stats: HbjsonStats;
    } | null;
    /**
     * Export the `IfcSpace` volumes in `buffer` as a Dragonfly DFJSON string
     * (Ladybug Tools energy model — extruded `Room2D` plates). Returns null if
     * not initialized.
     *
     * WASM path only, deliberately: like {@link exportHbjson} and the other
     * analytic readers here (`extractProfiles`, `parseGridLines`,
     * `parseSymbolicRepresentations`, …) this reads `this.bridge` and so returns
     * null under `isNative`. That is not an oversight specific to DFJSON —
     * `IPlatformBridge` declares no energy export at all, and the native path
     * needs a Tauri host (`isTauri()` requires `window.__TAURI_INTERNALS__`),
     * which no longer ships: the desktop app is decommissioned and the repo
     * carries no `src-tauri`. Giving DFJSON a native route alone would single out
     * one of eight methods for a constraint the whole family shares.
     *
     * @param buffer IFC file buffer
     * @param name Model identifier / display name
     */
    exportDfjson(buffer: Uint8Array, name: string): string | null;
    /**
     * Cleanup resources: frees the underlying WASM `IfcAPI` handle
     * deterministically (AGENTS.md "Free every WASM handle deterministically").
     * `IfcLiteBridge.dispose()` also frees whatever the pre-pass / batch caches
     * were still holding on the handle (see the poisoned-mutex recovery note
     * on the Rust `IfcAPI` struct) — meshes and pre-pass results are already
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
    dispose(): void;
    /**
     * `using processor = new GeometryProcessor(...)` support (TS 5.2+ /
     * ES2022 target): frees the WASM handle deterministically at scope exit.
     */
    [Symbol.dispose](): void;
}
//# sourceMappingURL=index.d.ts.map