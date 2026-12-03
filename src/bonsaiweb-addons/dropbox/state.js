// This file was generated with the assistance of an AI coding tool.
//
// The Dropbox working state of one session: bonsai.plugins.session( 'dropbox' ).
// Operations change it with setDropbox(); the panel watches it.
//
//   localFiles   cloud path → { bytes, rev, name }, files downloaded this session
//   transfers    cloud path → { phase: downloading | local, progress?, name }

import { DEFAULT_SYNC_FOLDER, DROPBOX_CONNECTOR_ID } from './const.js';

export const INITIAL = Object.freeze( {
	connectorId: DROPBOX_CONNECTOR_ID,
	browsePath: '',
	entries: [],
	accountLabel: '',
	connected: false,
	syncFolderPath: DEFAULT_SYNC_FOLDER,
	lastSyncAt: null,
	pendingUploadCount: 0,
	usesBundledAppKey: false,
	clientId: '',
	clientIdPreview: '',
	binding: null,
	localFiles: {},
	transfers: {},
} );

export function dropboxState( bonsai ) {

	return bonsai.plugins.session( 'dropbox' );

}

export function setDropbox( bonsai, patch ) {

	bonsai.plugins.setSession( 'dropbox', patch );

}

// One transfer row: null removes it.
export function setTransfer( bonsai, path, transfer ) {

	setDropbox( bonsai, ( { transfers } ) => {

		const next = { ...transfers };
		if ( transfer ) next[ path ] = transfer;
		else delete next[ path ];
		return { transfers: next };

	} );

}
