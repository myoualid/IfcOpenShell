// This file was generated with the assistance of an AI coding tool.
//
// An operation: a function of the library as a user does it. It is the
// function itself, with a label, when it can run, and whether it is one
// undo step. Call it as a function, or run it with runOperation() (undo/)
// to check `available` and to make it one step.

import type { Context } from './types.js';

/** The function of an operation: it takes the context first. */
export type OperationRun = ( context: Context, ...args: never[] ) => unknown;

/** The fields an operation has on its function. */
export interface OperationInfo {
	/** the name of the function: it names the operation in an error */
	readonly id: string;
	/** the text of its button, and the name of its undo step */
	readonly label: string;
	/** true: each run is one undo step, when undo is attached */
	readonly undoable: boolean;
	/**
	 * returns true when the operation can run now, else the reason why it
	 * cannot
	 */
	available( context: Context ): true | string;
}

/**
 * A library function that a ribbon button or a script can run: the function,
 * with the fields of {@link OperationInfo} on it.
 *
 * @typeParam F - the function
 */
export type Operation<F extends OperationRun = OperationRun> = F & OperationInfo;

/** What {@link defineOperation} takes: `undoable` and `available` are optional. */
export interface OperationSpec<F extends OperationRun> {
	/** the name of the function */
	id: string;
	/** the text of its button, and the name of its undo step */
	label: string;
	/** true: each run is one undo step. The default is false. */
	undoable?: boolean;
	/**
	 * returns true when the operation can run now, else the reason why it
	 * cannot. The default always returns true.
	 */
	available?: ( context: Context ) => true | string;
	/**
	 * the function. defineOperation() returns it with the other fields on it.
	 */
	run: F;
}

/**
 * Makes an operation: returns `run` with the other fields on it.
 *
 * @param spec - the id, the label, `undoable`, `available` and the function `run`
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, defineOperation, runOperation, undo, update } from '@aeco-dev/bonsaiweb';
 * import type { Context } from '@aeco-dev/bonsaiweb';
 *
 * const setDark = defineOperation( {
 * 	id: 'setDark',
 * 	label: 'Dark Background',     // the button text and the name of the undo step
 * 	undoable: true,               // each run is one undo step
 * 	run: ( context: Context ) => update( context, ( draft ) => {
 *
 * 		draft.render.background = '#101010';
 *
 * 	} ),
 * } );
 *
 * const context = createContext();
 * attachUndo( context );
 * await runOperation( context, setDark );
 * undo( context );                // the background is as before
 * ```
 */
export function defineOperation<F extends OperationRun>( { id, label, undoable = false, available = () => true, run }: OperationSpec<F> ): Operation<F> {

	return Object.assign( run, { id, label, undoable, available } );

}

/**
 * An `available` function: returns true when the context has an engine with a
 * viewer, else the reason.
 *
 * @example
 * ```ts
 * import { createContext, defineOperation, getCamera, needsViewer } from '@aeco-dev/bonsaiweb';
 * import type { Context } from '@aeco-dev/bonsaiweb';
 *
 * const logCamera = defineOperation( {
 * 	id: 'logCamera',
 * 	label: 'Log Camera',
 * 	available: needsViewer,
 * 	run: ( context: Context ) => console.log( getCamera( context ) ),
 * } );
 * console.log( logCamera.available( createContext() ) );   // 'the viewer is not ready'
 * ```
 */
export const needsViewer = ( context: Context ): true | string => ( context.engine?.alive && context.engine.viewer ? true : 'the viewer is not ready' );

/**
 * An `available` function: returns true when the context has an engine, with or
 * without a viewer, else the reason.
 *
 * @example
 * ```ts
 * import { createContext, defineOperation, needsEngine } from '@aeco-dev/bonsaiweb';
 * import type { Context } from '@aeco-dev/bonsaiweb';
 *
 * const countModels = defineOperation( {
 * 	id: 'countModels',
 * 	label: 'Count Models',
 * 	available: needsEngine,
 * 	run: ( context: Context ) => context.models.length,
 * } );
 * console.log( countModels.available( createContext() ) );   // 'the context has no engine'
 * ```
 */
export const needsEngine = ( context: Context ): true | string => ( context.engine?.alive ? true : 'the context has no engine' );
