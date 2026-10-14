/** One worker's shard-resolved styled-item slice (`resolveStyledItemsShard`). */
export interface StylesSlice {
    orphanIds: Uint32Array;
    orphanColors: Float32Array;
    geomIds: Uint32Array;
    geomColors: Float32Array;
    /** #5582 `[metallic, roughness]` per geometry id; absent from an older wasm. */
    geomFinishes?: Float32Array;
    error?: string;
}
/** The merged columns `finalizePrepassStyles` consumes. */
export interface MergedShardStyles {
    orphanIds: Uint32Array;
    orphanColors: Float32Array;
    geomIds: Uint32Array;
    geomColors: Float32Array;
    /** Two floats per `geomIds` entry, NaN where a slice carried no finish. */
    geomFinishes: Float32Array;
}
/**
 * Merge the shard-resolved style maps IN SLICE ORDER with first-wins per id,
 * reproducing the serial resolver's file-order precedence. A geometry id's
 * finish comes from the same slice as its colour, so the winner's colour and
 * finish can never come from two different styled items.
 */
export declare function mergeShardStyleSlices(slices: readonly (StylesSlice | null)[]): MergedShardStyles;
//# sourceMappingURL=shard-style-merge.d.ts.map