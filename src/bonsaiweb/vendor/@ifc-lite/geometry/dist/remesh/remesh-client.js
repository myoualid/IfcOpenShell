/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { restashWasmPanicLocation } from '../wasm-panic-forward.js';
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
export class RemeshClient {
    worker;
    timeoutMs;
    pending = new Map();
    nextRequestId = 1;
    /** Why the client can no longer answer: disposed, or its worker died. */
    dead = null;
    constructor(worker, timeoutMs) {
        this.worker = worker;
        this.timeoutMs = timeoutMs;
    }
    /** False once disposed or once its worker failed; create a new client then. */
    get alive() {
        return this.dead === null;
    }
    /** Spawn the worker and resolve once its engine is instantiated. */
    static async create(config, options = {}) {
        const worker = options.createWorker?.()
            ?? new Worker(new URL('./remesh.worker.js', import.meta.url), { type: 'module' });
        const client = new RemeshClient(worker, options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS);
        try {
            await client.start(config, options);
        }
        catch (error) {
            client.dispose();
            throw error;
        }
        return client;
    }
    start(config, options) {
        return new Promise((resolve, reject) => {
            this.worker.onmessage = (event) => {
                const message = event.data;
                if (message.type === 'ready') {
                    this.worker.onmessage = (next) => this.settle(next.data);
                    resolve();
                }
                else if (message.type === 'init-error') {
                    restashWasmPanicLocation(globalThis, message.wasmPanicLocation, message.wasmPanicAt, message.message);
                    reject(new Error(`Re-mesh engine failed to start: ${message.message}`));
                }
            };
            this.worker.onerror = (event) => {
                const error = new Error(`Re-mesh worker failed: ${event.message}`);
                reject(error);
                this.kill(error);
            };
            this.worker.onmessageerror = () => this.kill(new Error('Re-mesh worker sent a message that could not be read'));
            this.post({ type: 'init', config, wasmModule: options.wasmModule, wasmUrl: options.wasmUrl });
        });
    }
    /**
     * Mesh `request.targets` from `request.buffer`. The buffer's memory is
     * TRANSFERRED to the worker when it spans a whole `ArrayBuffer`, so the
     * caller must not read it afterwards.
     */
    remesh(request) {
        const { buffer } = request;
        const transfer = buffer.buffer instanceof ArrayBuffer
            && buffer.byteOffset === 0 && buffer.byteLength === buffer.buffer.byteLength
            ? [buffer.buffer]
            : [];
        return this.request((requestId) => ({ type: 'remesh', requestId, request }), transfer);
    }
    /**
     * The style wire a whole-file pre-pass resolves for `source`, for a model
     * whose load did not keep one. The source is COPIED to the worker (the
     * caller's model still owns it), and the pre-pass cache is released after.
     */
    styleWire(source) {
        return this.request((requestId) => ({ type: 'style-wire', requestId, source }));
    }
    request(message, transfer = []) {
        if (this.dead)
            return Promise.reject(this.dead);
        const requestId = this.nextRequestId++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => this.kill(new Error(`Re-mesh worker did not answer within ${this.timeoutMs} ms`)), this.timeoutMs);
            const settle = (fn) => (value) => { clearTimeout(timer); fn(value); };
            this.pending.set(requestId, {
                resolve: settle(resolve),
                reject: settle(reject),
            });
            this.post(message(requestId), transfer);
        });
    }
    /** Change the load toggles; applies to every request sent after this call. */
    setConfig(config) {
        if (this.dead)
            return;
        this.post({ type: 'config', config });
    }
    /** Terminate the worker and reject whatever is still in flight. Idempotent. */
    dispose() {
        this.kill(new Error('RemeshClient is disposed'));
    }
    /** Mark the client dead (first reason wins), stop the worker, reject everything pending. */
    kill(reason) {
        if (this.dead)
            return;
        this.dead = reason;
        this.worker.terminate();
        this.failAll(reason);
    }
    post(message, transfer = []) {
        this.worker.postMessage(message, transfer);
    }
    settle(message) {
        if (message.type === 'ready' || message.type === 'init-error')
            return;
        const pending = this.pending.get(message.requestId);
        if (!pending)
            return;
        this.pending.delete(message.requestId);
        if (message.type === 'result')
            pending.resolve(message.result);
        else if (message.type === 'style-wire')
            pending.resolve(message.wire);
        else {
            restashWasmPanicLocation(globalThis, message.wasmPanicLocation, message.wasmPanicAt, message.message);
            pending.reject(new Error(`Re-mesh failed: ${message.message}`));
        }
    }
    failAll(error) {
        for (const pending of this.pending.values())
            pending.reject(error);
        this.pending.clear();
    }
}
//# sourceMappingURL=remesh-client.js.map