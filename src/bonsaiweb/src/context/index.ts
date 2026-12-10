// This file was generated with the assistance of an AI coding tool.

/**
 * The context: plain data and the functions over it. It needs no engine,
 * no DOM and no ifcopenshell, so it runs in Node, a worker or a page.
 * Other folders import its modules; this file is its public part.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module context
 */

export type * from './types.js';
export type { FileEntry } from './files/ifcfed.js';
export { createContext, isDirty, same, subscribe, update } from './context.js';
export type { SubscribeOptions } from './context.js';
export { on } from './signals.js';
export { defineOperation, needsEngine, needsViewer } from './operation.js';
export type { Operation, OperationInfo, OperationRun, OperationSpec } from './operation.js';
export type { SignalName, Signals } from './signals.js';
export { ERROR_CODES, bonsaiError, isBonsaiError } from './errors.js';
export type { BonsaiError, ErrorCode } from './errors.js';
