// This file was generated with the assistance of an AI coding tool.
//
// The named views of a context and its home view, the camera it opens
// with. Both are saved.

import { viewerOf } from '../engine/access.js';
import { bonsaiError } from '../context/errors.js';
import { newId } from '../context/paths.js';
import { update } from '../context/context.js';
import type { Camera, Context, View } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

// The camera of the viewer, as a view keeps it.
function cameraOf( context: Context ): Camera {

	const { target, distance, yaw, pitch, ortho } = viewerOf( context ).getCamera();
	return { target: [ ...target ], distance, yaw, pitch, ortho: Boolean( ortho ) };

}

/** Remembers the camera as a named view. Returns the view. */
export const saveViewpoint = /* @__PURE__ */ defineOperation( {
	id: 'saveViewpoint',
	label: 'Save View',
	undoable: true,
	available: needsViewer,
	run: ( context: Context, name?: string ): View => {

		const used = new Set( context.views.map( ( view ) => view.name ) );
		let index = context.views.length + 1;
		while ( used.has( `View ${ index }` ) ) index ++;
		const view: View = { id: newId(), name: name?.trim() || `View ${ index }`, camera: cameraOf( context ) };
		update( context, ( draft ) => {

			draft.views.push( view );

		} );
		return view;

	},
} );

/** Moves the camera to a named view, or to the home view with 'home'. */
export const restoreViewpoint = /* @__PURE__ */ defineOperation( {
	id: 'restoreViewpoint',
	label: 'Restore View',
	available: needsViewer,
	run: ( context: Context, id: string ): void => {

		const api = viewerOf( context );
		const camera = id === 'home' ? context.federation.homeView : context.views.find( ( view ) => view.id === id )?.camera;
		if ( ! camera ) throw bonsaiError( 'NOT_FOUND', `no view "${ id }"` );
		api.setCamera( camera );

	},
} );

/** Removes the saved view `id`. One revision. */
export const removeViewpoint = /* @__PURE__ */ defineOperation( {
	id: 'removeViewpoint',
	label: 'Remove View',
	undoable: true,
	run: ( context: Context, id: string ): void => {

		if ( ! context.views.some( ( view ) => view.id === id ) ) throw bonsaiError( 'NOT_FOUND', `no view "${ id }"` );
		update( context, ( draft ) => {

			draft.views = draft.views.filter( ( view ) => view.id !== id );

		} );

	},
} );

/** Makes the camera the home view, the one the context opens with. */
export const setHomeViewpoint = /* @__PURE__ */ defineOperation( {
	id: 'setHomeViewpoint',
	label: 'Set Home View',
	undoable: true,
	available: needsViewer,
	run: ( context: Context ): void => {

		const { ortho: _ortho, ...camera } = cameraOf( context );
		update( context, ( draft ) => {

			draft.federation.homeView = camera;

		} );

	},
} );
