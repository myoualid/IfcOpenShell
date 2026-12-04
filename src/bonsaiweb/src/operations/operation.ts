// This file was generated with the assistance of an AI coding tool.
//
// An operation: a function of the library as a user does it, with a label,
// when it can run, and whether it is one undo step. The ribbon, the panels
// and the plugins run operations; a page can call the functions directly.

import { bonsaiError, toBonsaiError } from '../project/errors.js';
import type { Project, UndoHooks } from '../project/types.js';

const ID = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;

/**
 * A function of the library as a user does it.
 *
 * @typeParam A - what `run` takes after the project; `void` when nothing
 * @typeParam R - what `run` gives back
 */
export interface Operation<A = void, R = unknown> {
	/** `domain.verb` in camelCase: it names the operation in an error */
	readonly id: string;
	/** the text of its button, and the name of its undo step */
	readonly label: string;
	/** a run is one undo step, when undo is attached */
	readonly undoable: boolean;
	/** true when it can run now, or the reason it cannot */
	available( project: Project ): true | string;
	/** does the work; `args` are those runOperation() was given */
	run( project: Project, args: A ): R | Promise<R>;
}

/** What {@link defineOperation} takes: `undoable` and `available` are optional. */
export type OperationSpec<A, R> = Pick<Operation<A, R>, 'id' | 'label' | 'run'> & Partial<Pick<Operation<A, R>, 'undoable' | 'available'>>;

/**
 * Makes an operation.
 *
 * ```ts
 * export const setRating = defineOperation( {
 *     id: 'fire.setRating',
 *     label: 'Set Fire Rating',
 *     undoable: true,
 *     available: ( project ) => ( project.current.active ? true : 'select a wall' ),
 *     run: ( project, { rating }: { rating: string } ) => writeRating( project, rating ),
 * } );
 * await runOperation( project, setRating, { rating: 'REI60' } );
 * ```
 */
export function defineOperation<A = void, R = unknown>( spec: OperationSpec<A, R> ): Operation<A, R> {

	if ( ! ID.test( spec.id ) ) throw new TypeError( `defineOperation: "${ spec.id }" is not domain.verb in camelCase` );
	return Object.freeze( { undoable: false, available: (): true => true, ...spec } );

}

/** The arguments of a run: none when the operation takes none, or when they are all optional. */
export type RunArgs<A> = undefined extends A ? [ args?: A ] : [ args: A ];

/**
 * Runs an operation: asks whether it can run, and runs it. An undoable one
 * is one undo step when undo is attached.
 *
 * @throws a `BonsaiError`: `NOT_ALLOWED` with the reason when it cannot run
 * now, or what the operation threw, with the operation's id
 */
export async function runOperation<A, R>( project: Project, operation: Operation<A, R>, ...[ args ]: RunArgs<A> ): Promise<R> {

	try {

		const available = operation.available( project );
		if ( available !== true ) throw bonsaiError( 'NOT_ALLOWED', available || 'not available now' );
		const undo = project.attached.get( 'undo' ) as UndoHooks | undefined;
		const go = (): R | Promise<R> => operation.run( project, args as A );
		return await ( operation.undoable && undo ? undo.step( operation.label, go ) : go() );

	} catch ( error ) {

		throw toBonsaiError( error, operation.id );

	}

}

/** `available` for an operation that needs the viewer. */
export const needsViewer = ( project: Project ): true | string => ( project.engine?.alive && project.engine.viewer ? true : 'the viewer is not ready' );

/** `available` for an operation that needs an engine, with or without a viewer. */
export const needsEngine = ( project: Project ): true | string => ( project.engine?.alive ? true : 'the project has no engine' );
