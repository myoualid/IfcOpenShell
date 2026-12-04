// This file was generated with the assistance of an AI coding tool.

// Dropbox: open and save projects in a Dropbox folder, and sync a project
// folder. A plugin: a page that does not use Dropbox does not load it.
//
//   import dropbox from './addons/dist/dropbox/index.js';
//   new Bonsai( { plugins: [ dropbox( { clientId: '…' } ) ] } );

import { definePlugin, typed } from '@aeco-dev/bonsaiweb';
import { INITIAL } from './state.js';
import operations from './operations.js';
import params from './params.js';
import { Dropbox } from './tool.js';
import { DROPBOX_DRAG_TYPE, parseDropboxDrag, setBundledDropboxClientId } from './const.js';

// clientId is the Dropbox app key the page ships with. Without one, the
// user enters their own in the panel.
export default function dropbox( { clientId } = {} ) {

	return definePlugin( {
		id: 'dropbox',
		name: 'Dropbox',
		description: 'Open and save projects in a Dropbox folder, and sync a project folder.',
		operations: typed( operations, params ),
		tools: { Dropbox },
		setup( bonsai ) {

			setBundledDropboxClientId( clientId );
			bonsai.plugins.setContext( 'dropbox', INITIAL );

		},
		// A row of the Dropbox file list dropped on the viewport opens that file.
		drop: {
			types: [[ DROPBOX_DRAG_TYPE, parseDropboxDrag ]],
			handle( payload, bonsai ) {

				if ( ! payload?.dropbox ) return false;
				bonsai.ops.run( 'dropbox.openFile', { path: payload.dropbox.path, fileName: payload.dropbox.name } ).catch( ( error ) => {

					if ( error.name !== 'AbortError' ) bonsai.signals.emit( 'error', { source: 'dropbox.openFile', message: error.message } );

				} );
				return true;

			},
		},
		ui: () => import( './ui.js' ),
	} );

}
