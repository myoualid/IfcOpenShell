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
	/** a run is one undo step, when undo is attached */
	readonly undoable: boolean;
	/** true when it can run now, or the reason it cannot */
	available( context: Context ): true | string;
}

/**
 * A function of the library as a user does it: the function itself, with
 * the fields of {@link OperationInfo} on it.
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
	/** a run is one undo step; false when not given */
	undoable?: boolean;
	/** true when it can run now, or the reason it cannot; always true when not given */
	available?: ( context: Context ) => true | string;
	/** the function: it becomes the operation */
	run: F;
}

/**
 * Makes an operation: `run`, with the other fields on it.
 */
export function defineOperation<F extends OperationRun>( { id, label, undoable = false, available = () => true, run }: OperationSpec<F> ): Operation<F> {

	return Object.assign( run, { id, label, undoable, available } );

}

/** `available` for an operation that needs the viewer. */
export const needsViewer = ( context: Context ): true | string => ( context.engine?.alive && context.engine.viewer ? true : 'the viewer is not ready' );

/** `available` for an operation that needs an engine, with or without a viewer. */
export const needsEngine = ( context: Context ): true | string => ( context.engine?.alive ? true : 'the context has no engine' );
