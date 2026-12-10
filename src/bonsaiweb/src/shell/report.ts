// This file was generated with the assistance of an AI coding tool.
//
// The GUI's edge for failures. A button, a checkbox or a shortcut has no
// caller to throw to, so the shell catches here. A cancel says nothing. Any
// other failure goes to the `error` signal (the status bar shows it), and an
// unexpected one also to the console.

import { emit } from '../context/signals.js';
import { isBonsaiError } from '../context/errors.js';
import type { Context } from '../context/types.js';
import { runOperation } from '../undo/history.js';
import type { OperationInfo } from '../context/operation.js';

export function reportFailure( context: Context, source: string, error: unknown ): void {

	const failure = error as { name?: string, message?: string, cause?: unknown } | null;
	if ( failure?.name === 'AbortError' ) return;
	emit( context, 'error', { source, message: failure?.message ?? String( error ) } );
	if ( ! isBonsaiError( error ) || error.code === 'FAILED' ) console.error( `[bonsai] ${ source }:`, failure?.cause ?? error );

}

/**
 * Runs an operation for the GUI: resolves with its result, or with
 * undefined once a failure is reported.
 */
export async function runFromUi<A extends unknown[], R>( context: Context, operation: ( ( context: Context, ...args: A ) => R ) & OperationInfo, ...args: A ): Promise<Awaited<R> | undefined> {

	try {

		return await runOperation( context, operation, ...args );

	} catch ( error ) {

		reportFailure( context, operation.id, error );
		return undefined;

	}

}
