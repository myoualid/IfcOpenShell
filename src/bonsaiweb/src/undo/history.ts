// This file was generated with the assistance of an AI coding tool.
//
// Undo, for a page that wants it, and the step: the one way to edit IFC
// data. A step records the IFC changes and marks the files edited, with or
// without undo.

import type { File as IfcFile } from '@aeco-dev/ifcopenshell';
import { markFileEdited } from '../engine/access.js';
import { keepModels } from '../context/data.js';
import { on } from '../context/signals.js';
import { PAGE_FACTS, dataOf, replaceData, subscribe, update } from '../context/context.js';
import { bonsaiError, toBonsaiError } from '../context/errors.js';
import type { OperationInfo } from '../context/operation.js';
import type { Context, ContextData, PageFact } from '../context/types.js';

/**
 * A change to something that is not the context data or an IFC file, for
 * example the objects of a plugin. addUndo() records it.
 */
export interface UndoChange {
	/** puts the data back as it was before the change */
	undo: () => void;
	/** makes the change again */
	redo: () => void;
}

interface Edited {
	modelId: string;
	file: IfcFile;
}

interface UndoStep {
	label: string;
	// null when the data did not change
	before: ContextData | null;
	after: ContextData | null;
	files: Edited[];
	changes: UndoChange[];
}

interface OpenStep {
	label: string;
	before: ContextData;
	// the revision of the context when the step began
	revision: number;
	owned: Edited[];
	changes: UndoChange[];
}

interface History {
	limit: number;
	undos: UndoStep[];
	redos: UndoStep[];
	open: OpenStep | null;
	// true while undo or redo puts data back
	applying: boolean;
	detach: () => void;
}

// attachUndo() is the only code that sets context.history.
const historyOf = ( context: Context ): History | null => context.history as History | null;

const modelIdsOf = ( data: ContextData ): string => data.federation.models.map( ( model ) => model.id ).join( '\n' );

function counted( context: Context, history: History ): void {

	update( context, ( draft ) => {

		draft.undo = { undo: history.undos.length, redo: history.redos.length };

	} );

}

function record( context: Context, history: History, entry: UndoStep ): void {

	history.undos.push( entry );
	if ( history.undos.length > history.limit ) history.undos.shift();
	history.redos.length = 0;
	counted( context, history );

}

// Starts a transaction on each live file that has none.
function beginIfc( context: Context ): Edited[] {

	const owned: Edited[] = [];
	for ( const { modelId, file } of context.engine?.models.values() ?? [] ) {

		if ( ! file || file.transaction ) continue;
		file.beginTransaction();
		if ( file.transaction ) owned.push( { modelId, file } );

	}

	return owned;

}

// Ends the transactions of a step: reverts them all when the step failed.
// Else returns the files they changed, and keeps their records for undo
// when `remember`.
function endIfc( owned: Edited[], keep: boolean, remember: boolean ): Edited[] {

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

			if ( remember ) file.endTransaction();
			else file.transaction = null;
			changed.push( entry );

		} else {

			file.transaction = null;

		}

	}

	return changed;

}

/**
 * Records the steps of a context from now on. Returns a function that stops the
 * recording. A second call returns the same function.
 *
 * @param options - `limit`: the most undo steps it keeps (50)
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, loadModel, redo, setColor, undo } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const detach = attachUndo( context, { limit: 100 } );
 * await loadModel( context, '/model.ifc' );
 *
 * await setColor( context, '#d04040', '2O2Fr$t4X7Zf8NOew3FLOH' );
 * console.log( undo( context ) );   // 'Set Color'
 * console.log( redo( context ) );   // 'Set Color'
 * detach();
 * ```
 */
