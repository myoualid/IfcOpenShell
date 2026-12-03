// This file was generated with the assistance of an AI coding tool.

// The Shell's progress bar in the footer, and what feeds it: model load
// events of the session.

import { StatusBar } from '@aeco-dev/gui';

export function createProgress( footer ) {

	const bar = new StatusBar( { initialText: 'Starting Bonsai Web…', zIndex: 5 } );
	bar.parentContainer = footer;

	let timer = null;
	let message = '';

	function clearTimer() {

		if ( ! timer ) return;
		clearTimeout( timer );
		timer = null;

	}

	function goIdle() {

		clearTimer();
		message = 'Ready';
		bar.dom.classList.add( 'is-idle' );
		bar.dom.classList.remove( 'is-indeterminate' );
		bar.hide();

	}

	const progress = {
		show( nextMessage, ratio ) {

			clearTimer();
			if ( nextMessage !== undefined ) message = nextMessage;
			if ( message === 'Ready' ) {

				goIdle();
				return;

			}

			bar.dom.classList.remove( 'is-idle' );
			const indeterminate = ratio === undefined || ratio === null || Number.isNaN( ratio );
			bar.dom.classList.toggle( 'is-indeterminate', indeterminate );
			if ( indeterminate ) {

				bar.update( 0, message );
				if ( bar.percentageElement ) bar.percentageElement.textContent = '';

			} else {

				bar.update( Math.max( 0, Math.min( 1, ratio ) ), message );

			}

		},

		settle( nextMessage, delay = 700 ) {

			if ( ! nextMessage || nextMessage === 'Ready' ) {

				goIdle();
				return;

			}

			this.show( nextMessage, 1 );
			timer = setTimeout( goIdle, delay );

		},

		settleIfCurrent( nextMessage, delay = 250 ) {

			if ( message !== nextMessage ) return;
			this.settle( nextMessage, delay );

		},
	};

	return progress;

}

// Model loads, as the session reports them. Returns the function that stops.
export function bindModelProgress( bonsai, progress ) {

	const offs = [
		bonsai.events.on( 'modelLoadStarted', ( payload ) => {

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
		bonsai.events.on( 'modelLoaded', ( { modelId } ) => {

			const name = bonsai.tool.Models.get( modelId )?.name ?? 'model';
			progress.settle( `Model loaded (${ name })`, 1200 );

		} ),
		bonsai.events.on( 'liveIfcReady', ( { name } ) => progress.settle( `Ready — ${ name ?? 'model' }`, 700 ) ),
		bonsai.events.on( 'projectSaved', ( { name, warnings } ) => progress.settle( warnings.length ? `Saved ${ name } with ${ warnings.length } warning(s)` : `Saved ${ name }`, 1500 ) ),
		bonsai.events.on( 'error', ( { message } ) => progress.settle( message, 2500 ) ),
	];
	return () => offs.forEach( ( off ) => off() );

}
