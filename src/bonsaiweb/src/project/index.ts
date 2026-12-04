// This file was generated with the assistance of an AI coding tool.

/**
 * The project: plain data and the functions over it. It needs no engine,
 * no DOM and no ifcopenshell, so it runs in Node, a worker or a page.
 * Other folders import its modules; this file is its public part.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module project
 */

export type * from './types.js';
export type { FileEntry } from './files/ifcfed.js';
export { createProject, isDirty, same, subscribe, update } from './project.js';
export type { SubscribeOptions } from './project.js';
export { SIGNALS, off, on, once } from './signals.js';
export type { SignalName, Signals } from './signals.js';
export { ERROR_CODES, bonsaiError, errorData, isBonsaiError } from './errors.js';
export type { BonsaiError, ErrorCode, ErrorData } from './errors.js';
