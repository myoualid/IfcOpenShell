/**
 * Coordinate Handler - handles large coordinate systems by shifting to origin
 *
 * AEC models often use real-world coordinates (UTM, survey coordinates) with
 * values like X: 500,000m, Y: 5,000,000m. This causes float precision issues.
 *
 * Solution: Shift model to local origin (centroid) while preserving original
 * coordinates for export/queries.
 */
import type { MeshData } from './types.js';
import type { AABB, CoordinateInfo, Vec3 } from './coordinate-types.js';
import { type RtcFrame } from './rtc-frame.js';
export type { AABB, CoordinateInfo, Vec3 } from './coordinate-types.js';
/**
 * The "normal coordinate" ceiling, in metres: 10 km, a generous campus/site.
 *
 * Two separate rules are keyed off it, and they must stay the same number:
 * `CoordinateHandler` uses it as the validation threshold once WASM RTC has
 * already shifted the model, and the viewer uses it as a per-vertex corruption
 * filter when computing bounds to fit the camera to (a vertex further than this
 * from its local origin is unshifted or garbage, and would blow the fit box out
 * so the model renders as a speck).
 *
 * Exported because the viewer used to carry three unlinked copies of the
 * literal (`localParsingUtils`, `viewportUtils`, `useGeometryStreaming`), two of
 * them documented as "matches CoordinateHandler's NORMAL_COORD_THRESHOLD" with
 * nothing enforcing it. Raising all three to 250 km left the entire viewer suite
 * (5751 tests) green, so the agreement was prose only. Import this rather than
 * writing `10000` again.
 *
 * Until #4611 the class below read a private `THRESHOLD = 10000` instead, and
 * the viewer's map-absolute radius held a third copy. Both now read this one.
 */
export declare const NORMAL_COORD_THRESHOLD_M = 10000;
export declare class CoordinateHandler {
    private originShift;
    private readonly MAX_REASONABLE_COORD;
    private accumulatedBounds;
    private shiftCalculated;
    private boundsRecoveryFallbackCount;
    private wasmRtcApplied;
    private fastBoundsEligible;
    private activeThreshold;
    private appliedWasmRtcOffset;
    private wasmRtcFrame;
    private lengthUnitScale;
    /**
     * Check if a coordinate value is reasonable (not corrupted garbage)
     */
    private isReasonableValue;
    /**
     * #5210: the fast path samples without the per-vertex filter, so its
     * per-batch result is checked once instead. A bound outside
     * MAX_REASONABLE_COORD (or non-finite) means a sampled vertex was garbage;
     * only a batch empty on EVERY axis is clean (a one-axis NaN is not empty).
     */
    private isBoundsPoisoned;
    /**
     * Calculate bounding box from all meshes (filtering out corrupted values)
     * @param meshes - Meshes to calculate bounds from
     * @param maxCoord - Optional max coordinate threshold (default: MAX_REASONABLE_COORD).
     *   NOTE: Not applied on the established sampling path (see below).
     */
    calculateBounds(meshes: MeshData[], maxCoord?: number): AABB;
    /**
     * Fast bounds calculation using vertex sampling.
     * Used after the initial coordinate-frame decision validates sampling.
     * Samples first and last vertex of each mesh instead of scanning all vertices.
     * For 208K meshes this is ~416K vertex checks vs 63.5M = ~150x faster.
     * Accuracy is excellent because meshes are localized objects.
     */
    private calculateBoundsFast;
    /**
     * Check if coordinate shift is needed
     */
    needsShift(bounds: AABB): boolean;
    /**
     * Calculate centroid (center point) from bounds
     */
    calculateCentroid(bounds: AABB): Vec3;
    /**
     * Shift positions in-place by subtracting origin shift
     * Corrupted values are set to 0 (center of shifted coordinate system)
     * @param positions - Position array to modify
     * @param shift - Origin shift to subtract
     * @param threshold - Optional threshold for valid coordinates (defaults to MAX_REASONABLE_COORD)
     */
    shiftPositions(positions: Float32Array, shift: Vec3, threshold?: number): void;
    /**
     * Shift bounds by subtracting origin shift
     */
    shiftBounds(bounds: AABB, shift: Vec3): AABB;
    /**
     * Process meshes: detect large coordinates and shift if needed
     */
    processMeshes(meshes: MeshData[]): CoordinateInfo;
    /**
     * World→render metadata for a returned {@link CoordinateInfo}: the
     * length-unit scale and the RTC offset the WASM mesh path actually
     * subtracted (see {@link setWasmMetadata}). `wasmRtcOffset` is attached
     * only when a shift was actually applied, so `wasmRtcOffset !== undefined`
     * keeps meaning "geometry re-based" for downstream federation / cache /
     * georeference consumers. The batch `processMeshes` path used to DROP
     * this metadata (only the incremental path attached it), so every sync
     * `process()` consumer read the re-based bounds as if they were absolute
     * — losing the site offset that georeferencing math needs (#2526).
     */
    private wasmMetadataProps;
    /**
     * Convert local (shifted) coordinates back to world coordinates
     */
    toWorldCoordinates(localPos: Vec3): Vec3;
    /**
     * Convert world coordinates to local (shifted) coordinates
     */
    toLocalCoordinates(worldPos: Vec3): Vec3;
    /**
     * Get current origin shift
     */
    getOriginShift(): Vec3;
    /**
     * Process a batch using authoritative WASM metadata when available.
     *
     * Native buffer streaming and adaptive native processing have no pre-pass
     * decision and retain the legacy first-vertex vote. WASM callers set their
     * authoritative frame first through `setWasmMetadata`.
     */
    processMeshesIncremental(batch: MeshData[]): void;
    /**
     * Fast incremental path for trusted native batches.
     *
     * Desktop native streaming already emits site-local coordinates, so the JS
     * layer does not need to re-run RTC detection, outlier filtering, or
     * position shifting for every vertex. We only need lightweight bounds
     * accumulation so the viewport can fit the camera while streaming.
     */
    processTrustedMeshesIncremental(batch: MeshData[]): void;
    /**
     * Get current coordinate info (for incremental updates)
     */
    getCurrentCoordinateInfo(): CoordinateInfo | null;
    /**
     * Get final coordinate info after incremental processing
     */
    getFinalCoordinateInfo(): CoordinateInfo;
    /**
     * Record the world→render metadata the WASM pre-pass resolved for this
     * model (issue #945): the length-unit scale and the RTC offset the mesh
     * path actually subtracted. Pass `rtcOffset: null` when no shift was
     * applied. Surfaced on the returned {@link CoordinateInfo} so external
     * viewers can map externally-resolved geometry into the render frame.
     * Exact provenance is strict. For compatibility, a legacy two-argument
     * call with a non-finite offset remains non-throwing but publishes no
     * `wasmRtcFrame`.
     */
    setWasmMetadata(lengthUnitScale: number | undefined, rtcOffset: Vec3 | null, exactFrame?: RtcFrame): void;
    /**
     * Reset incremental state (for new file)
     */
    reset(): void;
}
//# sourceMappingURL=coordinate-handler.d.ts.map