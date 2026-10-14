/**
 * Name-based UUID, version 5: the same `namespace` + `name` always yields the
 * same lowercase 8-4-4-4-12 UUID. Compose with `uuidToIfcGuid` for a
 * deterministic IFC GlobalId.
 */
export declare function uuidV5(namespace: string, name: string): string;
//# sourceMappingURL=uuid-v5.d.ts.map