// This file was generated with the assistance of an AI coding tool.
//
// The operations of the view domain: the camera, what the viewport draws,
// the named views, the scene settings, what a click does, the measurement
// and the preferences of the page.

import { fitAll, fitSelection, lookFrom, setCamera } from '../view/camera.js';
import type { CameraChange, Side } from '../view/camera.js';
import { setClipping, setOverlay, setShading, snapshot } from '../view/display.js';
import type { Clipping, Overlays, Shading, SnapshotOptions } from '../view/display.js';
import { addMeasurePoint, clearMeasure, undoMeasurePoint } from '../view/measure.js';
import { setPointer } from '../view/pointer.js';
import type { PointerMode } from '../view/pointer.js';
import { setPreferences } from '../view/preferences.js';
import type { Preferences } from '../view/preferences.js';
import { setBackground, setGeoreference, setUnits } from '../view/scene.js';
import type { Background } from '../view/scene.js';
import { removeViewpoint, restoreViewpoint, saveViewpoint, setHomeViewpoint } from '../view/viewpoints.js';
import type { FalseOrigin, Unit } from '../project/types.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * The operations on the camera and on what the viewport draws.
 *
 * @namespace
 */
export const view = Object.freeze( {
	/** Moves the camera to fit every model. */
	fitAll: defineOperation( {
		id: 'view.fitAll',
		label: 'Fit All',
		available: needsViewer,
		run: ( project ) => fitAll( project ),
	} ),
	/** Moves the camera to fit the selection. */
	fitSelection: defineOperation( {
		id: 'view.fitSelection',
		label: 'Fit Selection',
		available: needsViewer,
		run: ( project ) => fitSelection( project ),
	} ),
	/** Looks at the models from one side. */
	lookFrom: defineOperation( {
		id: 'view.lookFrom',
		label: 'Look From Side',
		available: needsViewer,
		run: ( project, { side }: { side: Side } ) => lookFrom( project, side ),
	} ),
	/** Moves the camera, or switches it between perspective and orthographic. Only the keys given change. */
	setCamera: defineOperation( {
		id: 'view.setCamera',
		label: 'Set Camera',
		available: needsViewer,
		run: ( project, change: CameraChange ) => setCamera( project, change ),
	} ),
	/** Shows or hides what the viewport draws over the models. Only the keys given change. */
	setOverlay: defineOperation( {
		id: 'view.setOverlay',
		label: 'Set Overlays',
		available: needsViewer,
		run: ( project, overlays: Overlays ) => setOverlay( project, overlays ),
	} ),
	/** Turns the section tool on or off, and sets or removes the cuts. Only the keys given change. */
	setClipping: defineOperation( {
		id: 'view.setClipping',
		label: 'Set Clipping',
		available: needsViewer,
		run: ( project, clipping: Clipping ) => setClipping( project, clipping ),
	} ),
	/** Chooses how surfaces are drawn and changes their settings. The project keeps all but x-ray. */
	setShading: defineOperation( {
		id: 'view.setShading',
		label: 'Set Shading',
		undoable: true,
		available: needsViewer,
		run: ( project, shading: Shading ) => setShading( project, shading ),
	} ),
	/** Renders the view offscreen and gives the image. Without options, the size and background of the preferences. */
	snapshot: defineOperation( {
		id: 'view.snapshot',
		label: 'Snapshot',
		available: needsViewer,
		run: ( project, options?: SnapshotOptions ) => snapshot( project, options ),
	} ),
} );

/**
 * The operations on the named views of the project.
 *
 * @namespace
 */
export const viewpoint = Object.freeze( {
	/** Remembers the camera as a named view in the project. */
	save: defineOperation( {
		id: 'viewpoint.save',
		label: 'Save View',
		undoable: true,
		available: needsViewer,
		run: ( project, { name }: { name?: string } = {} ) => saveViewpoint( project, name ),
	} ),
	/** Moves the camera to a named view, or to the home view with `home`. */
	restore: defineOperation( {
		id: 'viewpoint.restore',
		label: 'Restore View',
		available: needsViewer,
		run: ( project, { id }: { id: string } ) => restoreViewpoint( project, id ),
	} ),
	/** Forgets a named view. */
	remove: defineOperation( {
		id: 'viewpoint.remove',
		label: 'Remove View',
		undoable: true,
		run: ( project, { id }: { id: string } ) => removeViewpoint( project, id ),
	} ),
	/** Makes the camera the home view of the project, the one it opens with. */
	setHome: defineOperation( {
		id: 'viewpoint.setHome',
		label: 'Set Home View',
		undoable: true,
		available: needsViewer,
		run: ( project ) => setHomeViewpoint( project ),
	} ),
} );

/**
 * The operations on the settings that the project saves: background, unit, false origin.
 *
 * @namespace
 */
export const scene = Object.freeze( {
	/** Sets the background and the fog; the fog changes only the keys given. */
	setBackground: defineOperation( {
		id: 'scene.setBackground',
		label: 'Set Background',
		undoable: true,
		run: ( project, background: Background ) => setBackground( project, background ),
	} ),
	/** Sets the length unit of the federation. */
	setUnits: defineOperation( {
		id: 'scene.setUnits',
		label: 'Set Units',
		undoable: true,
		run: ( project, length: Partial<Unit> ) => setUnits( project, length ),
	} ),
	/** Moves the false origin that large coordinates are drawn relative to. */
	setGeoreference: defineOperation( {
		id: 'scene.setGeoreference',
		label: 'Set False Origin',
		undoable: true,
		run: ( project, origin: Partial<FalseOrigin> ) => setGeoreference( project, origin ),
	} ),
} );

/**
 * What a click in the viewport does.
 *
 * @namespace
 */
export const pointer = Object.freeze( {
	/** Chooses what a click does: select, fly, measure a length, or the volume of the selection. */
	set: defineOperation( {
		id: 'pointer.set',
		label: 'Set Pointer Mode',
		available: needsViewer,
		run: ( project, { mode }: { mode: PointerMode } ) => setPointer( project, mode ),
	} ),
} );

/**
 * The length measurement.
 *
 * @namespace
 */
export const measure = Object.freeze( {
	/** Adds a measure point on the surface under a click, in canvas pixels. */
	addPoint: defineOperation( {
		id: 'measure.addPoint',
		label: 'Add Measure Point',
		available: needsViewer,
		run: ( project, click: { x: number, y: number } ) => addMeasurePoint( project, click ),
	} ),
	/** Removes the last measure point. */
	undoPoint: defineOperation( {
		id: 'measure.undoPoint',
		label: 'Undo Measure Point',
		available: needsViewer,
		run: ( project ) => undoMeasurePoint( project ),
	} ),
	/** Removes every measure point. */
	clear: defineOperation( {
		id: 'measure.clear',
		label: 'Clear Measure',
		available: needsViewer,
		run: ( project ) => clearMeasure( project ),
	} ),
} );

/**
 * The preferences of the page, which the project does not save.
 *
 * @namespace
 */
export const preferences = Object.freeze( {
	/** Changes the preferences. Only the keys given change. */
	set: defineOperation( {
		id: 'preferences.set',
		label: 'Set Preferences',
		run: ( project, change: Preferences ) => setPreferences( project, change ),
	} ),
} );
