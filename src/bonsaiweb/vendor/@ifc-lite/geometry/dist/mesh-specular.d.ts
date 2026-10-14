/**
 * Shared by the two WASM `MeshCollection` → `MeshData[]` converters
 * (`geometry.worker.ts`, `geometry-coordinate.ts`, #5582): read the
 * IFC-authored metallic/roughness getters and shape them into
 * {@link MeshData.material}, or `undefined` when neither field is present
 * (an older wasm bundle, or the file authored no specular evidence).
 */
export declare function readSpecularMaterial(mesh: {
    metallic?: number;
    roughness?: number;
}): {
    metallic?: number;
    roughness?: number;
} | undefined;
//# sourceMappingURL=mesh-specular.d.ts.map