/** Optional ABI additions preserve the real staged older-WASM byte-taking contract. */
export interface SourcePrepassApi {
    scanEntityIndexShardFromSource?: (start: number, end: number) => ShardColumns;
    resolveStyledItemsShardFromSource?: (spans: Uint32Array) => ShardStyles;
    finalizePrepassStylesFromSource?: (...args: FinalizeStyleArgs) => Record<string, unknown>;
}
export interface ShardColumns {
    ids: Uint32Array;
    starts: Uint32Array;
    lengths: Uint32Array;
    classes: Uint8Array;
    handoff: number;
    oversizedIdStarts?: Uint32Array;
    malformedStart?: number;
}
export interface ShardStyles {
    orphanIds: Uint32Array;
    orphanColors: Float32Array;
    geomIds: Uint32Array;
    geomColors: Float32Array;
    /** #5582 `[metallic, roughness]` per geometry id (NaN = unauthored); older wasm omits it. */
    geomFinishes?: Float32Array;
}
/** The byte-taking prepass-assist entry points, plus the optional #5582 stash
 *  that feeds `finalizePrepassStyles`'s `styleFinishes` (absent on older wasm). */
export interface BytePrepassApi {
    resolveStyledItemsShard(data: Uint8Array, spans: Uint32Array): ShardStyles;
    finalizePrepassStyles(data: Uint8Array, ...args: FinalizeStyleArgs): Record<string, unknown>;
    setPrepassGeometryFinishes?: (geomIds: Uint32Array, geomFinishes: Float32Array) => void;
}
export type FinalizeStyleArgs = [
    orphanIds: Uint32Array,
    orphanColors: Float32Array,
    geomIds: Uint32Array,
    geomColors: Float32Array,
    colourMapSpans: Uint32Array,
    materialDefSpans: Uint32Array,
    relMaterialSpans: Uint32Array,
    voidSpans: Uint32Array,
    fillsSpans: Uint32Array,
    aggregateSpans: Uint32Array,
    planeAngleToRadians: number
];
/** A missing/foreign token never authorizes reuse, even for equal-size sources.
 * SAB wrappers differ after postMessage, so object identity cannot prove this. */
export declare function canReuseWorkerSource(installed: string | undefined, requested: string | undefined): boolean;
//# sourceMappingURL=worker-prepass-source.d.ts.map