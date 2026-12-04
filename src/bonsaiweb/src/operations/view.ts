// This file was generated with the assistance of an AI coding tool.
//
// The operations on the camera and on what the viewport draws.
// One export for each operation, named after its id (view.x is viewX), so a
// bundler keeps only those a page uses.

import type { CameraChange, Side } from '../view/camera.js';
import type { Clipping, Overlays, Shading, SnapshotOptions } from '../view/display.js';
import * as camera from '../view/camera.js';
import * as display from '../view/display.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * Moves the camera to fit every model.
 *
 * @category view
 */
export const viewFitAll = /* @__PURE__ */ defineOperation( {
	id: 'view.fitAll',
	label: 'Fit All',
	available: needsViewer,
	run: ( project ) => camera.fitAll( project ),
} );

/**
 * Moves the camera to fit the selection.
 *
 * @category view
 */
export const viewFitSelection = /* @__PURE__ */ defineOperation( {
	id: 'view.fitSelection',
	label: 'Fit Selection',
	available: needsViewer,
	run: ( project ) => camera.fitSelection( project ),
} );

/**
 * Looks at the models from one side.
 *
 * @category view
 */
export const viewLookFrom = /* @__PURE__ */ defineOperation( {
	id: 'view.lookFrom',
	label: 'Look From Side',
	available: needsViewer,
	run: ( project, { side }: { side: Side } ) => camera.lookFrom( project, side ),
} );

/**
 * Moves the camera, or switches it between perspective and orthographic. Only the keys given change.
 *
 * @category view
 */
export const viewSetCamera = /* @__PURE__ */ defineOperation( {
	id: 'view.setCamera',
	label: 'Set Camera',
	available: needsViewer,
	run: ( project, change: CameraChange ) => camera.setCamera( project, change ),
} );

/**
 * Shows or hides what the viewport draws over the models. Only the keys given change.
 *
 * @category view
 */
export const viewSetOverlay = /* @__PURE__ */ defineOperation( {
	id: 'view.setOverlay',
	label: 'Set Overlays',
	available: needsViewer,
	run: ( project, overlays: Overlays ) => display.setOverlay( project, overlays ),
} );

/**
 * Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.
 *
 * @category view
 */
export const viewSetClipping = /* @__PURE__ */ defineOperation( {
	id: 'view.setClipping',
	label: 'Set Clipping',
	available: needsViewer,
	run: ( project, clipping: Clipping ) => display.setClipping( project, clipping ),
} );

/**
 * Chooses how surfaces are drawn and changes their settings. The project keeps all but x-ray.
 *
 * @category view
 */
export const viewSetShading = /* @__PURE__ */ defineOperation( {
	id: 'view.setShading',
	label: 'Set Shading',
	undoable: true,
	available: needsViewer,
	run: ( project, shading: Shading ) => display.setShading( project, shading ),
} );

/**
 * Renders the view offscreen and gives the image. Without options, the size and background of the preferences.
 *
 * @category view
 */
export const viewSnapshot = /* @__PURE__ */ defineOperation( {
	id: 'view.snapshot',
	label: 'Snapshot',
	available: needsViewer,
	run: ( project, options?: SnapshotOptions ) => display.snapshot( project, options ),
} );
