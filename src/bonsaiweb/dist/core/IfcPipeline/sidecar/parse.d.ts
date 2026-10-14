import { type SidecarElementInfo } from "./types.js";
export declare class SidecarReadError extends Error {
    constructor(message: string);
}
/** Sidecar schema version the IfcViewerWeb WASM build accepts via `viewer_load_sidecar`. */
export declare const VIEWER_SIDECAR_VERSION: 18;
export interface SidecarHeaderSummary {
    magic: number;
    version: number;
    endian: number;
    byteLength: number;
}
/** Read element metadata from a viewer `.ifcview` sidecar. */
export declare function readSidecarElementMetadata(bytes: Uint8Array): SidecarElementInfo[];
export declare function readSidecarHeader(bytes: Uint8Array): SidecarHeaderSummary;
/** Quick header check before handing bytes to IfcViewerWeb. */
export declare function assertSidecarHeader(bytes: Uint8Array): void;
/** Structural parse — validates compressed metadata frames. */
export declare function validateSidecarBytes(bytes: Uint8Array): void;
export declare function formatSidecarHeader(bytes: Uint8Array): string;
//# sourceMappingURL=parse.d.ts.map