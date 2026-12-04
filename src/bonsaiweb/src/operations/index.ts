// This file was generated with the assistance of an AI coding tool.

/**
 * The operations: the functions of the library as a user does them, with a
 * label, when each can run, and whether it is one undo step. The ribbon,
 * the panels and the plugins run them; a page can call the functions
 * directly instead.
 *
 * Each operation is one export, named after its id: `object.setColor` is
 * `objectSetColor`. A bundler keeps only those a page uses.
 *
 * ```ts
 * import { objectSetColor, runOperation, viewFitAll } from '@aeco-dev/bonsaiweb/operations';
 *
 * await runOperation( project, objectSetColor, { color: '#d04040' } );
 * await runOperation( project, viewFitAll );
 * ```
 *
 * Import it from `@aeco-dev/bonsaiweb/operations`.
 *
 * @module operations
 */

export { defineOperation, needsEngine, needsViewer, runOperation } from './operation.js';
export type { Operation, OperationSpec, RunArgs } from './operation.js';
export * from './model.js';
export * from './project.js';
export * from './object.js';
export * from './view.js';
export * from './viewpoint.js';
export * from './scene.js';
export * from './pointer.js';
export * from './measure.js';
export * from './preferences.js';
