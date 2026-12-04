// This file was generated with the assistance of an AI coding tool.
//
// The GUI's edge for failures. A button, a checkbox or a shortcut has no
// caller to throw to, so the shell catches here. A cancel says nothing. Any
// other failure goes to the `error` signal (the status bar shows it), and an
// unexpected one also to the console.

import { run } from '../catalog/catalog.js';
import { emit } from '../project/signals.js';
import { isBonsaiError } from '../project/errors.js';
import type { Project } from '../project/types.js';

export function reportFailure( project: Project, source: string, error: unknown ): void {

	const failure = error as { name?: string, message?: string, cause?: unknown } | null;
	if ( failure?.name === 'AbortError' ) return;
	emit( project, 'error', { source, message: failure?.message ?? String( error ) } );
	if ( ! isBonsaiError( error ) || error.code === 'FAILED' ) console.error( `[bonsai] ${ source }:`, failure?.cause ?? error );

}

// Runs an operation for the GUI: resolves with its result, or with undefined
// once a failure is reported.
export function runFromUi( project: Project, id: string, args: Record<string, unknown> = {} ): Promise<unknown> {

	return run( project, id, args ).catch( ( error: unknown ) => {

		reportFailure( project, id, error );
		return undefined;

	} );

}
