// This file was generated with the assistance of an AI coding tool.
//
// The named views of a project and its home view, the
// camera it opens with. Both are saved.
//
//   const view = saveView( project, 'Entrance' );
//   restoreView( project, view.id );
//   restoreView( project, 'home' );

import { viewerOf } from '../engine/access.js';
import { bonsaiError } from '../project/errors.js';
import { newId } from '../project/paths.js';
import { update } from '../project/project.js';
import type { Camera, Project, View } from '../project/types.js';

// The camera of the viewer, as a view keeps it.
function cameraOf( project: Project ): Camera {

	const { target, distance, yaw, pitch, ortho } = viewerOf( project ).getCamera();
	return { target: [ ...target ], distance, yaw, pitch, ortho: Boolean( ortho ) };

}

/** Remembers the camera as a named view. Returns the view. */
export function saveViewpoint( project: Project, name?: string ): View {

	const used = new Set( project.saved.views.map( ( view ) => view.name ) );
	let index = project.saved.views.length + 1;
	while ( used.has( `View ${ index }` ) ) index ++;
	const view: View = { id: newId(), name: String( name ?? '' ).trim() || `View ${ index }`, camera: cameraOf( project ) };
	update( project, ( draft ) => {

		draft.saved.views.push( view );

	} );
	return view;

}

/** Moves the camera to a named view, or to the home view with 'home'. */
export function restoreViewpoint( project: Project, id: string ): void {

	const api = viewerOf( project );
	const camera = id === 'home' ? project.saved.federation.homeView : project.saved.views.find( ( view ) => view.id === id )?.camera;
	if ( ! camera ) throw bonsaiError( 'NOT_FOUND', `no view "${ id }"` );
	api.setCamera( camera );

}

/** Removes the saved view `id`. One revision. */
export function removeViewpoint( project: Project, id: string ): void {

	if ( ! project.saved.views.some( ( view ) => view.id === id ) ) throw bonsaiError( 'NOT_FOUND', `no view "${ id }"` );
	update( project, ( draft ) => {

		draft.saved.views = draft.saved.views.filter( ( view ) => view.id !== id );

	} );

}

/** Makes the camera the home view, the one the project opens with. */
export function setHomeViewpoint( project: Project ): void {

	const { ortho: _ortho, ...camera } = cameraOf( project );
	update( project, ( draft ) => {

		draft.saved.federation.homeView = camera;

	} );

}
