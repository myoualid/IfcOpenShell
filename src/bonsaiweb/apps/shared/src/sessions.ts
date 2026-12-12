// This file was generated with the assistance of an AI coding tool.
//
// The dialog at the start of an app when earlier visits left unsaved work:
// one row for each copy (its time, its models, its size) with Open and
// Delete, and New session. A close of the dialog is New session.

import { button, dialog, el, iconButton } from '@aeco-dev/bonsaiweb/gui';
import type { RecoveryCopy } from '@aeco-dev/bonsaiweb';

const sizeText = ( bytes: number ): string => bytes < 1e6 ? `${ Math.max( 1, Math.round( bytes / 1e3 ) ) } kB` : `${ ( bytes / 1e6 ).toFixed( 1 ) } MB`;

/** Shows the copies; resolves with the copy to open, or null for a new session. */
export function chooseSession( copies: RecoveryCopy[] ): Promise<RecoveryCopy | null> {

	return new Promise( ( resolve ) => {

		let chosen: RecoveryCopy | null = null;
		const list = el( 'div', { class: 'SessionList', attrs: { 'aria-label': 'unsaved sessions' } } );
		const box = dialog( { title: 'Unsaved work', icon: 'history', width: '30rem' },
			el( 'p', {}, 'Earlier visits did not save this work. Open a session, or start a new one.' ),
			list,
			el( 'div', { class: 'SessionList-actions' }, button( 'New session', () => box.close(), 'add' ) ),
		);
		const row = ( copy: RecoveryCopy ): HTMLElement => {

			const models = copy.models.length ? copy.models.join( ', ' ) : 'no model';
			const item = el( 'div', { class: 'SessionList-item' },
				el( 'div', { class: 'SessionList-text' },
					el( 'strong', {}, copy.savedAt.toLocaleString() ),
					el( 'span', {}, `${ models } · ${ sizeText( copy.size ) }` ),
				),
				button( 'Open', () => {

					chosen = copy;
					box.close();

				}, 'folder_open' ),
				iconButton( 'delete', 'Delete this unsaved work', async () => {

					await copy.storage.clear();
					item.remove();
					if ( ! list.children.length ) box.close();

				} ),
			);
			return item;

		};

		list.append( ...copies.map( row ) );
		box.addEventListener( 'close', () => {

			box.remove();
			resolve( chosen );

		} );
		document.body.append( box );
		box.showModal();

	} );

}
