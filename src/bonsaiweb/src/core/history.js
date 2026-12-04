// This file was generated with the assistance of an AI coding tool.

// The undo steps of the session: bonsai.ops holds them (core/operations.js).
// Each run of an operation is one step at most; bonsai.ops.undo() and redo()
// move along the steps, and the operations history.undo and history.redo
// call them. The number of steps on each stack is context.history.
//
// Undo: an operation with `undoable = true` that changed bonsai.state is
// recorded with the state before and after. undo() puts the earlier state
// back; the viewer follows the state.
//
// IFC edits: each run records the changes to the live IFC files of
// the models in an ifcopenshell transaction. An operation that changed a
// file is one undo step, whatever its `undoable`; undo and redo revert or
// make again those changes with the state. An operation that fails puts
// the files back as they were.
//
// Other changes: an operation that changes something outside the state
// and the IFC files (a plugin's working copy) adds it to its step with
// ops.addUndo( { undo, redo } ). Undo and redo call those, last
// first, so Ctrl+Z is one history for everything the session changes. A
// function may return a promise; the plugin keeps its own calls in order.
//

import { keepModels } from './state.js';

// Starts a transaction on each live file that has none. Returns the files
// this run owns: an operation run by another one joins the outer one's.
function beginIfc( records ) {

	const owned = [];
	for ( const { modelId, file } of records ) {

		if ( ! file || file.transaction ) continue;
		file.beginTransaction();
		if ( file.transaction ) owned.push( { modelId, file } );

	}

	return owned;

}

// Ends the transactions of a run. Keeps those that changed a file (they are
// returned, for the undo step), or reverts them all when the run failed.
function endIfc( owned, keep ) {

	const changed = [];
	for ( const entry of owned ) {

		const { file } = entry;
		if ( file.transaction == null ) continue;
		if ( ! keep ) {

			try {

				file.discardTransaction();

			} catch ( error ) {

				console.error( 'history: could not revert the IFC changes of a failed operation:', error );

			}

			continue;

		}

		if ( file.transaction.operations.length ) {

			file.endTransaction();
			changed.push( entry );

		} else {

			file.transaction = null;

		}

	}

	return changed;

}

export class History {

	constructor( bonsai, { limit = 50 } = {} ) {

		this.bonsai = bonsai;
		this.limit = limit;
		this.undos = [];
		this.redos = [];
		// The { undo, redo } of the operation running, or null.
		this._changes = null;

	}

	// Starts the step of a run: a transaction on each live IFC file, and the
	// state as it is. Returns { commit(), discard() }. An operation run by
	// another one joins the outer step.
	begin( id, undoable ) {

		const before = this.bonsai.state.get();
		const owned = beginIfc( this.bonsai.tool.Models.list() );
		const outer = this._changes;
		const changes = outer ?? [];
		this._changes = changes;
		return {
			// The run ended: records the step when there is a change to keep.
			commit: () => {

				if ( ! outer ) this._changes = null;
				const after = this.bonsai.state.get();
				const files = endIfc( owned, true );
				const changed = undoable && after !== before;
				const others = outer ? [] : changes;
				if ( changed || files.length || others.length ) {

					this._record( id, changed ? before : null, changed ? after : null, files, others );

				}

			},
			// The run failed: the IFC files go back as they were.
			discard: () => {

				if ( ! outer ) this._changes = null;
				endIfc( owned, false );

			},
		};

	}

	// Adds { undo, redo } to the step of the operation that is running: a
	// change made outside the state and the IFC files (a plugin's working
	// copy). Outside an operation there is no step: the change is not undoable.
	addUndo( change ) {

		if ( this._changes ) this._changes.push( change );
		else console.warn( 'ops.addUndo: a change added outside an operation cannot be undone' );

	}

	// `before` and `after` are null when only IFC files changed. `files` are
	// the { modelId, file } whose transaction this step ended; `changes` the
	// { undo, redo } the operation added.
	_record( id, before, after, files = [], changes = [] ) {

		this.undos.push( { id, before, after, files, changes } );
		if ( this.undos.length > this.limit ) this.undos.shift();
		this.redos.length = 0;
		this._changed();

	}

	// True while an operation records IFC changes: undo waits for it to end.
	_busy() {

		return this.bonsai.tool.Models.list().some( ( record ) => record.file?.transaction );

	}

	// Reverts or makes again the IFC changes of a step, on files still open.
	_applyIfc( step, direction ) {

		const files = direction === 'undo' ? [ ...step.files ].reverse() : step.files;
		const { Ifc } = this.bonsai.tool;
		for ( const { modelId, file } of files ) {

			if ( Ifc.get( modelId ) !== file ) continue;
			file[ direction ]();
			Ifc.changed( modelId );

		}

	}

	// Undoes one step. Returns the id of its operation, or null when there is
	// none or an operation runs.
	undo() {

		if ( this._busy() ) return null;
		const step = this.undos.pop();
		if ( ! step ) return null;
		this._applyIfc( step, 'undo' );
		for ( const change of [ ...step.changes ].reverse() ) change.undo();
		if ( step.before ) this.bonsai.state.replace( keepModels( step.before, this.bonsai.state.get() ) );
		this.redos.push( step );
		this._changed();
		return step.id;

	}

	redo() {

		if ( this._busy() ) return null;
		const step = this.redos.pop();
		if ( ! step ) return null;
		this._applyIfc( step, 'redo' );
		for ( const change of step.changes ) change.redo();
		if ( step.after ) this.bonsai.state.replace( keepModels( step.after, this.bonsai.state.get() ) );
		this.undos.push( step );
		this._changed();
		return step.id;

	}

	// Forgets every step: opening a project and project.clear call it.
	clear() {

		this.undos.length = 0;
		this.redos.length = 0;
		for ( const record of this.bonsai.tool.Models.list() ) {

			if ( Array.isArray( record.file?.history ) ) {

				record.file.history = [];
				record.file.future = [];

			}

		}

		this._changed();

	}

	_changed() {

		this.bonsai.context.set( { history: { undo: this.undos.length, redo: this.redos.length } } );

	}

}
