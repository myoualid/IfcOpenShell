// This file was generated with the assistance of an AI coding tool.
//
// The viewpoint.* operations: the catalog entries of the viewpoint domain.

import { defineOperation, needsViewer, p } from '../catalog/index.js';
import { removeView, restoreView, saveView, setHomeView } from './index.js';

export default [
	defineOperation( {
		id: 'viewpoint.new',
		label: 'Save View',
		description: 'Remember the camera as a named view in the project. Returns the view.',
		undoable: true,
		params: { name: p.string().optional().describe( 'the view name' ) },
		available: needsViewer,
		run: ( project, { name } ) => saveView( project, name ),
	} ),
	defineOperation( {
		id: 'viewpoint.restore',
		label: 'Restore View',
		description: 'Move the camera to a named view, or to the home view with "home".',
		params: { id: p.string().describe( 'a view id, or home' ) },
		available: needsViewer,
		run: ( project, { id } ) => restoreView( project, id ),
	} ),
	defineOperation( {
		id: 'viewpoint.remove',
		label: 'Remove View',
		description: 'Forget a named view.',
		undoable: true,
		params: { id: p.string().describe( 'the view id' ) },
		run: ( project, { id } ) => removeView( project, id ),
	} ),
	defineOperation( {
		id: 'viewpoint.setHome',
		label: 'Set Home View',
		description: 'Make the camera the home view of the project, the one it opens with.',
		undoable: true,
		available: needsViewer,
		run: ( project ) => setHomeView( project ),
	} ),
];