export function attachUndo( context: Context, { limit = 50 }: { limit?: number } = {} ): () => void {

	const attached = historyOf( context );
	if ( attached ) return attached.detach;
	const cleanups: Array<() => void> = [];
	const history: History = {
		limit,
		undos: [],
		redos: [],
		open: null,
		applying: false,
		detach: () => {

			for ( const cleanup of cleanups.splice( 0 ) ) cleanup();
			context.history = null;

		},
	};
	context.history = history;
	// the data after the last change that counted a revision: a change of a page fact counts none
	let last = dataOf( context );
	let revision = context.revision;
	cleanups.push(
		subscribe( context, ( p ) => Object.values( dataOf( p ) ), () => {

			if ( context.revision === revision ) return;
			revision = context.revision;
			const previous = last;
			last = dataOf( context );
			if ( history.open || history.applying ) return;
			if ( modelIdsOf( last ) !== modelIdsOf( previous ) ) return;
			// a click sets the active element after its lookup: it joins the step of the selection
			const top = history.undos.at( - 1 );
			const onlyActive = ( Object.keys( last ) as Array<keyof ContextData> ).every( ( key ) => key === 'active' || PAGE_FACTS.includes( key as PageFact ) || last[ key ] === previous[ key ] );
			if ( top && top.after === previous && onlyActive ) {

				top.after = last;
				return;

			}

			record( context, history, { label: 'change', before: previous, after: last, files: [], changes: [] } );

		} ),
		on( context, 'contextOpened', () => clearUndo( context ) ),
	);
	return history.detach;

}

/**
 * Runs `fn` as one step: the way to edit IFC data. The step marks each live
 * file that `fn` changed as edited, so a save writes it and the panels read
 * it again. If `fn` throws, the IFC changes are reverted. With undo
 * attached, the step is one undo step. A step inside a step joins the outer
 * one.
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, editPset, liveFile, loadModel, openLiveFile, step, undo } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * attachUndo( context );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 * await openLiveFile( context, modelId );
 *
 * // each IFC edit goes in a step: one undo step, and the file is marked edited
 * const wall = liveFile( context, modelId )!.byType( 'IfcWall' )[ 0 ];
 * await step( context, 'Set fire rating', () => editPset( wall, 'Pset_WallCommon', { FireRating: 'REI60' } ) );
 * undo( context );   // the property is as before
 * ```
 */
export async function step<T>( context: Context, label: string, fn: () => T | Promise<T> ): Promise<T> {

	const history = historyOf( context );
	if ( history?.open ) return fn();
	const open: OpenStep = { label, before: dataOf( context ), revision: context.revision, owned: beginIfc( context ), changes: [] };
	if ( history ) history.open = open;
	let result: T;
	try {

		result = await fn();

	} catch ( error ) {

		if ( history ) history.open = null;
		endIfc( open.owned, false, false );
		throw error;

	}

	const files = endIfc( open.owned, true, history !== null );
	for ( const { modelId } of files ) markFileEdited( context, modelId );
	if ( ! history ) return result;
	history.open = null;
	const after = dataOf( context );
	const changed = context.revision !== open.revision;
	if ( changed || files.length || open.changes.length ) {

		record( context, history, { label, before: changed ? open.before : null, after: changed ? after : null, files, changes: open.changes } );

	}

	return result;

}

/**
 * Runs an operation: it calls `available` first, then runs it. An undoable
 * operation is one step.
 *
 * @throws a `BonsaiError`: `NOT_ALLOWED` with the reason when it cannot run now, or what the operation threw, with the operation's id
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, isBonsaiError, loadModel, runOperation, setColor } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * attachUndo( context );
 * await loadModel( context, '/model.ifc' );
 *
 * try {
 *
 * 	// checks available() first, then runs as one undo step
 * 	await runOperation( context, setColor, '#d04040', '2O2Fr$t4X7Zf8NOew3FLOH' );
 *
 * } catch ( error ) {
 *
 * 	if ( isBonsaiError( error ) && error.code === 'NOT_ALLOWED' ) console.log( error.message );
 *
 * }
 * ```
 */
export async function runOperation<A extends unknown[], R>( context: Context, operation: ( ( context: Context, ...args: A ) => R ) & OperationInfo, ...args: A ): Promise<Awaited<R>> {

	try {

		const available = operation.available( context );
		if ( available !== true ) throw bonsaiError( 'NOT_ALLOWED', available || 'not available now' );
		const go = (): R => operation( context, ...args );
		return await ( operation.undoable ? step( context, operation.label, go ) : go() );

	} catch ( error ) {

		throw toBonsaiError( error, operation.id );

	}

}

