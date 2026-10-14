/**
 * Format-neutral spatial-reference and placement primitives.
 *
 * A source adapter records what its format actually declares in a
 * {@link ModelSpatialReference}.  The resolver only compares those recorded
 * values; it never guesses a CRS from a coordinate magnitude or display name.
 * Geometry stays in its authored frame.  A {@link SpatialPlacement} is a
 * derived f64 transform and may be replaced whenever the federation anchor
 * changes without accumulating a second transform into vertices.
 */
export type SpatialReferenceConfidence = 'verified' | 'declared' | 'assumed' | 'unknown';
export type SpatialAxisDirection = 'east' | 'west' | 'north' | 'south' | 'up' | 'down';
export type SpatialRefusal = 'missing-horizontal-crs' | 'crs-mismatch' | 'vertical-crs-mismatch' | 'vertical-crs-unknown' | 'operation-unavailable' | 'required-grid-unavailable' | 'invalid-axis-or-unit' | 'non-invertible-transform' | 'manual-placement-required';
/** A canonical CRS identifier supplied by a source adapter, not a display label. */
export interface SpatialCrs {
    /** e.g. `EPSG:2056`; adapters must not populate this by heuristic. */
    readonly id: string;
    /** Source-native authority/code/WKT retained for diagnostics and export. */
    readonly provenance?: Readonly<Record<string, string>>;
}
/** The native source coordinate units and axes before federation placement. */
export interface SourceCoordinateFrame {
    /** Unit scale for source horizontal coordinates, in metres. */
    readonly horizontalUnitToMetres: number;
    /** Unit scale for source elevations, in metres. */
    readonly verticalUnitToMetres: number;
    /** Native source coordinate order/direction, recorded without normalizing it away. */
    readonly axes: readonly [SpatialAxisDirection, SpatialAxisDirection, SpatialAxisDirection];
}
/**
 * A format adapter's local-engineering → projected-map operation.  The
 * operation is deliberately expressed structurally rather than as IFC types;
 * an IFC adapter may fill it from IfcMapConversion, while LandXML or a scan
 * adapter can state a different operation or leave it absent.
 */
export interface LocalProjectedOperation {
    readonly kind: 'local-projected-affine';
    readonly eastings: number;
    readonly northings: number;
    readonly orthogonalHeight: number;
    /** Direction of the source X axis in projected East/North coordinates. */
    readonly xAxisAbscissa: number;
    readonly xAxisOrdinate: number;
    /** Effective per-axis scale from source metres to projected metres. */
    readonly scaleX: number;
    readonly scaleY: number;
    readonly scaleZ: number;
}
export interface ModelSpatialReference {
    readonly source: SourceCoordinateFrame;
    readonly horizontal?: SpatialCrs;
    readonly vertical?: SpatialCrs;
    readonly localToProjected?: LocalProjectedOperation;
    readonly confidence: SpatialReferenceConfidence;
    /** Lossless, source-format-owned metadata; geometry never interprets it. */
    readonly sourceMetadata?: Readonly<Record<string, string | number | boolean>>;
}
/** An affine transform in renderer Y-up metres, evaluated in f64. */
export interface SpatialAffineTransform {
    readonly m00: number;
    readonly m01: number;
    readonly m02: number;
    readonly tx: number;
    readonly m10: number;
    readonly m11: number;
    readonly m12: number;
    readonly ty: number;
    readonly m20: number;
    readonly m21: number;
    readonly m22: number;
    readonly tz: number;
}
export interface SpatialPlacement {
    readonly status: 'same-crs' | 'identity';
    readonly sourceToFederation: SpatialAffineTransform;
    /** Immutable source/target references from which this placement was derived. */
    readonly source: ModelSpatialReference;
    readonly target: ModelSpatialReference;
}
export type SpatialPlacementResult = {
    ok: true;
    placement: SpatialPlacement;
} | {
    ok: false;
    refusal: SpatialRefusal;
};
/** Current source-frame origin removed from authored source coordinates. */
export interface SpatialFrameOffset {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}
export interface ResolveSpatialPlacementOptions {
    sourceFrameOffset?: SpatialFrameOffset;
    targetFrameOffset?: SpatialFrameOffset;
    /**
     * The default is fail-closed.  Existing formats that genuinely cannot carry
     * a vertical CRS may opt in explicitly while retaining an `assumed` result
     * at their adapter boundary; absence is never silently considered a match.
     */
    unknownVertical?: 'refuse' | 'assume-compatible';
}
/** Apply a spatial affine transform without narrowing the result. */
export declare function applySpatialPlacement(transform: SpatialAffineTransform, x: number, y: number, z: number): readonly [number, number, number];
/** Map a source-native point to projected East/North/height in f64. */
export declare function localViewerToProjected(reference: ModelSpatialReference, point: readonly [number, number, number], frameOffset?: SpatialFrameOffset): readonly [number, number, number] | null;
/** Map projected East/North/height to a source-native point in f64. */
export declare function projectedToLocalViewer(reference: ModelSpatialReference, point: readonly [number, number, number], frameOffset?: SpatialFrameOffset): readonly [number, number, number] | null;
/**
 * Resolve a same-horizontal-CRS source placement into a target's renderer
 * frame. Cross-CRS transforms require an explicit operation provider and are
 * intentionally refused here rather than guessed from matching display names.
 */
export declare function resolveSpatialPlacement(source: ModelSpatialReference, target: ModelSpatialReference, options?: ResolveSpatialPlacementOptions): SpatialPlacementResult;
//# sourceMappingURL=spatial-reference.d.ts.map