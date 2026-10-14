/** Concatenate byte chunks without spread (avoids stack overflow on large models). */
export declare function concatByteChunks(chunks: readonly Uint8Array[]): Uint8Array;
/** Growable byte buffer for sidecar metadata blocks (small; no spread on append). */
export declare class SidecarByteBuilder {
    private readonly chunks;
    private totalBytes;
    append(bytes: Uint8Array): void;
    appendU32(value: number): void;
    appendF64(value: number): void;
    byteLength(): number;
    toUint8Array(): Uint8Array;
}
//# sourceMappingURL=byte-builder.d.ts.map