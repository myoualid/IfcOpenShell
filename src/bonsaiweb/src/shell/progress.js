// This file was generated with the assistance of an AI coding tool.

// The Shell's progress bar in the footer, and what feeds it: model load
// signals of the session.

import { StatusBar } from '@aeco-dev/gui';

// show( message, ratio ): ratio 0 to 1, or null while the end is not known.
// settle( message, ms ): a last message, then the bar hides.
export function createProgress( footer ) {

	const bar = new StatusBar( { initialText: 'Starting Bonsai Web…' } );
	bar.parentContainer = footer;
	return {
		show: ( message, ratio = null ) => bar.update( ratio, message ),
		settle: ( message, delay = 700 ) => ( message ? bar.settle( message, delay ) : bar.hide() ),
	};

}

// Model loads, as the session reports them. Returns the function that stops.
export function bindModelProgress( bonsai, progress ) {

	const offs = [
		bonsai.signals.on( 'modelLoadStarted', ( payload ) => {

			if ( payload?.phase !== undefined ) {

				const label = payload.phase === 'parsing' ? 'Parsing IFC'
					: payload.phase === 'parsed' ? 'Parsed IFC'
						: payload.phase === 'tessellating' ? 'Tessellating geometry'
							: payload.phase === 'serializing' ? 'Writing .ifcview'
								: payload.phase === 'complete' ? 'Conversion complete'
									: `Converting (${ payload.phase })`;
				const suffix = payload.message ? ` — ${ payload.message }` : '';
				progress.show( `${ label }${ suffix }`, payload.ratio );
				return;

			}

			const name = payload?.name?.split?.( '/' ).pop() ?? 'model';
			progress.show( `Opening ${ name }…`, null );

		} ),
		bonsai.signals.on( 'modelLoaded', ( { modelId } ) => {

			const name = bonsai.tool.Models.get( modelId )?.name ?? 'model';
			progress.settle( `Model loaded (${ name })`, 1200 );

		} ),
		bonsai.signals.on( 'liveIfcReady', ( { name } ) => progress.settle( `Ready — ${ name ?? 'model' }`, 700 ) ),
		bonsai.signals.on( 'projectSaved', ( { name, warnings } ) => progress.settle( warnings.length ? `Saved ${ name } with ${ warnings.length } warning(s)` : `Saved ${ name }`, 1500 ) ),
		bonsai.signals.on( 'error', ( { message } ) => progress.settle( message, 2500 ) ),
	];
	return () => offs.forEach( ( off ) => off() );

}
