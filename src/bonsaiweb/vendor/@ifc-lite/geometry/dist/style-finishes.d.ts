import type { ByteStreamingPrePassResult } from './byte-streaming-prepass-result.js';
/**
 * #5582: how a prepass's `styleFinishes` reaches the batch. The
 * `processGeometryBatch*` signatures carry only `styleIds` + `styleColors`, so
 * the finish goes to the IfcAPI instance separately, via `setStyleFinishes`,
 * before its first batch with that style wire. Optional: an older wasm has
 * neither the method nor the array, and then nothing is sent.
 */
export interface StyleFinishesApi {
    setStyleFinishes?: (styleIds: Uint32Array, styleFinishes: Float32Array) => void;
}
/**
 * Install `styleFinishes` on one IfcAPI instance, once. A repeat with the same
 * array is a no-op: `setStyleFinishes` decodes the whole wire into a map, so
 * re-sending it every batch would redo that decode every batch. A new
 * instance (a recovery re-init) has no entry and gets the call. A missing
 * array is sent as empty only when the instance holds another wire's
 * finishes, so they cannot carry over.
 */
export declare function applyStyleFinishes(api: object, styleIds: Uint32Array, styleFinishes: Float32Array | undefined): void;
/** `buildPrePassOnce`, then hand its finishes to the same instance. */
export declare function buildPrePassWithFinishes(api: {
    buildPrePassOnce(data: Uint8Array): unknown;
}, buffer: Uint8Array): ByteStreamingPrePassResult;
//# sourceMappingURL=style-finishes.d.ts.map