import { type InitOptions } from '@ioai/wasm-zstd';
/** Desktop offline bake level (SidecarCache.cpp). */
export declare const SIDECAR_ZSTD_LEVEL = 19;
/** Interactive web bake — same frame format, much faster compression. */
export declare const SIDECAR_ZSTD_WEB_LEVEL = 3;
/**
 * Provide the wasm-zstd WASM asset URL before the first compress call.
 * Required in browsers — call this once at startup, e.g.:
 *   configureCompressor({ wasmUrl: './node_modules/@ioai/wasm-zstd/dist/wasm-zstd.wasm' })
 */
export declare function configureCompressor(options: InitOptions): void;
/** Compress one zstd frame (sidecar blocks and per-chunk geometry). */
export declare function compressSidecarBlock(raw: Uint8Array, level?: number): Promise<Uint8Array>;
/** Preload wasm-zstd so the first IFC tessellation does not pay init latency. */
export declare function warmSidecarCompressor(): void;
//# sourceMappingURL=compress.d.ts.map