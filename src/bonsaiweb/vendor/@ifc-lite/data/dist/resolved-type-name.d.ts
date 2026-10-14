/**
 * `getTypeName` answers the literal string `'Unknown'`, not `null`/
 * `undefined`, for a row it can't resolve — so `getTypeName(id) || fallback`
 * never falls back: `'Unknown'` is truthy (#4933). Use this wherever an
 * unresolved id should defer to another source, or become `undefined`.
 */
import type { EntityTable } from './entity-table.js';
export declare function resolvedTypeName(entities: Pick<EntityTable, 'getTypeName'>, expressId: number): string | undefined;
//# sourceMappingURL=resolved-type-name.d.ts.map