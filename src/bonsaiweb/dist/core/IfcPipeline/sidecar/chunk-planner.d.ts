import { type SidecarData } from "./types.js";
/** Matches ChunkPlanner.h WGPU_CHUNK_VERTEX_BYTES_LIMIT. */
export declare const WGPU_CHUNK_VERTEX_BYTES_LIMIT: number;
export declare function sortMeshIdsByMorton(meshCount: number, meshCentroidX: Float32Array | number[], meshCentroidY: Float32Array | number[], meshCentroidZ: Float32Array | number[], meshInstanceCount: Uint32Array | number[]): number[];
export declare function greedyPackChunks(sortedMeshIds: readonly number[], meshVertexCount: readonly number[], vertexStrideBytes: number, chunkVertexBytesLimit: number): number[][];
/** Reorder geometry/instances to Morton chunk order (SidecarLayout.cpp). */
export declare function reorderSidecarByMorton(data: SidecarData): SidecarData;
//# sourceMappingURL=chunk-planner.d.ts.map