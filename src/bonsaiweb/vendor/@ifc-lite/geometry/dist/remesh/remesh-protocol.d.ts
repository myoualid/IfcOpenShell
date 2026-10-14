/** Messages between `RemeshClient` and `remesh.worker.ts` (#6232 WP1). */
import type { MeshData } from '../types.js';
import type { RemeshConfig, RemeshRequest, RemeshResult, StyleWire } from './remesh-core.js';
export type RemeshWorkerInbound = {
    type: 'init';
    config: RemeshConfig;
    wasmModule?: WebAssembly.Module;
    wasmUrl?: string;
} | {
    type: 'config';
    config: RemeshConfig;
} | {
    type: 'remesh';
    requestId: number;
    request: RemeshRequest;
} | {
    type: 'style-wire';
    requestId: number;
    source: Uint8Array;
};
export type RemeshWorkerOutbound = {
    type: 'ready';
} | ({
    type: 'init-error';
    message: string;
} & RemeshPanicDetails) | {
    type: 'result';
    requestId: number;
    result: RemeshResult;
} | {
    type: 'style-wire';
    requestId: number;
    wire: StyleWire;
} | ({
    type: 'error';
    requestId: number;
    message: string;
} & RemeshPanicDetails);
/** Source location only: Rust panic messages can contain confidential model data. */
interface RemeshPanicDetails {
    wasmPanicLocation?: string;
    wasmPanicAt?: number;
}
/** The large per-mesh buffers, moved rather than copied across the boundary. */
export declare function meshTransferables(meshes: readonly MeshData[]): ArrayBuffer[];
/** The wire's buffers, moved back to the caller. */
export declare function styleWireTransferables(wire: StyleWire): ArrayBuffer[];
/**
 * Run `handle` for each message strictly in order. A handler that rejects is
 * reported to `onError` and the queue moves on: chaining the next message
 * onto a rejected promise would skip every later message for the life of the
 * worker, so its callers would wait forever.
 */
export declare function serialQueue<T>(handle: (message: T) => Promise<void>, onError: (error: unknown) => void): (message: T) => void;
export {};
//# sourceMappingURL=remesh-protocol.d.ts.map