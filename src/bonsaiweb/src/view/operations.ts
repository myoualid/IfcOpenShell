// This file was generated with the assistance of an AI coding tool.
//
// The operations of the view domain: the camera and the display (view.*),
// the named views (viewpoint.*), the scene settings (scene.*), the pointer
// mode (pointer.*), the measurement (measure.*) and the preferences
// (preferences.*). The ids keep those prefixes.

import { defineOperation, needsViewer } from '../catalog/operation.js';
import { p } from '../catalog/params.js';
import { fitAll, fitSelection, getCamera, lookFrom, setCamera } from './camera.js';
import { RENDER_MODES, setClipping, setOverlay, setShading, snapshot } from './display.js';
import { addMeasurePoint, clearMeasure, undoMeasurePoint } from './measure.js';
import { POINTER_MODES, setPointer } from './pointer.js';
import { NAV_PRESETS, setPreferences } from './preferences.js';
import { setGeoreference, setUnits, setBackground } from './scene.js';
import { removeViewpoint, restoreViewpoint, saveViewpoint, setHomeViewpoint } from './viewpoints.js';

const settings = () => p.object().optional();

export default [
	// view.*
	defineOperation( {
		id: 'view.fitAll',
		label: 'Fit All',
		description: 'Move the camera to fit every model.',
		available: needsViewer,
		run: ( project ) => fitAll( project ),
	} ),
	defineOperation( {
		id: 'view.fitSelection',
		label: 'Frame Selection',
		description: 'Move the camera to fit the selection.',
		available: needsViewer,
		run: ( project ) => fitSelection( project ),
	} ),
	defineOperation( {
		id: 'view.look',
		label: 'Look From Side',
		description: 'Look at the models from one side.',
		params: { side: p.enum( [ 'FRONT', 'BACK', 'LEFT', 'RIGHT', 'TOP', 'BOTTOM' ] ) },
		available: needsViewer,
		run: ( project, { side } ) => lookFrom( project, side ),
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

	// viewpoint.*
	defineOperation( {
		id: 'viewpoint.save',
		label: 'Save View',
		description: 'Remember the camera as a named view in the project. Returns the view.',
		undoable: true,
		params: { name: p.string().optional().describe( 'the view name' ) },
		available: needsViewer,
		run: ( project, { name } ) => saveViewpoint( project, name ),
	} ),
	defineOperation( {
		id: 'viewpoint.restore',
		label: 'Restore View',
		description: 'Move the camera to a named view, or to the home view with "home".',
		params: { id: p.string().describe( 'a view id, or home' ) },
		available: needsViewer,
		run: ( project, { id } ) => restoreViewpoint( project, id ),
	} ),
	defineOperation( {
		id: 'viewpoint.remove',
		label: 'Remove View',
		description: 'Forget a named view.',
		undoable: true,
		params: { id: p.string().describe( 'the view id' ) },
		run: ( project, { id } ) => removeViewpoint( project, id ),
	} ),
	defineOperation( {
		id: 'viewpoint.setHome',
		label: 'Set Home View',
		description: 'Make the camera the home view of the project, the one it opens with.',
		undoable: true,
		available: needsViewer,
		run: ( project ) => setHomeViewpoint( project ),
	} ),

	// scene.*
	defineOperation( {
		id: 'scene.setBackground',
		label: 'Set Background',
		description: 'Set the viewport background and the fog. The fog changes only the keys given. Returns { background, fog }.',
		undoable: true,
		params: {
			background: p.color().optional().describe( '#rrggbb' ),
			fog: p.object( {
				enabled: p.boolean().optional(),
				mode: p.string().optional(),
				near: p.number().optional(),
				far: p.number().optional(),
				density: p.number().optional(),
			} ).optional().describe( 'the fog keys to change' ),
		},
		run: ( project, args ) => setBackground( project, args ),
	} ),
	defineOperation( {
		id: 'scene.setUnits',
		label: 'Set Units',
		description: 'Set the length unit of the federation.',
		undoable: true,
		params: {
			length: p.object( {
				name: p.string().optional().describe( 'for example METRE' ),
				prefix: p.string().optional().describe( 'for example MILLI, or empty' ),
			} ).describe( 'the IFC length unit' ),
		},
		run: ( project, { length } ) => setUnits( project, length ),
	} ),
	defineOperation( {
		id: 'scene.setGeoreference',
		label: 'Set False Origin',
		description: 'Move the false origin that large coordinates are drawn relative to.',
		undoable: true,
		params: {
			origin: p.object( {
				xyz: p.array( p.number() ).optional().describe( '[x, y, z]' ),
				rzDeg: p.number().optional().describe( 'rotation about Z, in degrees' ),
			} ).describe( 'the new false origin' ),
		},
		run: ( project, { origin } ) => setGeoreference( project, { xyz: origin.xyz as [ number, number, number ] | undefined, rzDeg: origin.rzDeg } ),
	} ),

	// pointer.*
	defineOperation( {
		id: 'pointer.set',
		label: 'Set Pointer Mode',
		description: 'Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout.',
		params: { mode: p.enum( POINTER_MODES ).describe( 'what a click does' ) },
		available: needsViewer,
		run: ( project, { mode } ) => setPointer( project, mode ),
	} ),

	// measure.*
	defineOperation( {
		id: 'measure.addPoint',
		label: 'Add Measure Point',
		description: 'Add a length measure point on the surface where the user clicked on the canvas. Returns the readout.',
		params: { click: p.object( { x: p.number(), y: p.number() } ).describe( 'a click in canvas pixels' ) },
		available: needsViewer,
		run: ( project, { click } ) => addMeasurePoint( project, click ),
	} ),
	defineOperation( {
		id: 'measure.undoPoint',
		label: 'Undo Measure Point',
		description: 'Remove the last measure point. Returns the readout.',
		available: needsViewer,
		run: ( project ) => undoMeasurePoint( project ),
	} ),
	defineOperation( {
		id: 'measure.clear',
		label: 'Clear Measure',
		description: 'Remove every measure point. Returns the readout.',
		available: needsViewer,
		run: ( project ) => clearMeasure( project ),
	} ),

	// preferences.*
	defineOperation( {
		id: 'preferences.set',
		label: 'Set Preferences',
		description: 'Change the preferences of this page. Only the keys given change. Returns { navPreset, snapshot }.',
		params: {
			navPreset: p.enum( NAV_PRESETS ).optional().describe( 'which mouse buttons orbit, pan and select: the program whose controls to copy' ),
			snapshot: p.object( {
				size: p.enum( [ 'viewport', 'viewport2x', 'hd', 'uhd', 'uhd8k' ] ).optional().describe( 'viewport is the size on screen; the others are in pixels' ),
				transparent: p.boolean().optional().describe( 'true leaves the background clear' ),
			} ).optional().describe( 'the size and background that view.snapshot uses without options' ),
		},
		run: ( project, args ) => setPreferences( project, args ),
	} ),
];
