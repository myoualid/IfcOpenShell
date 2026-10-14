/**
 * Where `entities-ifc4.ts` (C# `SchemaInfo`) disagrees with the IFC4 EXPRESS
 * schema (#5204). Applied by `./entities-ifc4-express.ts`.
 *
 * DO NOT EDIT - regenerate with
 *   node scripts/generate-ifc4-express-corrections.mjs
 */
/** Rows with attributes that IFC4 EXPRESS does not declare: dropped. */
export declare const IFC4_UNDECLARED_ENTITIES: ReadonlySet<string>;
/** Declared rows whose attributes, parent or abstractness differ from EXPRESS. */
export declare const IFC4_EXPRESS_OVERRIDES: Readonly<Record<string, {
    readonly attributes?: readonly string[];
    readonly parent?: string;
    readonly abstract?: boolean;
}>>;
//# sourceMappingURL=ifc4-express-corrections.d.ts.map