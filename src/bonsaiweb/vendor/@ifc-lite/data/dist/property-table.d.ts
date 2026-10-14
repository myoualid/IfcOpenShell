/**
 * Property table - columnar storage for property values
 * Optimized for filtering and aggregation
 */
import type { StringTable } from './string-table.js';
import { PropertyValueType } from './types.js';
export interface PropertySet {
    name: string;
    globalId: string;
    properties: Property[];
}
export interface Property {
    name: string;
    type: PropertyValueType;
    value: PropertyValue;
    /** Candidate values of a multi-valued (enumerated / bounded / list / table) property — IDS facet checks pass when ANY matches (#1766). Absent for single values. */ values?: string[];
    /** Symbol of the property's own explicit `Unit`; an unresolvable unit reference is `#<id>` (#4833). Absent when the value is in the project's unit assignment. */
    unit?: string;
    /** Scale of the explicit `unit` to its SI base (`mm` → `1e-3`), only when it resolved; `unit` without it means "a unit we could not read": neither convertible nor project-unit. */
    unitSiScale?: number;
    /** Raw IFC measure value type (e.g. "IFCVOLUMETRICFLOWRATEMEASURE") that resolves the file's declared display unit (#1573). Absent when the value type has no measure semantics. */
    dataType?: string;
    /** `IfcPropertyTableValue`: columns differ in type by design, so no single `dataType` (#5224). */ dataTypeMixed?: true;
    /** Subtype of a non-single value; rules read a list/enumerated/table `values` member by member (#5475). */ structure?: 'enumerated' | 'bounded' | 'list' | 'table' | 'reference' | 'complex';
}
export type PropertyValue = string | number | boolean | null | PropertyValue[];
export interface PropertyTable {
    readonly count: number;
    entityId: Uint32Array;
    psetName: Uint32Array;
    psetGlobalId: Uint32Array;
    propName: Uint32Array;
    propType: Uint8Array;
    valueString: Uint32Array;
    valueReal: Float64Array;
    valueInt: Int32Array;
    valueBool: Uint8Array;
    unitId: Int32Array;
    entityIndex: Map<number, number[]>;
    psetIndex: Map<number, number[]>;
    propIndex: Map<number, number[]>;
    getForEntity(expressId: number): PropertySet[];
    getPropertyValue(expressId: number, psetName: string, propName: string): PropertyValue | null;
    /**
     * Find entity ids whose property `propName` satisfies `operator`/`value`.
     * When `psetName` is given, only matches within that property set (a
     * same-named property in another pset does not match).
     */
    findByProperty(propName: string, operator: string, value: PropertyValue, psetName?: string): number[];
}
export declare class PropertyTableBuilder {
    private strings;
    private rows;
    constructor(strings: StringTable);
    add(row: PropertyRow): void;
    build(): PropertyTable;
}
/**
 * Plain-data column representation of a `PropertyTable`. The three lookup
 * indices (entity/pset/prop → row indices) are intentionally absent — they
 * are derived from the parallel arrays in `propertyTableFromColumns`.
 */
export interface PropertyTableColumns {
    count: number;
    entityId: Uint32Array;
    psetName: Uint32Array;
    psetGlobalId: Uint32Array;
    propName: Uint32Array;
    propType: Uint8Array;
    valueString: Uint32Array;
    valueReal: Float64Array;
    valueInt: Int32Array;
    valueBool: Uint8Array;
    unitId: Int32Array;
}
/** Rebuild a live `PropertyTable` (closures + indices) from column data. */
export declare function propertyTableFromColumns(columns: PropertyTableColumns, strings: StringTable): PropertyTable;
/** Extract column data from a `PropertyTable` for transport. */
export declare function propertyTableToColumns(table: PropertyTable): PropertyTableColumns;
interface PropertyRow {
    entityId: number;
    psetName: string;
    psetGlobalId: string;
    propName: string;
    propType: PropertyValueType;
    value: PropertyValue;
    unitId?: number;
}
/** @internal test seam — reset the once-per-process list-parse warning latch. */
export declare function __resetListParseWarningLatch(): void;
/**
 * Compare a stored property value against a filter value. The single
 * definition of `whereProperty` / `findByProperty` semantics: same-type only
 * (no coercion, so `'60' = 60` is false), `null` on either side never matches
 * (including `!=`), `==` aliases `=`, and `contains` / `startsWith` are
 * string-only. Every *store-level* property filter routes through here — the
 * indexed table, the on-demand fallback in `@ifc-lite/query`, the
 * cache-restored and server-converted tables — so the same query cannot answer
 * differently on different stores.
 *
 * Deliberately NOT routed through here: `ifc-lite query --where`
 * (`packages/cli/src/commands/query.ts`). Its values arrive from argv as
 * strings, so it coerces (`String(a) === String(b)`, `Number(a) > Number(b)`)
 * and normalises IFC booleans (`.T.`/`'true'`); it also adds an `exists`
 * operator and is first-match rather than any-match. Same-type-only semantics
 * would make every numeric CLI filter match nothing, so unifying it is a
 * behaviour change for CLI users and out of scope here.
 */
export declare function comparePropertyValues(propValue: PropertyValue, operator: string, value: PropertyValue): boolean;
export {};
//# sourceMappingURL=property-table.d.ts.map