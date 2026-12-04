// This file was generated with the assistance of an AI coding tool.

/**
 * Undo, for a page that wants it.
 *
 * ```ts
 * attachUndo( project );
 * await step( project, 'Paint walls', async () => {
 *     await setColor( project, walls, '#ff0000' );
 *     await isolate( project, walls );
 * } );
 * undo( project );                 // both changes go back as one step
 * ```
 *
 * Once attached, each change of project.saved is a step, and a step()
 * makes the changes made in it one step. A step also records the edits of
 * the live IFC files in an ifcopenshell transaction: undo reverts them, and
 * a step that throws puts the files back as they were. An IFC edit outside
 * a step cannot be undone.
 *
 * Models load and close outside the history: a change that adds or removes
 * a model is no step, and undo keeps the models that are there now. Opening
 * a project forgets every step. project.current.undo counts the steps.
 *
 * Import it from `@aeco-dev/bonsaiweb/undo`.
 *
 * @module undo
 */

import type { File as IfcFile } from 'ifcopenshell';
import { markFileEdited } from '../engine/access.js';
import { keepModels } from '../project/saved.js';
import { on } from '../project/signals.js';
import { replaceSaved, subscribe, update } from '../project/project.js';
import type { Project, Saved, UndoHooks } from '../project/types.js';

/** A change outside the saved branch and the IFC files: a plugin's own data. */
export interface UndoChange {
	undo: () => void;
	redo: () => void;
}

interface Edited {
	modelId: string;
	file: IfcFile;
}

interface UndoStep {
	label: string;
	// null when the saved branch did not change
	before: Saved | null;
	after: Saved | null;
	files: Edited[];
	changes: UndoChange[];
}

interface OpenStep {
	label: string;
	before: Saved;
	owned: Edited[];
	changes: UndoChange[];
}

interface History extends UndoHooks {
	limit: number;
	undos: UndoStep[];
	redos: UndoStep[];
	open: OpenStep | null;
	// true while undo or redo puts a saved branch back
	applying: boolean;
	detach: () => void;
}

const KEY = 'undo';

const historyOf = ( project: Project ): History | null => ( project.attached.get( KEY ) as History | undefined ) ?? null;

const modelIdsOf = ( saved: Saved | undefined ): string => ( saved?.federation.models ?? [] ).map( ( model ) => model.id ).join( '\n' );

function counted( project: Project, history: History ): void {

	update( project, ( draft ) => {

		draft.current.undo = { undo: history.undos.length, redo: history.redos.length };

	} );

}

function record( project: Project, history: History, entry: UndoStep ): void {

	history.undos.push( entry );
	if ( history.undos.length > history.limit ) history.undos.shift();
	history.redos.length = 0;
	counted( project, history );

}

// Starts a transaction on each live file that has none.
function beginIfc( project: Project ): Edited[] {

	const owned: Edited[] = [];
	for ( const { modelId, file } of project.engine?.models.values() ?? [] ) {

		if ( ! file || file.transaction ) continue;
		file.beginTransaction();
		if ( file.transaction ) owned.push( { modelId, file } );

	}

	return owned;

}

// Ends the transactions of a step: keeps those that changed a file, or
// reverts them all when the step failed. Returns the files it kept.
function endIfc( owned: Edited[], keep: boolean ): Edited[] {

	const changed: Edited[] = [];
	for ( const entry of owned ) {

		const { file } = entry;
		if ( ! file.transaction ) continue;
		if ( ! keep ) {

			try {

				file.discardTransaction();

			} catch ( error ) {

				console.error( '[bonsai] undo: could not revert the IFC changes of a failed step:', error );

			}

		} else if ( file.transaction.operations.length ) {

			file.endTransaction();
			changed.push( entry );

		} else {

			file.transaction = null;

		}

	}

	return changed;

}

/**
 * Records the steps of a project from now on. Returns the function that
 * stops; attaching again returns the same one.
 */
