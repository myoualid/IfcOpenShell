// This file was generated with the assistance of an AI coding tool.
//
// The pointer mode: what a click in the viewport does.

import { measureReadout, setMeasureMode } from '../engine/measurement.js';
import { viewerOf } from '../engine/access.js';
import { setFlag } from '../engine/reconcile.js';
import type { MeasureReadout } from '../engine/measurement.js';
import type { Context, ContextData } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

/** What a click in the viewport does: select, fly, or measure. */
export type PointerMode = 'select' | 'fly' | 'measure.length' | 'measure.volume';

/** What a click does now: a measure mode, fly or select. */
export function pointerOf( context: Pick<ContextData, 'measure' | 'viewerFlags'> ): PointerMode {

	if ( context.measure?.mode ) return `measure.${ context.measure.mode }`;
	return context.viewerFlags?.fly ? 'fly' : 'select';

}

/**
 * Select, fly, measure lengths from the points clicked, or give the volume
 * of the selection. Returns the measure readout.
 */
export const setPointer = /* @__PURE__ */ defineOperation( {
	id: 'setPointer',
	label: 'Set Pointer Mode',
	available: needsViewer,
	run: ( context: Context, mode: PointerMode ): MeasureReadout => {

		const api = viewerOf( context );
		setFlag( mode === 'fly', () => api.flyActive(), () => api.toggleFly() );
		setMeasureMode( context, mode === 'measure.length' ? 'length' : mode === 'measure.volume' ? 'volume' : null );
		return measureReadout( context );

	},
} );
