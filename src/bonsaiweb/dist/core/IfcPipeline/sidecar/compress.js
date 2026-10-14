import { compress, init } from 'https://cdn.jsdelivr.net/npm/@ioai/wasm-zstd@latest/dist/index.js';
/** Desktop offline bake level (SidecarCache.cpp). */
export const SIDECAR_ZSTD_LEVEL = 19;
/** Interactive web bake — same frame format, much faster compression. */
export const SIDECAR_ZSTD_WEB_LEVEL = 3;
let configuredInit = null;
let initPromise = null;
/**
 * Provide the wasm-zstd WASM asset URL before the first compress call.
 * Required in browsers — call this once at startup, e.g.:
 *   configureCompressor({ wasmUrl: 'https://cdn.jsdelivr.net/npm/@ioai/wasm-zstd@latest/dist/wasm-zstd.wasm' })
 */
export function configureCompressor(options) {
    configuredInit = options;
    initPromise = null;
}
async function ensureZstdReady() {
    if (!initPromise) {
        initPromise = (async () => {
            if (configuredInit) {
                await init(configuredInit);
                return;
            }
            throw new Error('IfcPipeline compressor needs wasm-zstd assets. Call configureCompressor({ wasmUrl }) ' +
                'with the URL of wasm-zstd.wasm before the first IFC conversion.');
        })();
    }
    await initPromise;
}
/** Compress one zstd frame (sidecar blocks and per-chunk geometry). */
export async function compressSidecarBlock(raw, level = SIDECAR_ZSTD_WEB_LEVEL) {
    if (raw.byteLength === 0) {
        return new Uint8Array(0);
    }
    await ensureZstdReady();
    return compress(raw, level);
}
/** Preload wasm-zstd so the first IFC tessellation does not pay init latency. */
export function warmSidecarCompressor() {
    void ensureZstdReady().catch(() => {
        /* caller will see the error on first compress */
    });
}
//# sourceMappingURL=compress.js.map