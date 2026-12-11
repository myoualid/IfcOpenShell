import { button, iconButton, menu, popover } from '../gui.js';
import { redo, undo, undoHistory } from '../../undo/history.js';
import { definePanel } from '../plugins.js';

export default definePanel( {
	id: 'history',
	mount( { shell, context, watch, onCleanup } ) {

		for ( const [ id, fn, key, title ] of [ [ 'RB_Undo', undo, 'undos', 'Undo history' ], [ 'RB_Redo', redo, 'redos', 'Redo history' ] ] as const ) {

			const control = shell.controls.get( id );
			if ( ! control ) continue;
			const arrow = iconButton( 'arrow_drop_down', title );
			const list = menu();
			const show = popover( arrow, list );
			arrow.addEventListener( 'click', () => {

				list.replaceChildren( ...[ ...undoHistory( context )[ key ] ].reverse().map( ( label, i ) => button( label, () => {

					for ( let n = 0; n <= i; n ++ ) fn( context );
					show( false );

				} ) ) );
				const { left, bottom } = arrow.getBoundingClientRect();
				Object.assign( list.style, { position: 'fixed', left: `${ left }px`, top: `${ bottom }px`, zIndex: '1000' } );

			} );
			control.after( arrow );
			document.body.append( list );
			watch( ( p ) => p.undo, ( counts ) => void ( arrow.disabled = ! counts[ key === 'undos' ? 'undo' : 'redo' ] ), { immediate: true } );
			onCleanup( () => {

				arrow.remove();
				list.remove();

			} );

		}

	},
} );
