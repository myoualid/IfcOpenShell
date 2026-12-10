// This file was generated with the assistance of an AI coding tool.
//
// The camera. It belongs to the viewer and is not saved: a named view or the
// home view (./viewpoints.ts) keeps one.

import { viewerOf } from '../engine/access.js';
import type { ViewerCamera } from '../engine/viewer-api.js';
import type { Context, Vec3 } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

/** A side of the models to look from. */
export type Side = 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT' | 'TOP' | 'BOTTOM';

const SIDES: Readonly<Record<Side, number>> = /* @__PURE__ */ Object.freeze( { FRONT: 0, BACK: 1, LEFT: 2, RIGHT: 3, TOP: 4, BOTTOM: 5 } );


/**
 * Moves the camera so that all models fill the view.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, fitAll, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * fitAll( context );   // the camera shows every model
 * ```
 *
 * @function
 */
export const fitAll = /* @__PURE__ */ defineOperation( {
	id: 'fitAll',
	label: 'Fit All',
	available: needsViewer,
	run: ( context: Context ): void => {

		viewerOf( context ).viewAll();

	},
} );

/**
 * Moves the camera so that the selected elements fill the view.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, fitSelection, loadModel, selectByClass } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await selectByClass( context, 'IfcStair' );
 * fitSelection( context );   // the camera shows the selected elements
 * ```
 *
 * @function
 */
export const fitSelection = /* @__PURE__ */ defineOperation( {
	id: 'fitSelection',
	label: 'Fit Selection',
	available: needsViewer,
	run: ( context: Context ): void => {

		viewerOf( context ).frameSelection();

	},
} );

/**
 * Looks at the models from one side.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, lookFrom } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * lookFrom( context, 'TOP' );   // FRONT, BACK, LEFT, RIGHT, TOP or BOTTOM
 * ```
 *
 * @function
 */
export const lookFrom = /* @__PURE__ */ defineOperation( {
	id: 'lookFrom',
	label: 'Look From Side',
	available: needsViewer,
	run: ( context: Context, side: Side ): void => {

		viewerOf( context ).setStandardView( SIDES[ side ] );

	},
} );

/** What setCamera() changes: the keys given; the others stay. */
export interface CameraChange {
	target?: Vec3;
	distance?: number;
	yaw?: number;
	pitch?: number;
	/** orthographic, or perspective with false */
	ortho?: boolean;
}

/**
 * Moves the camera, or switches its projection. Only the keys given change.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setCamera } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setCamera( context, { target: [ 0, 0, 3 ], distance: 40, yaw: 45, pitch: 30 } );
 * setCamera( context, { ortho: true } );   // only the keys given change
 * ```
 *
 * @function
 */
export const setCamera = /* @__PURE__ */ defineOperation( {
	id: 'setCamera',
	label: 'Set Camera',
	available: needsViewer,
	run: ( context: Context, change: CameraChange ): void => {

		const api = viewerOf( context );
		const given = Object.entries( change ).filter( ( [ , value ] ) => value !== undefined );
		api.setCamera( { ...api.getCamera(), ...Object.fromEntries( given ) } );

	},
} );

/**
 * The camera now: { target, distance, yaw, pitch, eye, ortho }.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, getCamera, loadModel, setCamera } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const camera = getCamera( context );
 * setCamera( context, { distance: camera.distance / 2 } );   // move two times nearer
 * ```
 */
export function getCamera( context: Context ): ViewerCamera {

	return viewerOf( context ).getCamera();

}
