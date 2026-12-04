// This file was generated with the assistance of an AI coding tool.
//
// The measure.* operations: the catalog entries of the measure domain.

import { defineOperation, needsViewer, p } from '../catalog/index.js';
import { addPoint, clearMeasure, undoPoint } from './index.js';

export default [
	defineOperation( {
		id: 'measure.addPoint',
		label: 'Measure Click',
		description: 'Add a length measure point on the surface where the user clicked on the canvas. Returns the readout.',
		params: { click: p.object( { x: p.number(), y: p.number() } ).describe( 'a click in canvas pixels' ) },
		available: needsViewer,
		run: ( project, { click } ) => addPoint( project, click ),
	} ),
	defineOperation( {
		id: 'measure.undoPoint',
		label: 'Undo Measure Point',
		description: 'Remove the last measure point. Returns the readout.',
		available: needsViewer,
		run: ( project ) => undoPoint( project ),
	} ),
	defineOperation( {
		id: 'measure.clear',
		label: 'Clear Measure',
		description: 'Remove every measure point. Returns the readout.',
		available: needsViewer,
		run: ( project ) => clearMeasure( project ),
	} ),
];
