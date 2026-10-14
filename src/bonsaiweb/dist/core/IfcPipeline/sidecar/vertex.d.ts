/** Pack normalized RGBA into a uint32 matching GeometryStreamer::packRGBA8 (little-endian [r,g,b,a]). */
export declare function packRgba8(r: number, g: number, b: number, a?: number): number;
/** Pack a 0xRRGGBB hex color with optional alpha for WASM vertex colors. */
export declare function rgbColor(rgb: number, a?: number): number;
/** Extract 0xRRGGBB for color pickers from a packed rgba8 value. */
export declare function rgba8ToPickerHex(rgba8: number): number;
/** Merge picker hex + alpha back into packed rgba8. */
export declare function pickerHexToRgba8(hex: number, alpha: number): number;
export declare function rgba8FromFloats(rgba: readonly [number, number, number, number]): number;
/** Write packed RGBA into the streamer vertex color slot without float reinterpretation loss. */
export declare function writeColorFloatSlot(out: Float32Array, floatIndex: number, rgba: readonly [number, number, number, number]): void;
/** Read RGBA8 bytes from a streamer vertex color slot (0–255). */
export declare function readColorFloatSlot(out: Float32Array, floatIndex: number): [number, number, number, number];
/** Meyer et al. octahedral normal encode (matches ifcviewer2 VertexQuantization.h). */
export declare function octEncodeNormal(nx: number, ny: number, nz: number): [number, number];
export declare function quantizeSidecarVertex(position: readonly [number, number, number], normal: readonly [number, number, number], rgba: readonly [number, number, number, number], aabbMin: readonly [number, number, number], extentRecip: readonly [number, number, number], out: Uint8Array, byteOffset: number): void;
/** Dequantize one 12-byte sidecar vertex into position + normal (world-local mesh coords). */
export declare function dequantSidecarVertex(vertices: Uint8Array, byteOffset: number, aabbMin: readonly [number, number, number], aabbMax: readonly [number, number, number], positions: Float32Array, normals: Float32Array, vertexIndex: number): void;
/** Read RGBA8 color from vertex bytes (0–1). */
export declare function readSidecarVertexColor(vertices: Uint8Array, byteOffset: number): [number, number, number, number];
//# sourceMappingURL=vertex.d.ts.map