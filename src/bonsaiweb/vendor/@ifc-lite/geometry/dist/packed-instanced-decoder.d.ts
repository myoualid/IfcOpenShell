/** `"IFNS"` little-endian — must match `INSTANCED_MAGIC` in wire.rs. */
export declare const INSTANCED_SHARD_MAGIC = 1229344339;
/** The HIGHEST version the Rust encoder writes — for a record carrying the
 *  trailing itemId; must match `INSTANCED_VERSION` in wire.rs. The encoder still
 *  writes 1 for a base-record shard. Neither is a ceiling on what this decoder
 *  reads — see the versioning note above. */
export declare const INSTANCED_SHARD_VERSION = 2;
/** A unique geometry decoded from an instanced shard (uploaded once). */
export interface DecodedInstancedTemplate {
    positions: Float32Array;
    normals: Float32Array;
    indices: Uint32Array;
    /** Per-template local origin (f64); world vertex = transform · (origin + position). */
    origin: [number, number, number];
}
/** One occurrence of a decoded template. */
export interface DecodedInstance {
    templateIndex: number;
    entityId: number;
    /** RGBA in 0–1. */
    color: [number, number, number, number];
    /** Row-major mat4 mapping the template's world geometry onto this occurrence. */
    transform: Float32Array;
    /** The `IfcRepresentationItem` this occurrence's geometry was tessellated
     *  from, so a host can drill from a rendered instanced piece back to the
     *  entity in the IFC source. Undefined when the shard's stride declares no
     *  trailing item-id field (a v1 shard, or a model whose producer named no
     *  item at all) and when this record's own id is the `0` sentinel. */
    itemId?: number;
    /** IFC-authored metallic / roughness (#5984), the same finish a flat mesh
     *  carries as `MeshData.material`. Undefined where unauthored and on a shard
     *  whose stride stops short of trailing field 2. `0` is a value. */
    metallic?: number;
    roughness?: number;
}
/** A decoded instanced shard. */
export interface DecodedInstancedShard {
    templates: DecodedInstancedTemplate[];
    instances: DecodedInstance[];
    /** Whether the declared instance stride reaches the trailing itemId field.
     *  REQUIRED rather than optional on purpose: it is what a consumer keys the
     *  per-occurrence itemId allocation off (`prepareInstancedRender`), and an
     *  omitted flag would read as "no ids" and silently drop them — the absence-
     *  looks-like-success shape this whole change is about. The encoder derives
     *  it from the data, so `false` means no occurrence in the shard names an
     *  item, not merely that this build cannot see them. */
    carriesItemIds: boolean;
    /** Whether the stride reaches trailing field 2, the finish (#5984). Optional
     *  so a shard built by hand before it existed still type-checks; the decoder
     *  always sets it. */
    carriesFinishes?: boolean;
}
/** Whether a payload's leading magic marks it as an instanced ("IFNS") shard. */
export declare function isInstancedShard(payload: unknown): boolean;
/**
 * Decode an instanced ("IFNS") geometry shard. Throws on bad magic/version or a
 * truncated buffer.
 */
export declare function decodeInstancedShard(payload: unknown): DecodedInstancedShard;
//# sourceMappingURL=packed-instanced-decoder.d.ts.map