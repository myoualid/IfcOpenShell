// This file was generated with the assistance of an AI coding tool.

// The GUI's edge for failures. An operation run rejects with a BonsaiError; a
// button, a checkbox or a shortcut has no caller to throw to, so the shell
// catches here. A cancel says nothing. Any other failure goes to the status
// bar (the `error` signal), and an unexpected one also to the console.

import { BonsaiError } from '../core/errors.js';

export function reportFailure( bonsai, source, error ) {

	if ( error?.name === 'AbortError' ) return;
	const message = error?.message ?? String( error );
	bonsai.signals.emit( 'error', { source, message } );
	if ( ! ( error instanceof BonsaiError ) || error.code === 'FAILED' ) console.error( `[bonsai] ${ source }:`, error?.cause ?? error );

}

// Runs an operation for the GUI: resolves with its result, or with undefined
// once a failure is reported.
export function runFromUi( bonsai, id, args ) {

	return bonsai.ops.run( id, args ).catch( ( error ) => {

		reportFailure( bonsai, id, error );
		return undefined;

	} );

}
