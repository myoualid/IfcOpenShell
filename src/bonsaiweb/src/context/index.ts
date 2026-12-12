// This file was generated with the assistance of an AI coding tool.

/**
 * Make a context, change its data and watch it. Also the errors and the
 * operations. It needs no engine: it runs in Node, a worker or a page.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module context
 */

export type * from './types.js';
export type { FileEntry } from './files/ifcfed.js';
export { createContext, isDirty, markSaved, same, subscribe, update } from './context.js';
export type { SubscribeOptions } from './context.js';
export { on } from './signals.js';
export { defineOperation, needsEngine, needsViewer } from './operation.js';
export type { Operation, OperationInfo, OperationRun, OperationSpec } from './operation.js';
export type { SignalName, Signals } from './signals.js';
export { ERROR_CODES, bonsaiError, isBonsaiError } from './errors.js';
export type { BonsaiError, ErrorCode } from './errors.js';
