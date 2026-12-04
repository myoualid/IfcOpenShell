// This file was generated with the assistance of an AI coding tool.
//
// The operations on the named views of the project.
// One export for each operation, named after its id (viewpoint.x is viewpointX), so a
// bundler keeps only those a page uses.

import * as viewpoints from '../view/viewpoints.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * Remembers the camera as a named view in the project.
 *
 * @category viewpoint
 */
export const viewpointSave = /* @__PURE__ */ defineOperation( {
	id: 'viewpoint.save',
	label: 'Save View',
	undoable: true,
	available: needsViewer,
	run: ( project, { name }: { name?: string } = {} ) => viewpoints.saveViewpoint( project, name ),
} );

/**
 * Moves the camera to a named view, or to the home view with `home`.
 *
 * @category viewpoint
 */
export const viewpointRestore = /* @__PURE__ */ defineOperation( {
	id: 'viewpoint.restore',
	label: 'Restore View',
	available: needsViewer,
	run: ( project, { id }: { id: string } ) => viewpoints.restoreViewpoint( project, id ),
} );

/**
 * Forgets a named view.
 *
 * @category viewpoint
 */
export const viewpointRemove = /* @__PURE__ */ defineOperation( {
	id: 'viewpoint.remove',
	label: 'Remove View',
	undoable: true,
	run: ( project, { id }: { id: string } ) => viewpoints.removeViewpoint( project, id ),
} );

/**
 * Makes the camera the home view of the project, the one it opens with.
 *
 * @category viewpoint
 */
export const viewpointSetHome = /* @__PURE__ */ defineOperation( {
	id: 'viewpoint.setHome',
	label: 'Set Home View',
	undoable: true,
	available: needsViewer,
	run: ( project ) => viewpoints.setHomeViewpoint( project ),
} );