export function attachUndo( project: Project, { limit = 50 }: { limit?: number } = {} ): () => void {

	const attached = historyOf( project );
	if ( attached ) return attached.detach;
	const cleanups: Array<() => void> = [];
	const history: History = {
		limit,
		undos: [],
		redos: [],
		open: null,
		applying: false,
		step: ( label, fn ) => step( project, label, fn ),
		undo: () => undo( project ),
		redo: () => redo( project ),
		detach: () => {

			for ( const cleanup of cleanups.splice( 0 ) ) cleanup();
			project.attached.delete( KEY );

		},
	};
	project.attached.set( KEY, history );
	cleanups.push(
		subscribe( project, ( p ) => p.saved, ( next, previous ) => {

			if ( history.open || history.applying || ! previous ) return;
			if ( modelIdsOf( next ) !== modelIdsOf( previous ) ) return;
			record( project, history, { label: 'change', before: previous, after: next, files: [], changes: [] } );

		} ),
		on( project, 'projectOpened', () => clearUndo( project ) ),
	);
	return history.detach;

}

/**
 * Runs `fn` as one undo step. A step inside a step joins the outer one.
 * Without undo attached, it runs `fn`.
 */
export async function step<T>( project: Project, label: string, fn: () => T | Promise<T> ): Promise<T> {

	const history = historyOf( project );
	if ( ! history || history.open ) return fn();
	const open: OpenStep = { label, before: project.saved, owned: beginIfc( project ), changes: [] };
	history.open = open;
	let result: T;
	try {

		result = await fn();

	} catch ( error ) {

		history.open = null;
		endIfc( open.owned, false );
		throw error;

	}

	history.open = null;
	const files = endIfc( open.owned, true );
	for ( const { modelId } of files ) markFileEdited( project, modelId );
	const after = project.saved;
	const changed = after !== open.before;
	if ( changed || files.length || open.changes.length ) {

		record( project, history, { label, before: changed ? open.before : null, after: changed ? after : null, files, changes: open.changes } );

	}

	return result;

}

/**
 * Adds a change made outside the saved branch and the IFC files to the step
 * that runs. Outside a step it cannot be undone.
 */
export function addUndo( project: Project, change: UndoChange ): void {

	const open = historyOf( project )?.open;
	if ( open ) open.changes.push( change );
	else console.warn( '[bonsai] addUndo: a change made outside a step cannot be undone' );

}

// Reverts or makes again the IFC edits of a step, on the files still open.
function applyIfc( project: Project, entry: UndoStep, direction: 'undo' | 'redo' ): void {

	const files = direction === 'undo' ? [ ...entry.files ].reverse() : entry.files;
	for ( const { modelId, file } of files ) {

		if ( project.engine?.models.get( modelId )?.file !== file ) continue;
		file[ direction ]();
		markFileEdited( project, modelId );

	}

}

function move( project: Project, direction: 'undo' | 'redo' ): string | null {

	const history = historyOf( project );
	if ( ! history || history.open ) return null;
	const [ from, to ] = direction === 'undo' ? [ history.undos, history.redos ] : [ history.redos, history.undos ];
	const entry = from.pop();
	if ( ! entry ) return null;
	applyIfc( project, entry, direction );
	const changes = direction === 'undo' ? [ ...entry.changes ].reverse() : entry.changes;
	for ( const change of changes ) change[ direction ]();
	const saved = direction === 'undo' ? entry.before : entry.after;
	if ( saved ) {

		history.applying = true;
		try {

			replaceSaved( project, keepModels( saved, project.saved ) );

		} finally {

			history.applying = false;

		}

	}

	to.push( entry );
	counted( project, history );
	return entry.label;

}

/**
 * Undoes the last step. Returns its label, or null when there is none or a
 * step runs.
 */
export const undo = ( project: Project ): string | null => move( project, 'undo' );

export const redo = ( project: Project ): string | null => move( project, 'redo' );

/** Forgets every step. */
export function clearUndo( project: Project ): void {

	const history = historyOf( project );
	if ( ! history ) return;
	history.undos.length = 0;
	history.redos.length = 0;
	for ( const model of project.engine?.models.values() ?? [] ) {

		if ( ! model.file ) continue;
		model.file.history = [];
		model.file.future = [];

	}

	counted( project, history );

}
