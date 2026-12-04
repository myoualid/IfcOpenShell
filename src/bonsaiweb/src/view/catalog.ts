// This file was generated with the assistance of an AI coding tool.
//
// The view.* operations: the catalog entries of the view domain.

import { defineOperation, needsViewer, p } from '../catalog/index.js';
import { fitView, frame, getCamera, look, setCamera } from './camera.js';
import { RENDER_MODES, setClipping, setOverlay, setShading, snapshot } from './display.js';

const settings = () => p.object().optional();

export default [
	defineOperation( {
		id: 'view.fit',
		label: 'Fit All',
		description: 'Move the camera to fit every model.',
		available: needsViewer,
		run: ( project ) => fitView( project ),
	} ),
	defineOperation( {
		id: 'view.frame',
		label: 'Frame Selection',
		description: 'Move the camera to fit the selection.',
		available: needsViewer,
		run: ( project ) => frame( project ),
	} ),
	defineOperation( {
		id: 'view.look',
		label: 'Look From Side',
		description: 'Look at the models from one side.',
		params: { side: p.enum( [ 'FRONT', 'BACK', 'LEFT', 'RIGHT', 'TOP', 'BOTTOM' ] ) },
		available: needsViewer,
		run: ( project, { side } ) => look( project, side ),
	} ),
	defineOperation( {
		id: 'view.setCamera',
		label: 'Set Camera',
		description: 'Move the camera, or switch it between perspective and orthographic. Only the keys given change. view.getCamera gives the current one.',
		params: {
			target: p.array( p.number() ).optional().describe( 'the point the camera looks at, [x, y, z]' ),
			distance: p.number().optional().describe( 'from the target' ),
			yaw: p.number().optional().describe( 'degrees' ),
			pitch: p.number().optional().describe( 'degrees' ),
			ortho: p.boolean().optional().describe( 'true is orthographic, false is perspective' ),
		},
		available: needsViewer,
		run: ( project, args ) => setCamera( project, { ...args, target: args.target as [ number, number, number ] | undefined } ),
	} ),
	defineOperation( {
		id: 'view.getCamera',
		label: 'Get Camera',
		description: 'The camera now: { target, distance, yaw, pitch, eye, ortho }.',
		kind: 'query',
		available: needsViewer,
		run: ( project ) => getCamera( project ),
	} ),
	defineOperation( {
		id: 'view.setOverlay',
		label: 'Set Overlays',
		description: 'Show or hide what the viewport draws over the models. Only the keys given change.',
		params: {
			grid: p.boolean().optional().describe( 'the ground grid' ),
			originAxes: p.boolean().optional().describe( 'the axes at the origin' ),
			selectionOutline: p.boolean().optional().describe( 'the outline around selected objects' ),
		},
		available: needsViewer,
		run: ( project, args ) => setOverlay( project, args ),
	} ),
	defineOperation( {
		id: 'view.setClipping',
		label: 'Set Clipping',
		description: 'Turn the section tool on or off, and set or remove the section cuts. Only the keys given change.',
		params: {
			enabled: p.boolean().optional().describe( 'true turns the section tool on' ),
			planes: p.array( p.object() ).optional().describe( 'the section cuts, as the viewer gives them; [] removes every cut' ),
		},
		available: needsViewer,
		run: ( project, args ) => setClipping( project, args ),
	} ),
	defineOperation( {
		id: 'view.setShading',
		label: 'Set Shading',
		description: 'Choose how surfaces are drawn, and change the shading, feature-line and ambient occlusion settings. Only the keys given change. The project remembers all but xray.',
		undoable: true,
		params: {
			mode: p.enum( RENDER_MODES ).optional().describe( 'how surfaces are drawn' ),
			shading: settings().describe( 'partial settings, as the setShading() of the viewer takes them' ),
			edges: settings().describe( 'partial feature-line settings; { antialias } smooths the lines' ),
			ambientOcclusion: settings().describe( 'partial ambient occlusion settings' ),
			xray: p.boolean().optional().describe( 'x-ray display, for this page only' ),
		},
		available: needsViewer,
		run: ( project, args ) => setShading( project, args ),
	} ),
	defineOperation( {
		id: 'view.snapshot',
		label: 'Snapshot',
		description: 'Render the view offscreen and return the image Blob. Without options, the size and background chosen in the preferences.',
		params: {
			options: p.object( {
				width: p.number().optional(),
				height: p.number().optional(),
				scale: p.number().optional(),
				transparent: p.boolean().optional(),
				background: p.color().optional(),
				type: p.string().optional().describe( 'image MIME type' ),
				quality: p.number().optional(),
			} ).optional().describe( 'the image to render' ),
		},
		available: needsViewer,
		run: ( project, { options } ) => snapshot( project, options ),
	} ),
];
