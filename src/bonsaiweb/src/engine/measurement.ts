// This file was generated with the assistance of an AI coding tool.
//
// The measurement of a context, in context.measure.
// The viewer measures: pickSurface() gives the point and normal under a
// click, measure() the readout of the points, volumeOf() the volume of
// objects. view/pointer.ts and view/measure.ts change it, and the engine
// makes the volume follow the selection (./engine.ts), so it is here.

import { update } from '../context/context.js';
import type { Measurement, Context, Vec3 } from '../context/types.js';
import type { MeasureSegment } from './viewer-api.js';

export const MEASURE_MODES = /* @__PURE__ */ Object.freeze( [ 'length', 'volume' ] as const );

export type MeasureMode = typeof MEASURE_MODES[ number ];

/**
 * What a panel draws: the points, the text lines, and the segments with
 * their label at the middle.
 */
export interface MeasureReadout {
	mode: MeasureMode | null;
	points: Vec3[];
	lines: string[];
	segments: MeasureSegment[];
}

const blank = ( mode: MeasureMode | null ): Measurement => ( { mode, points: [], normals: [], volume: null } );

export const measurementOf = ( context: Context ): Measurement => context.measure ?? blank( null );

export function setMeasurement( context: Context, measurement: Measurement ): void {

	update( context, ( draft ) => {

		draft.measure = measurement;

	} );

}

/** In volume mode, the volume of these viewer objects (the selection when not given). */
export function syncVolume( context: Context, given?: number[] ): void {

	const api = context.engine?.viewer;
	const measurement = measurementOf( context );
	if ( measurement.mode !== 'volume' || ! api ) return;
	const ids = given ?? api.getSelection();
	setMeasurement( context, { ...measurement, volume: { total: api.volumeOf( ids ), count: ids.length } } );

}

/**
 * A blank measurement in this mode; null turns measuring off. The same mode
 * keeps the points.
 */
export function setMeasureMode( context: Context, mode: MeasureMode | null ): void {

	if ( measurementOf( context ).mode === mode ) return;
	setMeasurement( context, blank( mode ) );
	syncVolume( context );

}

/**
 * The measurement as the viewport shows it: its lines with their labels,
 * and the total.
 */
export function measureReadout( context: Context ): MeasureReadout {

	const { mode, points, normals, volume } = measurementOf( context );
	const api = context.engine?.viewer;
	if ( mode === 'length' ) {

		const { lines, segments } = api ? api.measure( points, normals ) : { lines: [], segments: [] };
		return { mode, points: points.map( ( p ) => [ ...p ] as Vec3 ), lines, segments };

	}

	if ( mode === 'volume' ) {

		const count = volume?.count ?? 0;
		const lines = [ `Volume: ${ ( volume?.total ?? 0 ).toFixed( 4 ) } m³  (${ count } ${ count === 1 ? 'object' : 'objects' })` ];
		return { mode, points: [], lines, segments: [] };

	}

	return { mode: null, points: [], lines: [], segments: [] };

}
