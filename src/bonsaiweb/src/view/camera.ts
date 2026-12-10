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


/** Fits every model. */
export const fitAll = /* @__PURE__ */ defineOperation( {
	id: 'fitAll',
	label: 'Fit All',
	available: needsViewer,
	run: ( context: Context ): void => {

		viewerOf( context ).viewAll();

	},
} );

/** Fits the selection. */
export const fitSelection = /* @__PURE__ */ defineOperation( {
	id: 'fitSelection',
	label: 'Fit Selection',
	available: needsViewer,
	run: ( context: Context ): void => {

		viewerOf( context ).frameSelection();

	},
} );

/** Looks at the models from one side. */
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

/** Moves the camera, or switches its projection. Only the keys given change. */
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

/** The camera now: { target, distance, yaw, pitch, eye, ortho }. */
export function getCamera( context: Context ): ViewerCamera {

	return viewerOf( context ).getCamera();

}
