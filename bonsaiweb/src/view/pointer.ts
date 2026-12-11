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

/**
 * What a click does now: a measure mode, fly or select.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, pointerOf, setPointer } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setPointer( context, 'fly' );
 * console.log( pointerOf( context ) );   // 'fly'
 * ```
 */
export function pointerOf( context: Pick<ContextData, 'measure' | 'viewerFlags'> ): PointerMode {

	if ( context.measure?.mode ) return `measure.${ context.measure.mode }`;
	return context.viewerFlags?.fly ? 'fly' : 'select';

}

/**
 * Sets what a click in the viewport does: select, fly, measure lengths between
 * the clicked points, or give the volume of the selection. Returns the
 * measurement readout.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setPointer } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setPointer( context, 'measure.length' );   // select, fly, measure.length or measure.volume
 * ```
 *
 * @function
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
