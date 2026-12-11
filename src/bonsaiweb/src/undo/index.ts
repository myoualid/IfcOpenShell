// This file was generated with the assistance of an AI coding tool.

/**
 * Undo and redo. step() is the one way to edit IFC data: undo reverts the
 * edits of a step as one.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module undo
 */

export { addUndo, attachUndo, clearUndo, redo, runOperation, step, undo, undoHistory } from './history.js';
export type { UndoChange } from './history.js';
