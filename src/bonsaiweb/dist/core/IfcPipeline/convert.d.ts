import type { IfcFile } from 'ifcopenshell';
import { type OperationProgress } from 'ifcopenshell';
/** Geometry kernel / library used during IFC tessellation. */
export declare const DEFAULT_GEOMETRY_LIBRARY: "opencascade";
/** IFC product types excluded from sidecar tessellation. */
export declare const GEOMETRY_EXCLUDED_TYPES: readonly ["IfcAnnotation", "IfcOpeningElement"];
/** Options for IFC → `.ifcview` conversion. */
export interface ConvertOptions {
    /** Geometry kernel plugin id (`opencascade`, `passthrough`, `manifold`, …). */
    geometryLibrary?: string;
    /** Number of native geometry iterator threads. */
    numThreads?: number;
    /** Viewer model id written into instance/element records. Defaults to `1`. */
    modelId?: number;
    /** Abort between geometry elements. */
    signal?: AbortSignal;
    /** Progress while parsing / tessellating / serializing. */
    onProgress?(progress: OperationProgress): void;
}
/** Result of converting IFC geometry to `.ifcview` bytes. */
export interface ConvertResult {
    /** Serialized viewer-native `.ifcview` sidecar. */
    sidecarBytes: Uint8Array;
    /** Unique deduplicated mesh count written into the sidecar. */
    meshCount: number;
    /** Product count discovered while building element metadata. */
    productCount: number;
}
/**
 * Tessellate an opened {@link IfcFile} and serialize a viewer `.ifcview` sidecar.
 *
 * Requires a prior {@link init} so geometry plugins can load.
 */
export declare function convert(file: IfcFile, options?: ConvertOptions): Promise<ConvertResult>;
/**
 * Open IFC bytes, tessellate, and return `.ifcview` bytes.
 * Does not dispose the temporary file until conversion finishes.
 */
export declare function convertBytes(bytes: Uint8Array | ArrayBuffer, filename?: string, options?: ConvertOptions): Promise<ConvertResult>;
//# sourceMappingURL=convert.d.ts.map