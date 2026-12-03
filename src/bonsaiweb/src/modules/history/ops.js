// This file was generated with the assistance of an AI coding tool.

// The history.* operations.

import { Operation } from '../../core/operations.js';

class HistoryUndo extends Operation {

	static id = 'history.undo';
	static label = 'Undo';
	static description = 'Undo the last step: a change of the document, of an IFC file or of a plugin. Returns the id of the operation undone.';
	static recorded = false;

	poll( args, { state } ) {

		return state.get().session.history.undo > 0 || 'there is nothing to undo';

	}

	execute( args, { history } ) {

		return history.undo();

	}

}

class HistoryRedo extends Operation {

	static id = 'history.redo';
	static label = 'Redo';
	static description = 'Make the last undone step again. Returns the id of the operation done again.';
	static recorded = false;

	poll( args, { state } ) {

		return state.get().session.history.redo > 0 || 'there is nothing to redo';

	}

	execute( args, { history } ) {

		return history.redo();

	}

}

export default [ HistoryUndo, HistoryRedo ];
