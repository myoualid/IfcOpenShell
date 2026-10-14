import type { KmzAltitudeMode, TessellationQuality } from './types.js';
import type { RtcFrame } from './rtc-frame.js';
import type { HbjsonStats } from './hbjson-stats.js';
import type { GeometryDiagnostics } from './diagnostics.js';
import type { ExtrusionDefinitions, SweptDiskDescriptions } from './analytic-descriptions.js';
import { IfcAPI, SymbolicRepresentationCollection, SymbolicPolyline, SymbolicCircle, ProfileCollection, ProfileEntryJs, GridAxisCollection, GridAxisJs } from '@ifc-lite/wasm';
export type { SymbolicRepresentationCollection, SymbolicPolyline, SymbolicCircle, ProfileCollection, ProfileEntryJs, GridAxisCollection, GridAxisJs, };
export declare class IfcLiteBridge {
    private ifcApi;
    private initialized;
    /**
     * When true, the WASM mesh emitters drop `IfcBuildingElementPart`
     * meshes whose parent wall is sliceable (Revit-style multilayer
     * walls). Layer colour info is preserved on the parent solid. The
     * flag is forwarded to the underlying IfcAPI on `init` and on every
     * `setMergeLayers` call; consumers can still read it back via the
     * getter for telemetry / UI badges.
     */
    private mergeLayers;
    /**
     * Per-entity geometry-hash tolerance in metres, or `null` when
     * fingerprinting is off (the default — zero overhead). When set, the
     * WASM mesh pass emits an RTC-invariant `geometryHashValues` array used
     * by the model-diff / compare feature (issue #924). Cached here and
     * forwarded to the IfcAPI on `init` + every `setComputeGeometryHashes`
     * call, mirroring the `mergeLayers` replay pattern.
     */
    private geometryHashTolerance;
    /**
     * Tessellation detail level (issue #976), or `null` for the engine
     * default (`'medium'`, byte-for-byte identical to the pre-quality
     * pipeline). Cached here and forwarded to the IfcAPI on `init` + every
     * `setTessellationQuality` call, mirroring the `mergeLayers` replay
     * pattern.
     */
    private tessellationQuality;
    /**
     * Tier-independent small-cut skip (#1286). When true, the WASM mesh pass drops
     * tiny `IfcBooleanResult` detail cuts (steel copes/notches) WITHOUT lowering
     * the tessellation tier, so curves keep full density. Cached here and forwarded
     * to the IfcAPI on `init` + every `setSkipSmallCuts` call, mirroring the
     * `mergeLayers` replay pattern. Default false ⇒ every cut runs.
     */
    private skipSmallCuts;
    private isWasmRuntimeError;
    /** After a runtime trap, drop this bridge's potentially wedged IfcAPI and
     * its per-load caches behind mutexes (#1898). The caller still gets the
     * original error; a later init() builds a fresh handle. Do not latch a
     * realm-wide failure: that previously bricked unrelated consumers even
     * while their already-initialized bridges continued working. */
    private recordWasmRuntimeTrap;
    /**
     * Free the WASM handle if one exists, best-effort, then drop the JS-side
     * reference either way. `free()` runs Rust code — if the runtime just
     * trapped (or is what's trapping), `free()` itself can throw or trap
     * again, so any failure here is logged (never rethrown) and we fall back
     * to just nulling the reference via `reset()`. This never throws: callers
     * rely on that so a secondary `free()` failure can never replace/mask
     * whatever error the caller is already unwinding with.
     */
    private disposeBestEffort;
    /**
     * Initialize IFC-Lite WASM
     * The WASM binary is automatically resolved from the same location as the JS module
     */
    init(): Promise<void>;
    /**
     * Reset the JS wrapper state.
     * This does not reload wasm-bindgen's module singleton after a fatal WASM panic.
     */
    reset(): void;
    /**
     * Free the underlying WASM `IfcAPI` handle deterministically (AGENTS.md
     * "Free every WASM handle deterministically"). `clearPrePassCache` only
     * drops the per-load caches held *inside* the handle; the handle itself
     * (and everything still cached on it — see the poisoned-mutex recovery
     * note in `IfcAPI`) is only released here, via wasm-bindgen's generated
     * `free()`, when the whole bridge is being torn down.
     *
     * Idempotent and safe to call more than once, before `init()`, or after
     * a fatal WASM runtime error already nulled the handle: a missing handle
     * is a no-op. The reference is nulled immediately after freeing (via
     * `reset()`), so a repeat call can never double-free the same
     * wasm-bindgen pointer.
     */
    dispose(): void;
    /**
     * `using bridge = new IfcLiteBridge()` support (TS 5.2+ / ES2022 target):
     * frees the WASM handle deterministically at scope exit.
     */
    [Symbol.dispose](): void;
    /**
     * Parse IFC content and return symbolic representations (Plan, Annotation, FootPrint)
     * These are pre-authored 2D curves for architectural drawings
     */
    parseSymbolicRepresentations(content: string, frame?: RtcFrame): SymbolicRepresentationCollection;
    /**
     * Parse IfcAlignment directrix curves into a flat Float32Array of 3D
     * line-list vertices `[x0,y0,z0, x1,y1,z1, …]` in renderer Y-up world space
     * (RTC-subtracted, metres). Feed straight to `renderer.setLineOverlay('alignment', …)`.
     * Empty when the file has no alignments.
     */
    parseAlignmentLines(content: string, frame?: RtcFrame): Float32Array;
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into a flat Float32Array of 3D line-list
     * vertices `[x0,y0,z0, x1,y1,z1, …]` (one segment per axis) in renderer Y-up
     * world space (RTC-subtracted, metres) — the same frame the streamed meshes
     * render in, so grids overlay the model by construction (issue #945). Feed to
     * `setLineOverlay('grid', …)`, NOT `'annotation'` (it expands bounds, #967).
     * Empty when the file has no grids.
     */
    parseGridLines(content: string, frame?: RtcFrame): Float32Array;
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into structured per-axis data
     * (`{ gridId, axisId, tag, start, end }`) in renderer Y-up world space
     * (RTC-subtracted, metres). Use this when you also need the axis tags to
     * render grid bubbles / labels. See issue #945.
     */
    parseGridAxes(content: string, frame?: RtcFrame): GridAxisCollection;
    /**
     * Extract raw profile polygons from all IfcExtrudedAreaSolid building elements.
     *
     * Returns profile outlines + placement transforms for clean 2D projection
     * without the tessellation artifacts that EdgeExtractor produces.
     *
     * @param content    Raw IFC file text.
     * @param modelIndex Federation model index (use 0 for single-model files).
     */
    extractProfiles(content: string, modelIndex?: number): ProfileCollection;
    /** Exact authored swept-disk definitions and measurements in IFC world metres. */
    extractSweptDiskDescriptions(content: Uint8Array, ids?: Uint32Array): SweptDiskDescriptions;
    /** Exact authored extrusion sources and their world-space product occurrences. */
    extractExtrusionDefinitions(content: Uint8Array, ids?: Uint32Array): ExtrusionDefinitions;
    /**
     * Export the render geometry in `content` as a Wavefront OBJ string.
     * `isolated`: `undefined` ⇒ no filter; empty `Uint32Array` ⇒ active but matching nothing.
     */
    exportObj(content: Uint8Array, includeNormals?: boolean, hidden?: Uint32Array, isolated?: Uint32Array | undefined): Uint8Array;
    /**
     * Run geometry extraction on the raw IFC `content` (`Uint8Array`) and return ONLY
     * its typed CSG / opening diagnostics (the `GeometryDiagnostics` contract), or
     * `undefined` when nothing diagnostic-worthy happened. The produced meshes are
     * dropped. Takes bytes (not a string) so there is no input-size cap.
     */
    diagnoseGeometry(content: Uint8Array): GeometryDiagnostics | undefined;
    /**
     * Export the render geometry in `content` as a binary glTF (GLB). `emissive`
     * self-illuminates each material for renderers without ambient/IBL (#1427).
     * `isolated`: `undefined` ⇒ no filter; empty `Uint32Array` ⇒ active but
     * matching nothing, i.e. hide every mesh — don't collapse the two (#4328).
     */
    exportGlb(content: Uint8Array, includeMetadata?: boolean, hidden?: Uint32Array, isolated?: Uint32Array | undefined, hiddenTypesCsv?: string, lit?: boolean, emissive?: boolean): Uint8Array;
    /**
     * Export tabular CSV. `mode` ∈ {`'entities'`, `'properties'`, `'quantities'`};
     * empty `delimiter` ⇒ `,`; `includeProperties` adds flattened `Pset_Prop` columns.
     */
    exportCsv(content: Uint8Array, mode?: 'entities' | 'properties' | 'quantities' | 'spatial', delimiter?: string, includeProperties?: boolean): Uint8Array;
    /** Export structured JSON (array of entity objects with typed property values). */
    exportJson(content: Uint8Array, pretty?: boolean, includeProperties?: boolean, includeQuantities?: boolean): Uint8Array;
    /** Plan coordinate compatibility patches; all domain math remains in Rust. */
    planMapConversionNormalization(content: Uint8Array): string;
    /**
     * Re-serialize the model in `content` to a STEP/IFC string (P1: base
     * re-serialization + reference-closed subset). Empty `schema` preserves the source;
     * `included` distinguishes no filter (`undefined`) from an active empty filter (#4659).
     */
    exportStep(content: Uint8Array, schema?: string, included?: Uint32Array | undefined, mutationsJson?: string): Uint8Array;
    /** Merge several IFC models into one STEP/IFC string (flat bytes + per-model lengths). */
    exportMerged(concatenated: Uint8Array, lengths: Uint32Array, schema?: string): Uint8Array;
    /** Export IFC5/IFCX (USD-style node graph). */
    exportIfcx(content: Uint8Array, onlyKnownProperties?: boolean, pretty?: boolean): Uint8Array;
    /** Export OpenUSD (`.usda` ASCII) — a real Z-up USD stage (geometry-backed). */
    exportUsd(content: Uint8Array): Uint8Array;
    /**
     * Export JSON-LD (`@graph` of `ifc:` nodes). Empty `context` ⇒ buildingSMART IFC4 OWL.
     * `included` distinguishes no filter (`undefined`) from an active empty filter and
     * otherwise applies an express-id allowlist like the OBJ/glTF/STEP exporters (#4659).
     */
    exportJsonld(content: Uint8Array, context?: string, includeProperties?: boolean, includeQuantities?: boolean, pretty?: boolean, included?: Uint32Array | undefined): Uint8Array;
    /**
     * Assemble a GLB from already-produced meshes (flattened parallel arrays) — no
     * re-meshing. Used by the viewer, which already holds the meshes on the GPU.
     */
    exportGlbFromMeshes(positions: Float32Array, normals: Float32Array, indices: Uint32Array, vertexCounts: Uint32Array, indexCounts: Uint32Array, colors: Float32Array, origins: Float64Array, expressIds: Uint32Array, includeMetadata: boolean, lit?: boolean, emissive?: boolean): Uint8Array;
    /**
     * Demesher: simplify already-produced element meshes (flattened parallel
     * arrays, one record per MeshData entry) at per-element levels 1-5. Returns
     * the wasm `SimplifiedMeshes` result object (render meshes in the boundary
     * Y-up convention + IFC-local file-unit geometry per element).
     */
    simplifyMeshes(expressIds: Uint32Array, levels: Uint8Array, positions: Float32Array, normals: Float32Array, indices: Uint32Array, vertexCounts: Uint32Array, indexCounts: Uint32Array, origins: Float64Array, localToWorld: Float64Array, localToWorldPresent: Uint8Array, rtcX: number, rtcY: number, rtcZ: number, unitScale: number, yUp: boolean): import("@ifc-lite/wasm").SimplifiedMeshes;
    /**
     * Build a Google-Earth-ready KMZ directly from already-produced meshes (flattened
     * parallel arrays). The model is embedded as COLLADA (`model.dae`) — the only
     * `<Model>` format Google Earth loads — with emission-lit, double-sided materials
     * (#1427). `xAxisAbscissa`/`xAxisOrdinate` are the `IfcMapConversion` grid-north
     * components (pass `undefined` for heading 0). `altitudeMode` selects the KML
     * vertical placement (`'clampToGround'` default rests on the terrain and ignores
     * `altitude`; `'absolute'` places the origin at `altitude` metres MSL).
     */
    exportKmzFromMeshes(positions: Float32Array, normals: Float32Array, indices: Uint32Array, vertexCounts: Uint32Array, indexCounts: Uint32Array, colors: Float32Array, origins: Float64Array, latitude: number, longitude: number, altitude: number, xAxisAbscissa: number | undefined, xAxisOrdinate: number | undefined, name: string, altitudeMode?: KmzAltitudeMode): Uint8Array;
    /** HBJSON (Honeybee) export; see `energy-export-bridge.ts` for the contract. */
    exportHbjson(content: Uint8Array, name: string): Uint8Array;
    /** Like {@link exportHbjson}; also returns `HbjsonStats` coverage counts (see `energy-export-bridge.ts`). */
    exportHbjsonWithStats(content: Uint8Array, name: string): {
        content: Uint8Array;
        stats: HbjsonStats;
    };
    /** DFJSON (Dragonfly) export; see `energy-export-bridge.ts` for the contract. */
    exportDfjson(content: Uint8Array, name: string): string;
    /**
     * Shared wrapper for the domain-format exporters: init guard + structured error
     * logging + fatal-wasm-error marking, mirroring the other bridge entry points.
     */
    private runExport;
    /**
     * Get IFC-Lite API instance
     */
    getApi(): IfcAPI;
    /**
     * Check if initialized
     */
    isInitialized(): boolean;
    /**
     * Get version
     */
    getVersion(): string;
    /**
     * Enable / disable Revit-style multilayer-wall merging (issue #540).
     * Safe to call before `init()` — the value is cached and re-applied
     * on the freshly-constructed IfcAPI.
     */
    setMergeLayers(enabled: boolean): void;
    /** Read back the merge-layers flag for UI surfaces. */
    getMergeLayers(): boolean;
    /**
     * Forward the cached `mergeLayers` flag to the underlying IfcAPI.
     * Until the Rust agent regenerates the WASM `.d.ts` to add this
     * method, we route through a narrow typed wrapper so the codebase
     * doesn't need `as any` / `@ts-ignore`. If the method is missing
     * (older WASM build), we log and continue — the safe default.
     */
    private applyMergeLayers;
    /**
     * Enable / disable per-entity geometry fingerprinting (issue #924).
     * Pass a positive tolerance in metres to enable; `null` disables.
     * Safe to call before `init()` — the value is cached and re-applied on
     * the freshly-constructed IfcAPI.
     */
    setComputeGeometryHashes(tolerance: number | null): void;
    /** Read back the active geometry-hash tolerance (null = disabled). */
    getComputeGeometryHashes(): number | null;
    /**
     * Forward the cached geometry-hash tolerance to the underlying IfcAPI.
     * Guards against an older WASM build that predates the binding (the
     * artifact is rebuilt in CI) so the flag degrades to a no-op rather
     * than throwing — same defensive shape as `applyMergeLayers`.
     */
    private applyComputeGeometryHashes;
    /**
     * Select the tessellation detail level for curved geometry (issue #976).
     * `null` restores the engine default (`'medium'` — output identical to the
     * pre-quality pipeline). Safe to call before `init()` — the value is cached
     * and re-applied on the freshly-constructed IfcAPI. Applies to meshes
     * produced AFTER the call; already-emitted geometry is not regenerated.
     */
    setTessellationQuality(level: TessellationQuality | null): void;
    /** Read back the active tessellation quality (null = engine default). */
    getTessellationQuality(): TessellationQuality | null;
    /**
     * Forward the cached tessellation quality to the underlying IfcAPI.
     * Guards against an older WASM build that predates the binding so the
     * level degrades to a no-op (default density) rather than throwing —
     * same defensive shape as `applyMergeLayers`.
     */
    private applyTessellationQuality;
    /**
     * Toggle the tier-independent small-cut skip (issue #1286). Safe to call
     * before `init()` — the value is cached and re-applied on the freshly
     * constructed IfcAPI. Applies to meshes produced AFTER the call.
     */
    setSkipSmallCuts(on: boolean): void;
    /** Read back the active small-cut skip flag. */
    getSkipSmallCuts(): boolean;
    /**
     * Forward the cached small-cut skip flag to the underlying IfcAPI. Guards
     * against an older WASM build that predates the binding so the flag degrades
     * to a no-op (every cut runs) rather than throwing — same defensive shape as
     * `applyTessellationQuality`.
     */
    private applySkipSmallCuts;
}
//# sourceMappingURL=ifc-lite-bridge.d.ts.map