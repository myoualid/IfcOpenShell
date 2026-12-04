// This file was generated with the assistance of an AI coding tool.
//
// The pointer mode: what a click in the viewport does.
//
//   setPointer( project, 'measure.length' );   // returns the measure readout

import { measureReadout, setMeasureMode } from '../engine/measurement.js';
import { setFlag, viewerOf } from '../engine/access.js';
import type { MeasureReadout } from '../engine/measurement.js';
import { bonsaiError } from '../project/errors.js';
import type { Project } from '../project/types.js';

/** What a click in the viewport does: select, fly, or measure. */
export type PointerMode = 'select' | 'fly' | 'measure.length' | 'measure.volume';

const POINTER_MODES: readonly PointerMode[] = /* @__PURE__ */ Object.freeze( [ 'select', 'fly', 'measure.length', 'measure.volume' ] );


/**
 * Select, fly, measure lengths from the points clicked, or give the volume
 * of the selection. Returns the measure readout.
 */
export function setPointer( project: Project, mode: PointerMode ): MeasureReadout {

	const api = viewerOf( project );
	if ( ! POINTER_MODES.includes( mode ) ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown mode "${ String( mode ) }"` );
	setFlag( mode === 'fly', () => api.flyActive(), () => api.toggleFly() );
	setMeasureMode( project, mode === 'measure.length' ? 'length' : mode === 'measure.volume' ? 'volume' : null );
	return measureReadout( project );

}
