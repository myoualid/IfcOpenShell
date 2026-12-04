// This file was generated with the assistance of an AI coding tool.

// The history.* operations.

import { Operation } from '../../core/operations.js';

class HistoryUndo extends Operation {

	static id = 'history.undo';
	static label = 'Undo';
	static description = 'Undo the last step: a change of the project, of an IFC file or of a plugin. Returns the id of the operation undone.';
	static recorded = false;

	poll( args, { context } ) {

		return context.get().history.undo > 0 || 'there is nothing to undo';

	}

	/** @returns {string | null} the id of the operation undone */
	execute( args, { ops } ) {

		return ops.undo();

	}

}

class HistoryRedo extends Operation {

	static id = 'history.redo';
	static label = 'Redo';
	static description = 'Make the last undone step again. Returns the id of the operation done again.';
	static recorded = false;

	poll( args, { context } ) {

		return context.get().history.redo > 0 || 'there is nothing to redo';

	}

	/** @returns {string | null} the id of the operation made again */
	execute( args, { ops } ) {

		return ops.redo();

	}

}

export default [ HistoryUndo, HistoryRedo ];
