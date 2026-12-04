// This file was generated with the assistance of an AI coding tool.

/**
 * Undo, for a page that wants it.
 *
 * ```ts
 * attachUndo( project );
 * await step( project, 'Paint walls', async () => {
 *     await setColor( project, walls, '#ff0000' );
 *     await isolate( project, walls );
 * } );
 * undo( project );                 // both changes go back as one step
 * ```
 *
 * Once attached, each change of project.saved is a step, and a step()
 * makes the changes made in it one step. A step also records the edits of
 * the live IFC files in an ifcopenshell transaction: undo reverts them, and
 * a step that throws puts the files back as they were. An IFC edit outside
 * a step cannot be undone.
 *
 * Models load and close outside the history: a change that adds or removes
 * a model is no step, and undo keeps the models that are there now. Opening
 * a project forgets every step. project.current.undo counts the steps.
 *
 * Import it from `@aeco-dev/bonsaiweb/undo`.
 *
 * @module undo
 */

export { addUndo, attachUndo, clearUndo, redo, step, undo } from './history.js';
export type { UndoChange } from './history.js';
