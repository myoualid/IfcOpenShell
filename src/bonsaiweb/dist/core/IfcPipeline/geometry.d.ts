/**
 * Keep peak WASM geometry memory bounded. Large IFCs keep the full parse tree
 * resident, so each tessellation batch must stay small.
 */
export declare function geometryBatchSize(ifcByteLength: number): number;
/**
 * Geometry dedup key for instancing.
 *
 * Desktop ifcviewer2 keys on IfcGeom representation id (`geom.id()`).
 * WASM bulk geometry does not expose that yet, so we fingerprint local
 * positions + indices + material until the sidecar / stream path does.
 */
export declare function meshFingerprint(positions: Float32Array, indices: Int32Array, materialKey: string): string;
export declare function materialKeyFromRgba(rgba: readonly number[]): string;
//# sourceMappingURL=geometry.d.ts.map