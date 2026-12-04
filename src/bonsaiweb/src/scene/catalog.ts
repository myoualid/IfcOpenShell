// This file was generated with the assistance of an AI coding tool.
//
// The scene.* operations: the catalog entries of the scene domain.

import { defineOperation, p } from '../catalog/index.js';
import { setGeoreference, setUnits, setWorld } from './index.js';

export default [
	defineOperation( {
		id: 'scene.setWorld',
		label: 'Set World',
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
		run: ( project, args ) => setWorld( project, args ),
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
];
