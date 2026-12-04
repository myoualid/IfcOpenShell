// This file was generated with the assistance of an AI coding tool.
//
// The progress bar in the footer, and what feeds it: the signals of the
// project. A signal is an occurrence, not data, so this is where signals
// belong: a load starting, a save done, a failure nobody awaited.

import { on } from '../project/signals.js';
import type { Project } from '../project/types.js';
import { StatusBar } from './gui.js';
import type { Progress } from './types.js';

export function createProgress( footer: HTMLElement ): Progress {

	const bar = new StatusBar( { initialText: 'Starting Bonsai Web…' } );
	bar.parentContainer = footer;
	return {
		show: ( message, ratio = null ) => void bar.update( ratio, message ),
		settle: ( message, delay = 700 ) => void ( message ? bar.settle( message, delay ) : bar.hide() ),
	};

}

const PHASES: Record<string, string> = {
	parsing: 'Parsing IFC',
	parsed: 'Parsed IFC',
	tessellating: 'Tessellating geometry',
	serializing: 'Writing .ifcview',
	complete: 'Conversion complete',
};

/**
 * Model loads, saves and failures, as the project reports them. Returns the
 * function that stops.
 */
export function followProgress( project: Project, progress: Progress ): () => void {

	const offs = [
		on( project, 'modelLoadStarted', ( payload ) => {

			if ( payload.phase !== undefined ) {

				const label = PHASES[ payload.phase ] ?? `Converting (${ payload.phase })`;
				progress.show( `${ label }${ payload.message ? ` — ${ payload.message }` : '' }`, payload.ratio ?? null );
				return;

			}

			progress.show( `Opening ${ payload.name?.split( '/' ).pop() ?? 'model' }…`, null );

		} ),
		on( project, 'modelLoaded', ( { modelId } ) => {

			const name = project.current.models.find( ( model ) => model.id === modelId )?.name ?? 'model';
			progress.settle( `Model loaded (${ name })`, 1200 );

		} ),
		on( project, 'liveIfcReady', ( { name } ) => progress.settle( `Ready — ${ name }`, 700 ) ),
		on( project, 'projectOpened', ( { name } ) => progress.settle( `Opened ${ name }`, 1200 ) ),
		on( project, 'projectSaved', ( { name, warnings } ) => progress.settle( warnings.length ? `Saved ${ name } with ${ warnings.length } warning(s)` : `Saved ${ name }`, 1500 ) ),
		on( project, 'error', ( { message } ) => progress.settle( message, 2500 ) ),
	];
	return () => offs.forEach( ( off ) => off() );

}
