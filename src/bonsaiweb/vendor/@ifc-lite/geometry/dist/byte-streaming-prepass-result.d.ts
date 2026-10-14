export interface ByteStreamingPrePassResult {
    jobs: Uint32Array;
    totalJobs: number;
    unitScale: number;
    rtcOffset?: Float64Array;
    needsShift: boolean;
    buildingRotation?: number | null;
    voidKeys: Uint32Array;
    voidCounts: Uint32Array;
    voidValues: Uint32Array;
    styleIds: Uint32Array;
    styleColors: Uint8Array;
    /** #5582 `[metallic, roughness]` per style id, NaN when unauthored.
     *  Absent from an older wasm; install via `setStyleFinishes`. */
    styleFinishes?: Float32Array;
    /** Prepass-resolved plane-angle→radians scale (additive wire field). */
    planeAngleToRadians?: number;
    /** #407/#913 §2.3 per-element material colour lists (flat encoding). */
    materialElementIds?: Uint32Array;
    materialColorCounts?: Uint32Array;
    materialColors?: Uint8Array;
}
//# sourceMappingURL=byte-streaming-prepass-result.d.ts.map