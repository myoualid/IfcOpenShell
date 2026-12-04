// This file was generated with the assistance of an AI coding tool.

/**
 * The operations: the functions of the library as a user does them, with a
 * label, when each can run, and whether it is one undo step. The ribbon,
 * the panels and the plugins run them; a page can call the functions
 * directly instead.
 *
 * ```ts
 * import { object, runOperation, view } from '@aeco-dev/bonsaiweb/operations';
 *
 * await runOperation( project, object.setColor, { color: '#d04040' } );
 * await runOperation( project, view.fitAll );
 * ```
 *
 * Import it from `@aeco-dev/bonsaiweb/operations`.
 *
 * @module operations
 */

export { defineOperation, needsEngine, needsViewer, runOperation } from './operation.js';
export type { Operation, OperationSpec, RunArgs } from './operation.js';
export { model, project } from './model.js';
export { object } from './object.js';
export { measure, pointer, preferences, scene, view, viewpoint } from './view.js';
