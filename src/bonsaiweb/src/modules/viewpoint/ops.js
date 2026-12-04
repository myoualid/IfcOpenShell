// This file was generated with the assistance of an AI coding tool.

// The viewpoint.* operations.

import { Operation } from '../../core/operations.js';
import { addView } from '../../core/state.js';

// VIEWPOINTS: the named views of the project.

/**
 * @typedef {object} ViewpointNewArgs
 * @property {string} [name] the view name
 */
class ViewpointNew extends Operation {

	static id = 'viewpoint.new';
	static label = 'Save View';
	static description = 'Remember the camera as a named view in the project. Returns the view.';
	static undoable = true;

	poll( args, { tool } ) {

		return tool.Viewer.api() ? true : 'the viewer is not ready';

	}

	/**
	 * @param {ViewpointNewArgs} args
	 * @returns {{ id: string, name: string, camera: Camera }} the new view
	 */
	execute( { name }, { tool, state } ) {

		const camera = tool.Viewer.api().getCamera();
		let view = null;
		state.update( ( draft ) => {

			view = addView( draft, name, { target: [ ...camera.target ], distance: camera.distance, yaw: camera.yaw, pitch: camera.pitch, ortho: Boolean( camera.ortho ) } );

		} );
		return view;

	}

}

/**
 * @typedef {object} ViewpointRestoreArgs
 * @property {string} id a view id, or home
 */
class ViewpointRestore extends Operation {

	static id = 'viewpoint.restore';
	static label = 'Restore View';
	static description = 'Move the camera to a named view, or to the home view with "home".';

	/** @param {ViewpointRestoreArgs} args */
	poll( { id }, { tool, state } ) {

		if ( ! tool.Viewer.api() ) return 'the viewer is not ready';
		const { project, views } = state.get();
		const found = id === 'home' ? project.homeView : views.find( ( view ) => view.id === id );
		return Boolean( found ) || `no view "${ id }"`;

	}

	/** @param {ViewpointRestoreArgs} args */
	execute( { id }, { tool, state } ) {

		const { project, views } = state.get();
		const camera = id === 'home' ? project.homeView : views.find( ( view ) => view.id === id ).camera;
		tool.Viewer.api().setCamera( camera );

	}

}

/**
 * @typedef {object} ViewpointRemoveArgs
 * @property {string} id the view id
 */
class ViewpointRemove extends Operation {

	static id = 'viewpoint.remove';
	static label = 'Remove View';
	static description = 'Forget a named view.';
	static undoable = true;

	/** @param {ViewpointRemoveArgs} args */
	execute( { id }, { state } ) {

		state.update( ( draft ) => {

			draft.views = draft.views.filter( ( view ) => view.id !== id );

		} );

	}

}

class ViewpointSetHome extends Operation {

	static id = 'viewpoint.setHome';
	static label = 'Set Home View';
	static description = 'Make the camera the home view of the project, the one it opens with.';
	static undoable = true;

	poll( args, { tool } ) {

		return tool.Viewer.api() ? true : 'the viewer is not ready';

	}

	execute( args, { tool, state } ) {

		const camera = tool.Viewer.api().getCamera();
		state.update( ( draft ) => {

			draft.project.homeView = { target: [ ...camera.target ], distance: camera.distance, yaw: camera.yaw, pitch: camera.pitch };

		} );

	}

}

export default [ ViewpointNew, ViewpointRestore, ViewpointRemove, ViewpointSetHome ];
