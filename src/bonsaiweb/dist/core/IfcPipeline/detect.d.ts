/** Detected input format for the format router. */
export type InputFormat = "ifc-spf" | "ifcview" | "rdbview" | "unknown";
/**
 * Detect format from filename and leading bytes.
 * Extension is a hint; magic bytes take precedence when they disagree.
 */
export declare function detectFormat(bytes: Uint8Array, filename: string): InputFormat;
export declare function formatLabel(format: InputFormat): string;
//# sourceMappingURL=detect.d.ts.map