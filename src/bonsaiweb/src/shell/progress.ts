// This file was generated with the assistance of an AI coding tool.
//
// What feeds the progress bar in the footer: the signals of the context. A
// signal is an occurrence, not data, so this is where signals belong: a
// load starting, a save done, a failure nobody awaited.

import { on } from '../context/signals.js';
import type { Context } from '../context/types.js';
import type { Progress } from './types.js';

const PHASES: Record<string, string> = {
	parsing: 'Parsing IFC',
	parsed: 'Parsed IFC',
	tessellating: 'Tessellating geometry',
	serializing: 'Writing .ifcview',
	complete: 'Conversion complete',
};

/**
 * Shows the model loads, the saves and the failures that the context reports.
 * Returns a function that stops it.
 */
export function followProgress( context: Context, progress: Progress ): () => void {

	const offs = [
		on( context, 'modelLoadStarted', ( payload ) => {

			if ( payload.phase !== undefined ) {

				const label = PHASES[ payload.phase ] ?? `Converting (${ payload.phase })`;
				progress.show( `${ label }${ payload.message ? ` — ${ payload.message }` : '' }`, payload.ratio ?? null );
				return;

			}

			progress.show( `Opening ${ payload.name?.split( '/' ).pop() ?? 'model' }…`, null );

		} ),
		on( context, 'modelLoaded', ( { modelId } ) => {

			const name = context.models.find( ( model ) => model.id === modelId )?.name ?? 'model';
			progress.settle( `Model loaded (${ name })`, 1200 );

		} ),
		on( context, 'liveIfcReady', ( { name } ) => progress.settle( `Ready — ${ name }`, 700 ) ),
		on( context, 'contextOpened', ( { name } ) => progress.settle( `Opened ${ name }`, 1200 ) ),
		on( context, 'contextSaved', ( { name, warnings } ) => progress.settle( warnings.length ? `Saved ${ name } with ${ warnings.length } warning(s)` : `Saved ${ name }`, 1500 ) ),
		on( context, 'error', ( { message } ) => progress.settle( message, 2500 ) ),
	];
	return () => offs.forEach( ( off ) => off() );

}
