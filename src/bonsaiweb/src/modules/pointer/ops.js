// This file was generated with the assistance of an AI coding tool.

// The pointer.* operations: what a click in the viewport does.

import { viewerReady, ViewerOperation, setFlag } from '../../core/viewer-operation.js';

const MODES = Object.freeze( [ 'select', 'fly', 'measure.length', 'measure.volume' ] );

/**
 * @typedef {object} PointerSetArgs
 * @property {'select'|'fly'|'measure.length'|'measure.volume'} mode what a click does
 */
class PointerSet extends ViewerOperation {

	static id = 'pointer.set';
	static label = 'Set Pointer Mode';
	static description = 'Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout.';

	/** @param {PointerSetArgs} args */
	poll( { mode }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return MODES.includes( mode ) || `unknown mode "${ mode }"`;

	}

	/**
	 * @param {PointerSetArgs} args
	 * @returns {MeasureReadout} the measurement now
	 */
	execute( { mode }, { tool } ) {

		const api = tool.Viewer.api();
		const measure = mode.startsWith( 'measure.' ) ? mode.slice( 'measure.'.length ) : null;
		setFlag( api, mode === 'fly', 'flyActive', 'toggleFly' );
		if ( tool.Measure.mode() !== measure ) tool.Measure.setMode( measure );
		return tool.Measure.readout();

	}

}

export default [ PointerSet ];
