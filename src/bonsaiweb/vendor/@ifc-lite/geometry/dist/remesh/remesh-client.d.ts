/**
 * Main-thread handle on one long-lived re-mesh worker (#6232 WP1).
 *
 * One client per open Model workspace: `create` spawns the worker and waits
 * until its wasm engine is up, `remesh` meshes a subgraph buffer in the
 * model's load frame, and `dispose` terminates the worker and rejects any
 * request still in flight. Requests are answered in the order they were sent.
 */
import type { RemeshConfig, RemeshRequest, RemeshResult, StyleWire } from './remesh-core.js';
export interface RemeshClientOptions {
    /** A compiled engine module to instantiate instead of fetching one. */
    wasmModule?: WebAssembly.Module;
    /** Engine binary URL, for hosts whose bundler does not rewrite wasm-bindgen's. */
    wasmUrl?: string;
    /** Worker factory; defaults to the package's own `remesh.worker`. */
    createWorker?: () => Worker;
    /**
     * How long one request may take before the client gives up on the worker.
     * A wasm call cannot be interrupted, so a request past this deadline kills
     * the worker and the client; the caller creates a new one. Default 30 s.
     */
    requestTimeoutMs?: number;
}
export declare class RemeshClient {
    private readonly worker;
    private readonly timeoutMs;
    private readonly pending;
    private nextRequestId;
    /** Why the client can no longer answer: disposed, or its worker died. */
    private dead;
    private constructor();
    /** False once disposed or once its worker failed; create a new client then. */
    get alive(): boolean;
    /** Spawn the worker and resolve once its engine is instantiated. */
    static create(config: RemeshConfig, options?: RemeshClientOptions): Promise<RemeshClient>;
    private start;
    /**
     * Mesh `request.targets` from `request.buffer`. The buffer's memory is
     * TRANSFERRED to the worker when it spans a whole `ArrayBuffer`, so the
     * caller must not read it afterwards.
     */
    remesh(request: RemeshRequest): Promise<RemeshResult>;
    /**
     * The style wire a whole-file pre-pass resolves for `source`, for a model
     * whose load did not keep one. The source is COPIED to the worker (the
     * caller's model still owns it), and the pre-pass cache is released after.
     */
    styleWire(source: Uint8Array): Promise<StyleWire>;
    private request;
    /** Change the load toggles; applies to every request sent after this call. */
    setConfig(config: RemeshConfig): void;
    /** Terminate the worker and reject whatever is still in flight. Idempotent. */
    dispose(): void;
    /** Mark the client dead (first reason wins), stop the worker, reject everything pending. */
    private kill;
    private post;
    private settle;
    private failAll;
}
//# sourceMappingURL=remesh-client.d.ts.map