// This file was generated with the assistance of an AI coding tool.
//
// The measurement: the points of a length measurement. setPointer( project,
// 'measure.length' ) starts one (./pointer.ts). The measurement is in
// project.current, never saved; each function returns the readout.
//
//   const readout = await addPoint( project, { x, y } );   // canvas pixels
//   readout.lines;                                          // [ 'Length: 5.000 m', … ]

import { measureReadout, measurementOf, setMeasurement } from '../engine/measurement.js';
import { viewerOf } from '../engine/access.js';
import type { MeasureReadout } from '../engine/measurement.js';
import { bonsaiError } from '../project/errors.js';
import type { Project } from '../project/types.js';

export { measureReadout };
export type { MeasureReadout };

/** Adds the surface point under a click on the canvas. */
export async function addMeasurePoint( project: Project, click: { x: number, y: number } ): Promise<MeasureReadout> {

	const api = viewerOf( project );
	if ( measurementOf( project ).mode !== 'length' ) throw bonsaiError( 'NOT_ALLOWED', 'measure a length first' );
	const hit = await api.pickSurface( click.x, click.y );
	if ( ! hit ) throw bonsaiError( 'NOT_FOUND', 'nothing under the click' );
	const m = measurementOf( project );
	if ( m.mode === 'length' ) setMeasurement( project, { ...m, points: [ ...m.points, hit.point ], normals: [ ...m.normals, hit.normal ] } );
	return measureReadout( project );

}

function measuring( project: Project ) {

	const m = measurementOf( project );
	if ( ! m.mode ) throw bonsaiError( 'NOT_ALLOWED', 'not measuring' );
	return m;

}

/** Removes the last point. */
export function undoMeasurePoint( project: Project ): MeasureReadout {

	const m = measuring( project );
	setMeasurement( project, { ...m, points: m.points.slice( 0, - 1 ), normals: m.normals.slice( 0, - 1 ) } );
	return measureReadout( project );

}

/** Removes every point. */
export function clearMeasure( project: Project ): MeasureReadout {

	const m = measuring( project );
	setMeasurement( project, { ...m, points: [], normals: [] } );
	return measureReadout( project );

}
