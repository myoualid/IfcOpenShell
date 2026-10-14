import type { GeometryDiagnostics } from './diagnostics.js';
/**
 * Which pre-worker pipeline phase (#4902) is still outstanding. Production
 * "Geometry stream stalled... Last rendered meshes: 0" reports (#4884
 * follow-up) cannot currently be told apart by phase — this is what makes
 * that possible: read with {@link GateTracker.getStallPhase} at the instant
 * the consumer's watchdog fires, rather than inferred from elapsed time.
 */
export type StallPhase = 'prepass' | 'shard-scan' | 'styles-gate' | 'entity-index-gate' | 'workers';
/**
 * Handed in via `ProcessParallelOptions.stallPhaseHandle` (#4902) and filled
 * in synchronously by the pool with a live `getStallPhase()` reader. Absent
 * `getStallPhase` (before the pool runs, or on a code path that doesn't wire
 * one) is the caller's signal that no phase is known yet.
 */
export interface StallPhaseHandle {
    getStallPhase?: () => StallPhase;
}
/**
 * Tracks which pre-worker gate(s) `geometry-parallel.ts` is still waiting on:
 * the streaming pre-pass itself, the SPIKE sharded entity-index scan
 * (`scan-shard` / `shardResultsRemaining`), and the two chunk-dispatch gates
 * (`styles` and `entity-index` — see `dispatchJobsChunk`). A new sibling
 * module (not `geometry-parallel.ts`, which is size-allowlisted and must not
 * grow) so the gate state has one place a consumer can read it from.
 *
 * Precedence when more than one gate is open at once: the EARLIEST phase in
 * the pipeline wins, because it is the one actually responsible for every
 * later phase staying open too (a stuck shard scan means neither the prepass
 * nor either dispatch gate can ever resolve).
 */
export declare class GateTracker {
    private shardScanOpen;
    private prepassOpen;
    private stylesOpen;
    private entityIndexOpen;
    /** The SPIKE sharded scan dispatched shard-scan to the workers. */
    markShardScanStarted(): void;
    /** Every shard result is in (stitched or fell back to the serial pre-pass). */
    markShardScanDone(): void;
    /** The pre-pass worker's `complete` event arrived. */
    markPrepassDone(): void;
    /** The `styles` event (serial or the sharded finalize's synthesized one)
     *  reached `dispatchJobsChunk`'s gate. */
    markStylesReceived(): void;
    /** The entity index (prepass or sharded-early) reached the same gate. */
    markEntityIndexReceived(): void;
    /** Which phase a consumer's watchdog should attribute a stall to right now. */
    getStallPhase(): StallPhase;
}
/**
 * A `getStallPhase` reader that returns a fixed `phase` and closes over
 * NOTHING else (#4979 review). `processParallel`'s `finally` re-seats the
 * caller-owned `stallPhaseHandle` to one of these on teardown: the LIVE
 * reader it installed at the start (`() => gateTracker.getStallPhase()`)
 * closes over `gateTracker`, which — through the rest of that generator's
 * scope — keeps the per-load `sharedBuffer` reachable for as long as the
 * caller holds the handle, even after every worker is gone. A snapshot taken
 * at teardown is exactly as useful for a watchdog that reads it afterwards
 * (the phase cannot change once nothing is left running) without the retention.
 */
export declare function frozenStallPhase(phase: StallPhase): () => StallPhase;
/** Bound (ms) for one pre-worker single-reply phase, scaled by file size. */
export declare function preWorkerPhaseBoundMs(fileSizeMB: number): number;
/**
 * Registry for the pre-worker phase-bound timers (#4979 review). A plain
 * `setTimeout` that is never cancelled keeps its own closure — and whatever
 * it closes over, including the per-load `sharedBuffer` — alive for the FULL
 * bound even after the load completes, fails, or is superseded; on a large
 * file that is real memory held for up to 15s + 30ms/MB for no reason. `arm`
 * tracks the handle and self-removes it once it actually fires; `clearAll` is
 * for the generator's own teardown (`finally`, which also runs on `.return()`
 * / abort), which normally fires first.
 */
export declare class PhaseBoundTimers {
    private readonly handles;
    /**
     * Arm a bounded wait for a pre-worker phase that depends on a single
     * worker's reply — shard scan, a style slice, styles finalize (#4902).
     * Fires `onTimeout` once, only if `isSettled()` is still false when the
     * bound elapses, so a genuine reply arriving right at the boundary (which
     * flips the call site's own settled flag before this checks it) always
     * wins.
     */
    arm(fileSizeMB: number, isSettled: () => boolean, onTimeout: () => void): void;
    /** Cancel every timer still pending — the load exited before its bound. */
    clearAll(): void;
}
/**
 * The synthetic prepass-stream `styles` event an older engine binary that
 * never resolves any styles already produces byte-identically (default
 * per-type colours, no voids). Reused as the #4902 finalize-timeout
 * fallback: worker[0]'s `styles-final` reply feeds the exact same path
 * (see `geometry-parallel.ts`'s `msg.type === 'styles-final'` handler), so a
 * degraded stream degrades to a shape the pool already handles rather than a
 * new one.
 */
export declare function emptyStylesPrepassEvent(): {
    type: 'prepass-stream';
    event: Record<string, unknown>;
};
/**
 * A `GeometryDiagnostics` fragment carrying exactly one typed pre-worker-phase
 * failure (#4902), for `mergeGeometryDiagnostics`. Every counter besides
 * `failuresByReason` is zero, so merging this in never fabricates CSG
 * activity that did not happen. `schemaVersion: 0` — this is a host-
 * synthesized fragment, not a producer-versioned wasm payload, and
 * `mergeGeometryDiagnostics` takes the max, so it never lowers a real one.
 */
export declare function preWorkerPhaseFailureDiagnostics(reason: string): GeometryDiagnostics;
//# sourceMappingURL=stall-phase.d.ts.map