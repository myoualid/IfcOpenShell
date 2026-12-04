// This file was generated with the assistance of an AI coding tool.

/**
 * For the tests of a page or an add-on: a project drawn by a fake viewer,
 * in Node, with no WebGPU and no wasm.
 *
 * ```ts
 * import { createTestProject } from '@aeco-dev/bonsaiweb/testing';
 *
 * const { project } = await createTestProject( [ 'g1', 'g2' ] );
 * await setHidden( project, [ 'g1' ] );
 * project.saved.objects;              // g1 is hidden
 * ```
 *
 * Import it from `@aeco-dev/bonsaiweb/testing`.
 *
 * @module testing
 */

export { addTestModel, createTestProject } from './test-project.js';