/**
 * Adds a change made outside the context data and the IFC files to the step
 * that runs now. Outside a step, the change cannot be undone.
 *
 * @example
 * ```ts
 * import { addUndo, attachUndo, createContext, step, undo } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * attachUndo( context );
 *
 * // a change outside the context, in a step: undo calls undo(), redo calls redo()
 * const markers: string[] = [];
 * await step( context, 'Add a marker', () => {
 *
 * 	markers.push( 'A' );
 * 	addUndo( context, { undo: () => markers.pop(), redo: () => markers.push( 'A' ) } );
 *
 * } );
 * undo( context );
 * console.log( markers );   // []
 * ```
 */
export function addUndo( context: Context, change: UndoChange ): void {

	const open = historyOf( context )?.open;
	if ( open ) open.changes.push( change );
	else console.warn( '[bonsai] addUndo: a change made outside a step cannot be undone' );

}

// Reverts or makes again the IFC edits of a step, on the files still open.
function applyIfc( context: Context, entry: UndoStep, direction: 'undo' | 'redo' ): void {

	const files = direction === 'undo' ? [ ...entry.files ].reverse() : entry.files;
	for ( const { modelId, file } of files ) {

		if ( context.engine?.models.get( modelId )?.file !== file ) continue;
		file[ direction ]();
		markFileEdited( context, modelId );

	}

}

function move( context: Context, direction: 'undo' | 'redo' ): string | null {

	const history = historyOf( context );
	if ( ! history || history.open ) return null;
	const [ from, to ] = direction === 'undo' ? [ history.undos, history.redos ] : [ history.redos, history.undos ];
	const entry = from.pop();
	if ( ! entry ) return null;
	applyIfc( context, entry, direction );
	const changes = direction === 'undo' ? [ ...entry.changes ].reverse() : entry.changes;
	for ( const change of changes ) change[ direction ]();
	const data = direction === 'undo' ? entry.before : entry.after;
	if ( data ) {

		history.applying = true;
		try {

			replaceData( context, keepModels( data, dataOf( context ) ) );

		} finally {

			history.applying = false;

		}

	}

	to.push( entry );
	counted( context, history );
	return entry.label;

}

/**
 * Undoes the last step. Returns its label, or null when there is no step or
 * when a step is running.
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, hideAll, loadModel, undo } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * attachUndo( context );
 * await loadModel( context, '/model.ifc' );
 *
 * await hideAll( context );
 * console.log( undo( context ) );   // 'Hide All'; null when there is nothing to undo
 * ```
 */
export const undo = ( context: Context ): string | null => move( context, 'undo' );

/**
 * Redoes the last undone step. Returns its label, or null when there is no step
 * or when a step is running.
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, hideAll, loadModel, redo, undo } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * attachUndo( context );
 * await loadModel( context, '/model.ifc' );
 *
 * await hideAll( context );
 * undo( context );
 * console.log( redo( context ) );   // 'Hide All'; null when there is nothing to redo
 * ```
 */
export const redo = ( context: Context ): string | null => move( context, 'redo' );

/**
 * The labels of the steps that undo and redo can take, oldest first.
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, hideAll, loadModel, undo, undoHistory } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * attachUndo( context );
 * await loadModel( context, '/model.ifc' );
 *
 * await hideAll( context );
 * undo( context );
 * console.log( undoHistory( context ) );   // { undos: [], redos: [ 'Hide All' ] }
 * ```
 */
export const undoHistory = ( context: Context ): { undos: string[], redos: string[] } => ( { undos: historyOf( context )?.undos.map( ( entry ) => entry.label ) ?? [], redos: historyOf( context )?.redos.map( ( entry ) => entry.label ) ?? [] } );

/**
 * Forgets every step.
 *
 * @example
 * ```ts
 * import { attachUndo, clearUndo, createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * attachUndo( context );
 * await loadModel( context, '/model.ifc' );
 *
 * clearUndo( context );
 * console.log( context.undo );   // { undo: 0, redo: 0 }
 * ```
 */
export function clearUndo( context: Context ): void {

	const history = historyOf( context );
	if ( ! history ) return;
	history.undos.length = 0;
	history.redos.length = 0;
	for ( const model of context.engine?.models.values() ?? [] ) {

		if ( ! model.file ) continue;
		model.file.history = [];
		model.file.future = [];

	}

	counted( context, history );

}
