// This file was generated with the assistance of an AI coding tool.
//
// The measurement: the points of a length measurement. setPointer( context,
// 'measure.length' ) starts one (./pointer.ts). The measurement is in
// context.measure; each function returns the readout.

import { measureReadout, measurementOf, setMeasurement } from '../engine/measurement.js';
import { viewerOf } from '../engine/access.js';
import type { MeasureReadout } from '../engine/measurement.js';
import { bonsaiError } from '../context/errors.js';
import type { Context } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

export { measureReadout };
export type { MeasureReadout };

/**
 * Adds the surface point under a click on the canvas.
 *
 * @example
 * ```ts
 * import { addMeasurePoint, createContext, createEngine, loadModel, setPointer } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setPointer( context, 'measure.length' );
 * // x and y: pixels from the top-left corner of the viewer
 * await addMeasurePoint( context, { x: 300, y: 200 } );
 * const readout = await addMeasurePoint( context, { x: 500, y: 200 } );
 * console.log( readout.lines );   // the length, as text
 * ```
 *
 * @function
 */
export const addMeasurePoint = /* @__PURE__ */ defineOperation( {
	id: 'addMeasurePoint',
	label: 'Add Measure Point',
	available: needsViewer,
	run: async ( context: Context, click: { x: number, y: number } ): Promise<MeasureReadout> => {

		const api = viewerOf( context );
		if ( measurementOf( context ).mode !== 'length' ) throw bonsaiError( 'NOT_ALLOWED', 'measure a length first' );
		const hit = await api.pickSurface( click.x, click.y );
		if ( ! hit ) throw bonsaiError( 'NOT_FOUND', 'nothing under the click' );
		const m = measurementOf( context );
		if ( m.mode === 'length' ) setMeasurement( context, { ...m, points: [ ...m.points, hit.point ], normals: [ ...m.normals, hit.normal ] } );
		return measureReadout( context );

	},
} );

function measuring( context: Context ) {

	const m = measurementOf( context );
	if ( ! m.mode ) throw bonsaiError( 'NOT_ALLOWED', 'not measuring' );
	return m;

}

/**
 * Removes the last point.
 *
 * @example
 * ```ts
 * import { addMeasurePoint, createContext, createEngine, loadModel, setPointer, undoMeasurePoint } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setPointer( context, 'measure.length' );
 * await addMeasurePoint( context, { x: 300, y: 200 } );
 * console.log( undoMeasurePoint( context ).points.length );   // 0
 * ```
 *
 * @function
 */
export const undoMeasurePoint = /* @__PURE__ */ defineOperation( {
	id: 'undoMeasurePoint',
	label: 'Undo Measure Point',
	available: needsViewer,
	run: ( context: Context ): MeasureReadout => {

		const m = measuring( context );
		setMeasurement( context, { ...m, points: m.points.slice( 0, - 1 ), normals: m.normals.slice( 0, - 1 ) } );
		return measureReadout( context );

	},
} );

/**
 * Removes every point.
 *
 * @example
 * ```ts
 * import { clearMeasure, createContext, createEngine, loadModel, setPointer } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setPointer( context, 'measure.length' );
 * clearMeasure( context );   // the mode stays; the points go
 * ```
 *
 * @function
 */
export const clearMeasure = /* @__PURE__ */ defineOperation( {
	id: 'clearMeasure',
	label: 'Clear Measure',
	available: needsViewer,
	run: ( context: Context ): MeasureReadout => {

		const m = measuring( context );
		setMeasurement( context, { ...m, points: [], normals: [] } );
		return measureReadout( context );

	},
} );
