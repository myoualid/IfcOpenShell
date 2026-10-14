/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
/**
 * Coordinate transform utilities and batch-conversion helpers.
 *
 * Pure functions that convert WASM mesh/instanced-geometry collections
 * into plain MeshData arrays, compute streaming batch sizes, and merge
 * building rotation into coordinate info.
 */
import { attachCanonicalMeshMetadata } from './canonical-mesh-metadata.js';
import { readSpecularMaterial } from './mesh-specular.js';
import { extractGeometryFingerprints, } from './geometry-fingerprints.js';
// ── Batch-size heuristics ──
/**
 * Return a fixed or heuristic batch size for streaming, given the file
 * buffer and the caller-supplied config.
 */
export function getStreamingBatchSize(buffer, batchConfig) {
    if (typeof batchConfig === 'number') {
        return batchConfig;
    }
    const fileSizeMB = batchConfig.fileSizeMB
        ? batchConfig.fileSizeMB
        : buffer.length / (1024 * 1024);
    return fileSizeMB < 10 ? 100
        : fileSizeMB < 50 ? 200
            : fileSizeMB < 100 ? 300
                : fileSizeMB < 300 ? 500
                    : fileSizeMB < 500 ? 1500
                        : 3000;
}
// ── WASM collection → MeshData[] conversion ──
/**
 * Convert a WASM MeshCollection into a plain MeshData array, freeing
 * each mesh and the collection itself.
 */
export function convertMeshCollectionToBatch(collection) {
    const batch = [];
    try {
        // Per-entity geometry hashes + world boxes — only populated when hashing
        // was enabled via `IfcAPI.setComputeGeometryHashes` (issues #924 / #1891);
        // otherwise the parallel arrays are empty and this Map stays empty (zero
        // overhead). Read inside the try so `collection.free()` in the finally
        // still runs if extraction throws.
        const geometryFingerprints = extractGeometryFingerprints(collection);
        for (let i = 0; i < collection.length; i++) {
            const mesh = collection.get(i);
            if (!mesh)
                continue;
            try {
                // Optional SurfaceColour for the GLB exporter's "Shading" mode.
                // Mirrors the copy in IfcLiteMeshCollector — absent when the file
                // didn't author a distinct DiffuseColour (the common case).
                const shadingArray = mesh.shadingColor;
                const shadingColor = shadingArray && shadingArray.length === 4
                    ? [shadingArray[0], shadingArray[1], shadingArray[2], shadingArray[3]]
                    : undefined;
                // Read each WASM copy-to-JS getter once; indexing the getter
                // directly would copy a fresh Float32Array out of WASM per access.
                const color = mesh.color;
                const fingerprint = geometryFingerprints.get(mesh.expressId);
                // Per-element local-frame origin (world = origin + position); [0,0,0] or
                // absent getter (older bundle) → absolute positions.
                const originArr = mesh.origin;
                const origin = originArr && originArr.length === 3 && (originArr[0] || originArr[1] || originArr[2])
                    ? [originArr[0], originArr[1], originArr[2]]
                    : undefined;
                // #3199: the two DISJOINT source ids. Read ONCE each, like `origin`
                // above -- every access crosses the wasm boundary and copies.
                const sourceGeometryItemId = mesh.geometryItemId;
                const sourceMaterialId = mesh.materialId;
                // Local (pre-placement) AABB + placement transform (issue #1474);
                // absent on older bundles (no getter) or when not captured (e.g. an
                // instancing template).
                const localBoundsArr = mesh.localBounds;
                const localBounds = localBoundsArr && localBoundsArr.length === 6
                    ? {
                        min: [localBoundsArr[0], localBoundsArr[1], localBoundsArr[2]],
                        max: [localBoundsArr[3], localBoundsArr[4], localBoundsArr[5]],
                    }
                    : undefined;
                const localToWorldArr = mesh.localToWorld;
                const localToWorld = localToWorldArr && localToWorldArr.length === 16 ? Array.from(localToWorldArr) : undefined;
                const material = readSpecularMaterial(mesh); // #5582
                const meshData = {
                    expressId: mesh.expressId,
                    ifcType: mesh.ifcType,
                    positions: mesh.positions,
                    normals: mesh.normals,
                    indices: mesh.indices,
                    color: [color[0], color[1], color[2], color[3]],
                    ...(shadingColor ? { shadingColor } : {}),
                    ...(origin ? { origin } : {}),
                    ...(localBounds ? { localBounds } : {}),
                    ...(localToWorld ? { localToWorld } : {}),
                    // #957 follow-up: carry the Model/Types geometry class so the viewer's
                    // view-mode filter can show/hide type-library geometry.
                    geometryClass: mesh.geometryClass ?? 0,
                    // #3199: the representation item this piece came from, or the
                    // material layer it slices. DISJOINT -- the wasm getters return
                    // `undefined` for whichever does not apply, and spreading only the
                    // defined one keeps them from both landing on the object. Older wasm
                    // bundles lack both getters, so both spread to nothing.
                    ...(sourceGeometryItemId !== undefined ? { geometryItemId: sourceGeometryItemId } : {}),
                    ...(sourceMaterialId !== undefined ? { materialId: sourceMaterialId } : {}),
                    ...(material ? { material } : {}),
                };
                // #961: copy the Rust-decoded surface texture + per-vertex UVs (the
                // getters return empty for the ~all untextured meshes). The browser
                // only uploads `rgba` to a GPU texture — no image decoding in JS.
                if (mesh.hasTexture) {
                    meshData.uvs = mesh.uvs;
                    meshData.texture = {
                        rgba: mesh.textureRgba,
                        width: mesh.textureWidth,
                        height: mesh.textureHeight,
                        repeatS: mesh.textureRepeatS,
                        repeatT: mesh.textureRepeatT,
                    };
                }
                else if (mesh.textureUrl) {
                    // #1781: external image reference (`IfcImageTexture`) — carry the
                    // lightweight ref; the viewer resolves it against the `.ifcZIP`
                    // sibling images and decodes once per textureId.
                    meshData.uvs = mesh.uvs;
                    meshData.textureRef = {
                        textureId: mesh.textureId,
                        url: mesh.textureUrl,
                        repeatS: mesh.textureRepeatS,
                        repeatT: mesh.textureRepeatT,
                    };
                }
                attachCanonicalMeshMetadata(meshData, fingerprint);
                batch.push(meshData);
            }
            finally {
                mesh.free();
            }
        }
    }
    finally {
        collection.free();
    }
    return batch;
}
// ── Coordinate-info helpers ──
/**
 * Merge an optional building rotation value into a CoordinateInfo object.
 */
export function withBuildingRotation(coordinateInfo, buildingRotation) {
    return buildingRotation !== undefined
        ? { ...coordinateInfo, buildingRotation }
        : coordinateInfo;
}
//# sourceMappingURL=geometry-coordinate.js.map