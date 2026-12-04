// This file was generated with the assistance of an AI coding tool.
//
// The length measurement.
// One export for each operation, named after its id (measure.x is measureX), so a
// bundler keeps only those a page uses.

import * as measuring from '../view/measure.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * Adds a measure point on the surface under a click, in canvas pixels.
 *
 * @category measure
 */
export const measureAddPoint = /* @__PURE__ */ defineOperation( {
	id: 'measure.addPoint',
	label: 'Add Measure Point',
	available: needsViewer,
	run: ( project, click: { x: number, y: number } ) => measuring.addMeasurePoint( project, click ),
} );

/**
 * Removes the last measure point.
 *
 * @category measure
 */
export const measureUndoPoint = /* @__PURE__ */ defineOperation( {
	id: 'measure.undoPoint',
	label: 'Undo Measure Point',
	available: needsViewer,
	run: ( project ) => measuring.undoMeasurePoint( project ),
} );

/**
 * Removes every measure point.
 *
 * @category measure
 */
export const measureClear = /* @__PURE__ */ defineOperation( {
	id: 'measure.clear',
	label: 'Clear Measure',
	available: needsViewer,
	run: ( project ) => measuring.clearMeasure( project ),
} );
