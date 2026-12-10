// This file was generated with the assistance of an AI coding tool.

/**
 * Undo, for a page that wants it.
 *
 * Once attached, each change of the context data that is not a page fact
 * is a step: the selection too, as in Blender. A step() makes the changes
 * made in it one step. A step also records the edits of
 * the live IFC files in an ifcopenshell transaction: undo reverts them, and
 * a step that throws puts the files back as they were. An IFC edit outside
 * a step cannot be undone.
 *
 * Models load and close outside the history: a change that adds or removes
 * a model is no step, and undo keeps the models that are there now. Opening
 * a context forgets every step. context.undo counts the steps.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module undo
 */

export { addUndo, attachUndo, clearUndo, redo, runOperation, step, undo } from './history.js';
export type { UndoChange } from './history.js';
