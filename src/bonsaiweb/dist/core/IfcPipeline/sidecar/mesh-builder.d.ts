import type { Mesh } from 'ifcopenshell';
import { type SidecarData, type SidecarElementMetadata } from "./types.js";
export interface BuildSidecarOptions {
    modelId?: number;
}
/**
 * Incremental mesh-group collector for IFCAPI {@link Mesh} tessellation.
 * Call {@link appendMesh} per iterator result, then {@link build}.
 */
export declare class SidecarMeshAccumulator {
    private readonly meshGroups;
    /** Append one IFCAPI {@link Mesh} from {@link GeomIterator}. */
    appendMesh(mesh: Mesh, elementMetadata?: ReadonlyMap<number, SidecarElementMetadata>): void;
    get uniqueMeshCount(): number;
    build(elementMetadata: ReadonlyMap<number, SidecarElementMetadata>, options?: BuildSidecarOptions): SidecarData;
}
/** Build in-memory sidecar data from IFCAPI meshes. */
export declare function buildSidecarFromMeshes(meshes: readonly Mesh[], elementMetadata: ReadonlyMap<number, SidecarElementMetadata>, options?: BuildSidecarOptions): SidecarData;
export interface MeshUploadInstance {
    objectId: number;
    elementId: number;
    transform: Float64Array;
    colorOverrideRgba8: number;
}
export interface MeshUploadBundle {
    localMeshId: number;
    vertices: Float32Array;
    indices: Uint32Array;
    instances: MeshUploadInstance[];
}
export type MeshUploadDelta = {
    kind: "mesh";
    localMeshId: number;
    vertices: Float32Array;
    indices: Uint32Array;
    instance: MeshUploadInstance;
} | {
    kind: "instance";
    localMeshId: number;
    instance: MeshUploadInstance;
};
/** Incremental mesh/instance deltas for direct viewer upload during tessellation. */
export declare class StreamingMeshUploadState {
    private readonly accumulator;
    private readonly stream;
    get uniqueMeshCount(): number;
    appendMesh(mesh: Mesh, elementMetadata?: ReadonlyMap<number, SidecarElementMetadata>): MeshUploadDelta[];
    build(elementMetadata: ReadonlyMap<number, SidecarElementMetadata>, options?: BuildSidecarOptions): SidecarData;
}
/** Build direct-load mesh/instance chunks for IfcViewerWeb from IFCAPI meshes. */
export declare function buildMeshUploadBundlesFromMeshes(meshes: readonly Mesh[], elementMetadata: ReadonlyMap<number, SidecarElementMetadata>): MeshUploadBundle[];
//# sourceMappingURL=mesh-builder.d.ts.map