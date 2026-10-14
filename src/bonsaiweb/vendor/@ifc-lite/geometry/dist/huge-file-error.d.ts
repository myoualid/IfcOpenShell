/**
 * Returns a clear error when `err` looks like a wasm OOM trap on a large file,
 * else `null` (the caller then rethrows the original error unchanged).
 *
 * IMPORTANT: a Rust panic and a wasm OOM abort BOTH surface to JS as the SAME
 * `RuntimeError: unreachable executed` — `console_error_panic_hook` prints to
 * the console but does not re-type the exception, so the message alone can't
 * prove OOM. This is intentionally a heuristic (large file + an OOM-shaped
 * trap — the failure can be memory pressure or the 4GB ceiling). To make
 * sure it never SILENTLY masks a genuine panic/assert on a large model, the
 * mapped error preserves the original trap: verbatim in the message tail and as
 * `.cause` for programmatic inspection.
 */
export declare function largeFilePrepassError(err: unknown, byteLength: number): Error | null;
//# sourceMappingURL=huge-file-error.d.ts.map