/**
 * Entity table - columnar storage for IFC entities
 * Uses TypedArrays for cache-efficient bulk operations
 */
import type { StringTable } from './string-table.js';
import { IfcTypeEnum } from './types.js';
export interface EntityTable {
    readonly count: number;
    expressId: Uint32Array;
    typeEnum: Uint16Array;
    globalId: Uint32Array;
    name: Uint32Array;
    description: Uint32Array;
    objectType: Uint32Array;
    flags: Uint8Array;
    containedInStorey: Int32Array;
    definedByType: Int32Array;
    geometryIndex: Int32Array;
    /** Interned raw IFC type names, for the `getTypeName` fallback. Optional:
     *  absent (older cache reads, server hydration) means enum-only display. */
    rawTypeName?: Uint32Array;
    typeRanges: Map<IfcTypeEnum, {
        start: number;
        end: number;
    }>;
    getGlobalId(expressId: number): string;
    getName(expressId: number): string;
    /** Like {@link getName}, but `undefined` for a genuinely ABSENT `Name`
     *  (STEP `$`) instead of folding it into `''`. `getName` keeps doing that
     *  fold — display callers want it — so selector matching (#4930) uses
     *  this one instead. */
    getNameOrUndefined(expressId: number): string | undefined;
    getDescription(expressId: number): string;
    getObjectType(expressId: number): string;
    getTypeName(expressId: number): string;
    /** The class the file actually declares, vs {@link getTypeName}'s GROUPING
     *  answer. Optional; read via `exactTypeName()` in `exact-type-name.ts`. */
    getExactTypeName?(expressId: number): string;
    /** Element Tag, '' when absent. Optional: server-parsed stores only (#1765). */
    getTag?(expressId: number): string;
    /** PredefinedType token, '' when absent. Optional, same provenance as {@link getTag}. */
    getPredefinedType?(expressId: number): string;
    hasGeometry(expressId: number): boolean;
    getByType(type: IfcTypeEnum): number[];
    /** Get IfcTypeEnum for an expressId using internal index. Returns IfcTypeEnum.Unknown if not found. */
    getTypeEnum(expressId: number): IfcTypeEnum;
    /** Override the displayed class (additive; original columnar type intact).
     *  `null` clears it. Does NOT re-bucket `getByType`/`typeIndices`. */
    setTypeOverride(expressId: number, typeName: string | null): void;
    /** Get expressId by IFC GlobalId string (22-char GUID). Returns -1 if not found. */
    getExpressIdByGlobalId(globalId: string): number;
}
export declare class EntityTableBuilder {
    private count;
    private strings;
    expressId: Uint32Array;
    typeEnum: Uint16Array;
    globalId: Uint32Array;
    name: Uint32Array;
    description: Uint32Array;
    objectType: Uint32Array;
    flags: Uint8Array;
    containedInStorey: Int32Array;
    definedByType: Int32Array;
    geometryIndex: Int32Array;
    /** Raw type name string index (for fallback display of unknown types) */
    rawTypeName: Uint32Array;
    private typeStarts;
    /** Last row index seen per type. `typeRanges` is a SPAN [firstRow,
     *  lastRow+1], not a count — IFC streams interleave types freely. */
    private typeEnds;
    constructor(capacity: number, strings: StringTable);
    add(expressId: number, type: string, globalId: string, name: string | undefined, description: string, objectType: string, hasGeometry?: boolean, isType?: boolean): void;
    build(): EntityTable;
}
/**
 * Plain-data column representation of an `EntityTable`.
 *
 * Holds only typed arrays + a small `typeRanges` map (used for cache
 * serialization). Crucially has no closures, so it can be structured-cloned
 * across worker boundaries with the underlying buffers in the transfer list.
 *
 * `rawTypeName` carries the interned-string index for the raw IFC type so
 * `getTypeName()` can fall back when the type isn't in the generated enum.
 */
export interface EntityTableColumns {
    count: number;
    expressId: Uint32Array;
    typeEnum: Uint16Array;
    globalId: Uint32Array;
    name: Uint32Array;
    description: Uint32Array;
    objectType: Uint32Array;
    flags: Uint8Array;
    containedInStorey: Int32Array;
    definedByType: Int32Array;
    geometryIndex: Int32Array;
    rawTypeName?: Uint32Array;
    typeRanges?: Map<IfcTypeEnum, {
        start: number;
        end: number;
    }>;
}
/**
 * Build a live `EntityTable` (with closures) from raw columnar data and a
 * `StringTable`. Mirrors the closure block previously inlined in
 * `EntityTableBuilder.build()` so worker transports and cache loaders share
 * one source of truth.
 */
export declare function entityTableFromColumns(columns: EntityTableColumns, strings: StringTable): EntityTable;
/**
 * Extract the column buffers (no closures) from an `EntityTable`. Used by
 * the parser worker → main transport path and any other consumer that
 * needs to hand the table to a different realm.
 *
 * Returned typed arrays alias the same `ArrayBuffer`s as the source table
 * — when used in a `postMessage` transfer list those buffers detach.
 */
export declare function entityTableToColumns(table: EntityTable): EntityTableColumns;
//# sourceMappingURL=entity-table.d.ts.map