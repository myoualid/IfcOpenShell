// This file was generated with the assistance of an AI coding tool.
//
// The camera. It belongs to the viewer and is not saved: a named view or the
// home view (viewpoint/) keeps one.
//
//   fitView( project );
//   look( project, 'TOP' );
//   setCamera( project, { distance: 20, ortho: true } );

import { viewerOf } from '../engine/access.js';
import type { ViewerCamera } from '../engine/viewer-api.js';
import { bonsaiError } from '../project/errors.js';
import type { Project, Vec3 } from '../project/types.js';

/** A side of the models to look from. */
export type Side = 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT' | 'TOP' | 'BOTTOM';

const SIDES: Readonly<Record<Side, number>> = /* @__PURE__ */ Object.freeze( { FRONT: 0, BACK: 1, LEFT: 2, RIGHT: 3, TOP: 4, BOTTOM: 5 } );


/** Fits every model. */
export function fitAll( project: Project ): void {

	viewerOf( project ).viewAll();

}

/** Fits the selection. */
export function fitSelection( project: Project ): void {

	viewerOf( project ).frameSelection();

}

/** Looks at the models from one side, or its number 0 to 5. */
export function lookFrom( project: Project, side: Side | number ): void {

	const id = typeof side === 'number' ? side : SIDES[ side ];
	if ( ! Number.isInteger( id ) || id < 0 || id > 5 ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown side "${ String( side ) }"` );
	viewerOf( project ).setStandardView( id );

}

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
export function setCamera( project: Project, change: CameraChange ): void {

	const api = viewerOf( project );
	const given = Object.entries( change ).filter( ( [ , value ] ) => value !== undefined );
	api.setCamera( { ...api.getCamera(), ...Object.fromEntries( given ) } );

}

/** The camera now: { target, distance, yaw, pitch, eye, ortho }. */
export function getCamera( project: Project ): ViewerCamera {

	return viewerOf( project ).getCamera();

}
