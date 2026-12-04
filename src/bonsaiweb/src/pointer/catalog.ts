// This file was generated with the assistance of an AI coding tool.
//
// The pointer.* operations: the catalog entries of the pointer domain.

import { defineOperation, needsViewer, p } from '../catalog/index.js';
import { POINTER_MODES, setPointer } from './index.js';

export default [
	defineOperation( {
		id: 'pointer.set',
		label: 'Set Pointer Mode',
		description: 'Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout.',
		params: { mode: p.enum( POINTER_MODES ).describe( 'what a click does' ) },
		available: needsViewer,
		run: ( project, { mode } ) => setPointer( project, mode ),
	} ),
];
