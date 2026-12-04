// This file was generated with the assistance of an AI coding tool.

// The measure.* operations. pointer.set starts a measurement. The
// measurement is in the context, not saved: each operation returns its readout.
// The viewer picks the points and makes the readout (tools/measure.js).

import { BonsaiError } from '../../core/errors.js';
import { ViewerOperation } from '../../core/viewer-operation.js';

/**
 * @typedef {object} MeasureAddPointArgs
 * @property {object} click A click in canvas pixels.
 * @property {number} click.x
 * @property {number} click.y
 */
class MeasureAddPoint extends ViewerOperation {

	static id = 'measure.addPoint';
	static label = 'Measure Click';
	static description = 'Add a length measure point on the surface where the user clicked on the canvas.';

	/**
	 * @param {MeasureAddPointArgs} args
	 * @returns {Promise<MeasureReadout>} the measurement now
	 */
	async execute( { click }, { tool } ) {

		if ( tool.Measure.mode() !== 'length' ) throw new BonsaiError( 'NOT_ALLOWED', 'measure a length first' );
		const hit = await tool.Measure.addPoint( click.x, click.y );
		if ( ! hit ) throw new BonsaiError( 'NOT_FOUND', 'nothing under the click' );
		return tool.Measure.readout();

	}

}

class MeasureUndoPoint extends ViewerOperation {

	static id = 'measure.undoPoint';
	static label = 'Undo Measure Point';
	static description = 'Remove the last measure point.';

	/** @returns {MeasureReadout} the measurement now */
	execute( args, { tool } ) {

		if ( ! tool.Measure.mode() ) throw new BonsaiError( 'NOT_ALLOWED', 'not measuring' );
		tool.Measure.undo();
		return tool.Measure.readout();

	}

}

class MeasureClear extends ViewerOperation {

	static id = 'measure.clear';
	static label = 'Clear Measure';
	static description = 'Remove every measure point.';

	/** @returns {MeasureReadout} the measurement now */
	execute( args, { tool } ) {

		if ( ! tool.Measure.mode() ) throw new BonsaiError( 'NOT_ALLOWED', 'not measuring' );
		tool.Measure.clear();
		return tool.Measure.readout();

	}

}

export default [ MeasureAddPoint, MeasureUndoPoint, MeasureClear ];
