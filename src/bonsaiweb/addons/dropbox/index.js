// This file was generated with the assistance of an AI coding tool.

// Dropbox: open and save projects in a Dropbox folder, and sync a project
// folder. A plugin: a page that does not use Dropbox does not load it.
//
//   import dropbox from './addons/dist/dropbox/index.js';
//   new Bonsai( { plugins: [ dropbox( { clientId: '…' } ) ] } );

import { definePlugin } from '../../src/core/plugins.js';
import commands from './commands.js';
import { DROPBOX_DRAG_TYPE, parseDropboxDrag, setBundledDropboxClientId } from './const.js';

// clientId is the Dropbox app key the page ships with. Without one, the
// user enters their own in the panel.
export default function dropbox( { clientId } = {} ) {

	return definePlugin( {
		id: 'dropbox',
		name: 'Dropbox',
		description: 'Open and save projects in a Dropbox folder, and sync a project folder.',
		commands,
		setup() {

			setBundledDropboxClientId( clientId );

		},
		// A row of the Dropbox file list dropped on the viewport opens that file.
		drop: {
			types: [[ DROPBOX_DRAG_TYPE, parseDropboxDrag ]],
			handle( payload, bonsai ) {

				if ( ! payload?.dropbox ) return false;
				bonsai.run( 'dropbox.openFile', { path: payload.dropbox.path, fileName: payload.dropbox.name } );
				return true;

			},
		},
		ui: () => import( './ui.js' ),
	} );

}
