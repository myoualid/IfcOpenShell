/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { decodePackedGeometryCacheShard } from './packed-geometry-decoder.js';
import { convertNativeMesh, convertPackedNativeBatch, convertNativeBatchTelemetry, convertNativeCoordinateInfo, } from './native-bridge-conversion.js';
const NATIVE_CACHE_PREFETCH_WINDOW = 2;
const MAX_DEFERRED_BATCHES_PER_DRAIN = 4;
const MAX_DEFERRED_MESHES_PER_DRAIN = 8192;
const MAX_DEFERRED_DRAIN_MS = 10;
function yieldToEventLoop() {
    const maybeScheduler = globalThis.scheduler;
    if (typeof maybeScheduler?.yield === 'function') {
        return maybeScheduler.yield();
    }
    return new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
    });
}
function sleep(ms) {
    return new Promise((resolve) => {
        globalThis.setTimeout(resolve, ms);
    });
}
/**
 * Native Tauri bridge for desktop apps
 *
 * This uses Tauri's invoke() to call native Rust commands that use
 * ifc-lite-core and ifc-lite-geometry directly (no WASM overhead).
 */
export class NativeBridge {
    planMapConversionNormalization(_content) { throw new Error('Map geometry normalization is not supported by the native platform bridge.'); }
    initialized = false;
    invoke = null;
    listen = null;
    async init() {
        if (this.initialized)
            return;
        // Access Tauri internals directly to avoid bundler issues
        // This is set by Tauri runtime and is always available in Tauri apps
        const win = globalThis;
        if (!win.__TAURI_INTERNALS__?.invoke) {
            throw new Error('Tauri API not available - this bridge should only be used in Tauri apps');
        }
        this.invoke = win.__TAURI_INTERNALS__.invoke;
        // For event listening, we still need the event module
        // Use dynamic import with try-catch for better error handling
        try {
            const event = await import('@tauri-apps/api/event');
            this.listen = event.listen;
        }
        catch {
            // Event listening is optional - streaming will fall back to non-streaming
            console.warn('[NativeBridge] Event API not available, streaming will be limited');
        }
        this.initialized = true;
    }
    isInitialized() {
        return this.initialized;
    }
    toNativeBuffer(content) {
        if (content instanceof Uint8Array) {
            return Array.from(content);
        }
        const encoder = new TextEncoder();
        return Array.from(encoder.encode(content));
    }
    async drainDeferredBatches(pendingBatches, options, streamStartTime) {
        let drainedBatchCount = 0;
        let drainedMeshCount = 0;
        let drainStartedAt = performance.now();
        while (pendingBatches.length > 0) {
            const next = pendingBatches.shift();
            const batch = next.type === 'mesh-array'
                ? {
                    meshes: next.meshes.map(convertNativeMesh),
                    progress: {
                        processed: next.progress.processed,
                        total: next.progress.total,
                        currentType: next.progress.currentType,
                    },
                    nativeTelemetry: convertNativeBatchTelemetry(next.telemetry, performance.now() - streamStartTime),
                }
                : {
                    meshes: convertPackedNativeBatch(next.payload),
                    progress: {
                        processed: next.payload.progress.processed,
                        total: next.payload.progress.total,
                        currentType: next.payload.progress.currentType,
                    },
                    nativeTelemetry: convertNativeBatchTelemetry(next.payload.telemetry, performance.now() - streamStartTime),
                };
            options.onBatch?.(batch);
            drainedBatchCount += 1;
            drainedMeshCount += batch.meshes.length;
            if (pendingBatches.length > 0) {
                const shouldYield = drainedBatchCount >= MAX_DEFERRED_BATCHES_PER_DRAIN ||
                    drainedMeshCount >= MAX_DEFERRED_MESHES_PER_DRAIN ||
                    performance.now() - drainStartedAt >= MAX_DEFERRED_DRAIN_MS;
                if (shouldYield) {
                    await yieldToEventLoop();
                    drainedBatchCount = 0;
                    drainedMeshCount = 0;
                    drainStartedAt = performance.now();
                }
            }
        }
    }
    async processEventDrivenNativeStream(command, args, options, streamStartTime) {
        if (!this.listen) {
            throw new Error(`Event API unavailable, ${command} requires Tauri event support`);
        }
        const pendingBatches = [];
        let drainPromise = null;
        let drainError = null;
        const scheduleDrain = () => {
            if (drainPromise)
                return;
            drainPromise = (async () => {
                try {
                    await this.drainDeferredBatches(pendingBatches, options, streamStartTime);
                }
                catch (error) {
                    drainError = error instanceof Error ? error : new Error(String(error));
                }
                finally {
                    drainPromise = null;
                    if (pendingBatches.length > 0 && !drainError) {
                        scheduleDrain();
                    }
                }
            })();
        };
        const unlisten = await this.listen('geometry-batch', (event) => {
            pendingBatches.push({
                type: 'mesh-array',
                meshes: event.payload.meshes,
                progress: event.payload.progress,
                telemetry: event.payload.telemetry,
            });
            scheduleDrain();
        });
        const unlistenPacked = await this.listen('geometry-packed-batch', (event) => {
            pendingBatches.push({
                type: 'packed',
                payload: event.payload,
            });
            scheduleDrain();
        });
        const unlistenColorUpdate = await this.listen('geometry-color-update', (event) => {
            const updates = new Map();
            for (const entry of event.payload.updates) {
                updates.set(entry.expressId, entry.color);
            }
            if (updates.size > 0) {
                options.onColorUpdate?.(updates);
            }
        });
        try {
            const stats = await this.invoke(command, args);
            const result = {
                totalMeshes: stats.totalMeshes,
                totalVertices: stats.totalVertices,
                totalTriangles: stats.totalTriangles,
                parseTimeMs: stats.parseTimeMs,
                entityScanTimeMs: stats.entityScanTimeMs,
                lookupTimeMs: stats.lookupTimeMs,
                preprocessTimeMs: stats.preprocessTimeMs,
                geometryTimeMs: stats.geometryTimeMs,
                totalTimeMs: stats.totalTimeMs,
                firstChunkReadyTimeMs: stats.firstChunkReadyTimeMs,
                firstChunkPackTimeMs: stats.firstChunkPackTimeMs,
                firstChunkEmittedTimeMs: stats.firstChunkEmittedTimeMs,
                firstChunkEmitTimeMs: stats.firstChunkEmitTimeMs,
                diagnostics: stats.geometryDiagnostics ?? stats.geometry_diagnostics,
            };
            while (drainPromise) {
                await drainPromise;
            }
            if (drainError) {
                throw drainError;
            }
            return result;
        }
        finally {
            unlisten();
            unlistenPacked();
            unlistenColorUpdate();
        }
    }
    async processGeometry(content) {
        if (!this.initialized || !this.invoke) {
            await this.init();
        }
        const buffer = this.toNativeBuffer(content);
        // Call native Rust command
        const result = await this.invoke('get_geometry', { buffer });
        // Convert native format to TypeScript format
        const meshes = result.meshes.map(convertNativeMesh);
        const coordinateInfo = convertNativeCoordinateInfo(result.coordinateInfo);
        return {
            meshes,
            totalVertices: result.totalVertices,
            totalTriangles: result.totalTriangles,
            coordinateInfo,
        };
    }
    async processGeometryPath(path) {
        if (!this.initialized || !this.invoke) {
            await this.init();
        }
        const result = await this.invoke('get_geometry_from_path', { path });
        return {
            meshes: result.meshes.map(convertNativeMesh),
            totalVertices: result.totalVertices,
            totalTriangles: result.totalTriangles,
            coordinateInfo: convertNativeCoordinateInfo(result.coordinateInfo),
        };
    }
    async processGeometryStreaming(content, options) {
        if (!this.initialized || !this.invoke) {
            await this.init();
        }
        // If event API not available, fall back to non-streaming processing
        if (!this.listen) {
            console.warn('[NativeBridge] Event API unavailable, falling back to non-streaming mode');
            const result = await this.processGeometry(content);
            const stats = {
                totalMeshes: result.meshes.length,
                totalVertices: result.totalVertices,
                totalTriangles: result.totalTriangles,
                parseTimeMs: 0,
                entityScanTimeMs: 0,
                lookupTimeMs: 0,
                preprocessTimeMs: 0,
                geometryTimeMs: 0,
                totalTimeMs: 0,
                firstChunkReadyTimeMs: 0,
                firstChunkPackTimeMs: 0,
                firstChunkEmittedTimeMs: 0,
                firstChunkEmitTimeMs: 0,
            };
            // Emit single batch with all meshes
            options.onBatch?.({
                meshes: result.meshes,
                progress: { processed: result.meshes.length, total: result.meshes.length, currentType: 'complete' },
            });
            options.onComplete?.(stats);
            return stats;
        }
        const buffer = this.toNativeBuffer(content);
        const streamStartTime = performance.now();
        const pendingBatches = [];
        let drainPromise = null;
        let drainError = null;
        const scheduleDrain = () => {
            if (drainPromise)
                return;
            drainPromise = (async () => {
                try {
                    await this.drainDeferredBatches(pendingBatches, options, streamStartTime);
                }
                catch (error) {
                    drainError = error instanceof Error ? error : new Error(String(error));
                }
                finally {
                    drainPromise = null;
                    if (pendingBatches.length > 0 && !drainError) {
                        scheduleDrain();
                    }
                }
            })();
        };
        const unlisten = await this.listen('geometry-batch', (event) => {
            pendingBatches.push({
                type: 'mesh-array',
                meshes: event.payload.meshes,
                progress: event.payload.progress,
                telemetry: event.payload.telemetry,
            });
            scheduleDrain();
        });
        const unlistenPacked = await this.listen('geometry-packed-batch', (event) => {
            pendingBatches.push({
                type: 'packed',
                payload: event.payload,
            });
            scheduleDrain();
        });
        const unlistenColorUpdate = await this.listen('geometry-color-update', (event) => {
            const updates = new Map();
            for (const entry of event.payload.updates) {
                updates.set(entry.expressId, entry.color);
            }
            if (updates.size > 0) {
                options.onColorUpdate?.(updates);
            }
        });
        try {
            // Call native streaming command
            const stats = await this.invoke('get_geometry_streaming', { buffer });
            const result = {
                totalMeshes: stats.totalMeshes,
                totalVertices: stats.totalVertices,
                totalTriangles: stats.totalTriangles,
                parseTimeMs: stats.parseTimeMs,
                entityScanTimeMs: stats.entityScanTimeMs,
                lookupTimeMs: stats.lookupTimeMs,
                preprocessTimeMs: stats.preprocessTimeMs,
                geometryTimeMs: stats.geometryTimeMs,
                totalTimeMs: stats.totalTimeMs,
                firstChunkReadyTimeMs: stats.firstChunkReadyTimeMs,
                firstChunkPackTimeMs: stats.firstChunkPackTimeMs,
                firstChunkEmittedTimeMs: stats.firstChunkEmittedTimeMs,
                firstChunkEmitTimeMs: stats.firstChunkEmitTimeMs,
                diagnostics: stats.geometryDiagnostics ?? stats.geometry_diagnostics,
            };
            while (drainPromise) {
                await drainPromise;
            }
            if (drainError) {
                throw drainError;
            }
            options.onComplete?.(result);
            return result;
        }
        catch (error) {
            options.onError?.(error instanceof Error ? error : new Error(String(error)));
            throw error;
        }
        finally {
            // Clean up event listener
            unlisten();
            unlistenPacked();
            unlistenColorUpdate();
        }
    }
    async processGeometryStreamingPath(path, options, cacheKey) {
        if (!this.initialized || !this.invoke) {
            await this.init();
        }
        const streamStartTime = performance.now();
        if (!cacheKey) {
            throw new Error('Packed shard path streaming requires a cache key');
        }
        return this.processPackedShardPathStream(path, cacheKey, options, streamStartTime);
    }
    async processGeometryStreamingCache(cacheKey, options) {
        if (!this.initialized || !this.invoke) {
            await this.init();
        }
        const streamStartTime = performance.now();
        try {
            const manifest = await this.invoke('get_native_geometry_cache_manifest', { cacheKey });
            if (!manifest) {
                throw new Error(`Native geometry cache manifest missing for ${cacheKey}`);
            }
            let processedMeshes = 0;
            for (let shardIndex = 0; shardIndex < manifest.shardCount; shardIndex += 1) {
                const shardPayload = await this.invoke('get_native_geometry_cache_packed_shard', { cacheKey, shardIndex });
                const batch = decodePackedGeometryCacheShard(shardPayload, performance.now() - streamStartTime, shardIndex + 1);
                processedMeshes = batch.progress.processed;
                options.onBatch?.(batch);
                if (shardIndex + 1 < manifest.shardCount) {
                    await yieldToEventLoop();
                }
            }
            const result = {
                totalMeshes: manifest.totalMeshes,
                totalVertices: manifest.totalVertices,
                totalTriangles: manifest.totalTriangles,
                parseTimeMs: 0,
                entityScanTimeMs: 0,
                lookupTimeMs: 0,
                preprocessTimeMs: 0,
                geometryTimeMs: Math.round(performance.now() - streamStartTime),
                totalTimeMs: Math.round(performance.now() - streamStartTime),
                firstChunkReadyTimeMs: 0,
                firstChunkPackTimeMs: 0,
                firstChunkEmittedTimeMs: 0,
                firstChunkEmitTimeMs: 0,
            };
            if (processedMeshes !== manifest.totalMeshes) {
                console.warn(`[NativeBridge] Cached packed shard stream mesh mismatch for ${cacheKey}: received=${processedMeshes} expected=${manifest.totalMeshes}`);
            }
            options.onComplete?.(result);
            return result;
        }
        catch (error) {
            options.onError?.(error instanceof Error ? error : new Error(String(error)));
            throw error;
        }
    }
    async processPackedShardPathStream(path, cacheKey, options, streamStartTime) {
        const statsPromise = this.invoke('get_geometry_streaming_from_path', {
            path,
            cacheKey,
            preferPackedShards: true,
        });
        let nextShardIndex = 0;
        let lastProgressAt = performance.now();
        let processedMeshes = 0;
        // Event-driven shard notification: Rust emits "native-shard-ready" when
        // a packed shard is written.  We resolve immediately instead of sleeping.
        let shardReadyResolve = null;
        const unlistenShardReady = this.listen
            ? await this.listen('native-shard-ready', () => {
                if (shardReadyResolve) {
                    const resolve = shardReadyResolve;
                    shardReadyResolve = null;
                    resolve();
                }
            })
            : null;
        function waitForShardOrTimeout(timeoutMs) {
            return new Promise((resolve) => {
                const timer = setTimeout(resolve, timeoutMs);
                shardReadyResolve = () => {
                    clearTimeout(timer);
                    resolve();
                };
            });
        }
        try {
            while (true) {
                const status = await this.invoke('get_native_geometry_cache_stream_status', { cacheKey });
                if (status?.failed) {
                    throw new Error(status.errorMessage ?? `Packed shard stream failed for ${cacheKey}`);
                }
                const readyShardCount = status?.readyShardCount ?? 0;
                // Read ALL ready shards in burst — no yield between reads
                while (nextShardIndex < readyShardCount) {
                    const shardPayload = await this.invoke('get_native_geometry_cache_packed_shard', { cacheKey, shardIndex: nextShardIndex });
                    const batch = decodePackedGeometryCacheShard(shardPayload, performance.now() - streamStartTime, nextShardIndex + 1);
                    processedMeshes = Math.max(processedMeshes, batch.progress.processed);
                    lastProgressAt = performance.now();
                    options.onBatch?.(batch);
                    nextShardIndex += 1;
                }
                if (status?.done && nextShardIndex >= readyShardCount) {
                    break;
                }
                if (performance.now() - lastProgressAt > 60_000) {
                    throw new Error(`Packed shard path stream stalled for ${cacheKey}: shards=${nextShardIndex}/${readyShardCount} processed=${processedMeshes}`);
                }
                // Wait for shard-ready event from Rust (instant notification) with
                // a short timeout fallback in case events are missed.
                await waitForShardOrTimeout(50);
            }
        }
        finally {
            if (unlistenShardReady) {
                unlistenShardReady();
            }
        }
        const stats = await statsPromise;
        const result = {
            totalMeshes: stats.totalMeshes,
            totalVertices: stats.totalVertices,
            totalTriangles: stats.totalTriangles,
            parseTimeMs: stats.parseTimeMs,
            entityScanTimeMs: stats.entityScanTimeMs,
            lookupTimeMs: stats.lookupTimeMs,
            preprocessTimeMs: stats.preprocessTimeMs,
            geometryTimeMs: stats.geometryTimeMs,
            totalTimeMs: stats.totalTimeMs,
            firstChunkReadyTimeMs: stats.firstChunkReadyTimeMs,
            firstChunkPackTimeMs: stats.firstChunkPackTimeMs,
            firstChunkEmittedTimeMs: stats.firstChunkEmittedTimeMs,
            firstChunkEmitTimeMs: stats.firstChunkEmitTimeMs,
            diagnostics: stats.geometryDiagnostics ?? stats.geometry_diagnostics,
        };
        options.onComplete?.(result);
        return result;
    }
    getApi() {
        // Native bridge doesn't expose an API object
        return null;
    }
}
//# sourceMappingURL=native-bridge.js.map