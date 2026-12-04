// This file was generated with the assistance of an AI coding tool.
//
// dropbox.* operations: sign in, browse, open a file, sync, and save or reload
// the project. The connector, the working state and the steps they combine
// are tool.Dropbox (tool.js).

import { Operation } from '@aeco-dev/bonsaiweb';

class DropboxRefreshStatus extends Operation {

	static id = 'dropbox.refreshStatus';
	static label = 'Refresh Dropbox Status';
	static description = 'Read the Dropbox connection state: signed in or not, and the sync folder.';
	static kind = 'query';

	async execute( args, { tool } ) {

		const status = await tool.Dropbox.connector().getConnectionStatus();
		tool.Dropbox.set( { connected: status.connected, accountLabel: status.accountLabel ?? '' } );
		await tool.Dropbox.refreshSettings();
		tool.Dropbox.set( { pendingUploadCount: await tool.Dropbox.pendingUploadCount() } );
		return tool.Dropbox.state();

	}

}

/**
 * @typedef {object} DropboxSaveSettingsArgs
 * @property {string} [clientId=''] the Dropbox app key; empty uses the one the page ships
 */
class DropboxSaveSettings extends Operation {

	static id = 'dropbox.saveSettings';
	static label = 'Save Dropbox Settings';
	static description = 'Save the Dropbox app key (client id) that sign-in uses.';

	/** @param {DropboxSaveSettingsArgs} args */
	async execute( { clientId }, { tool } ) {

		const trimmed = clientId.trim();
		if ( trimmed ) await tool.Dropbox.connector().saveSettings( { clientId: trimmed } );
		else if ( ! tool.Dropbox.connector().usesBundledAppKey() ) {

			throw new Error( 'Paste your Dropbox app key before saving settings.' );

		}

		await tool.Dropbox.refreshSettings();
		return;

	}

}

/**
 * @typedef {object} DropboxSaveSyncFolderArgs
 * @property {string} [syncFolderPath=''] a path such as /Projects
 */
class DropboxSaveSyncFolder extends Operation {

	static id = 'dropbox.saveSyncFolder';
	static label = 'Save Sync Folder';
	static description = 'Choose the Dropbox folder that Sync reads and writes.';

	/** @param {DropboxSaveSyncFolderArgs} args */
	poll( { syncFolderPath } ) {

		return Boolean( syncFolderPath.trim() );

	}

	/** @param {DropboxSaveSyncFolderArgs} args */
	async execute( { syncFolderPath }, { tool } ) {

		await tool.Dropbox.connector().saveSyncFolderPath( syncFolderPath.trim() );
		await tool.Dropbox.refreshSettings();
		return;

	}

}

class DropboxBeginAuth extends Operation {

	static id = 'dropbox.beginAuth';
	static label = 'Begin Dropbox Authentication';
	static description = 'Start the Dropbox sign-in. Returns the URL the user must open.';

	async execute( args, { tool } ) {

		const { authUrl } = await tool.Dropbox.connector().beginAuth();
		return { authUrl };

	}

}

/**
 * @typedef {object} DropboxCompleteAuthArgs
 * @property {string} [authCode=''] the authorization code
 */
class DropboxCompleteAuth extends Operation {

	static id = 'dropbox.completeAuth';
	static label = 'Complete Dropbox Authentication';
	static description = 'Finish the Dropbox sign-in with the code that Dropbox gave the user.';

	/** @param {DropboxCompleteAuthArgs} args */
	poll( { authCode } ) {

		return Boolean( authCode.trim() );

	}

	/** @param {DropboxCompleteAuthArgs} args */
	async execute( { authCode }, { tool } ) {

		await tool.Dropbox.connector().completeAuth( authCode );
		const status = await tool.Dropbox.connector().getConnectionStatus();
		tool.Dropbox.set( { connected: status.connected, accountLabel: status.accountLabel ?? '' } );
		return status;

	}

}

class DropboxDisconnect extends Operation {

	static id = 'dropbox.disconnect';
	static label = 'Disconnect Dropbox';
	static description = 'Sign out of Dropbox and forget the stored token.';

	async execute( args, { tool } ) {

		await tool.Dropbox.connector().disconnect();
		tool.Dropbox.set( { connected: false, accountLabel: '', entries: [], browsePath: '', binding: null, pendingUploadCount: 0, localFiles: {}, transfers: {} } );
		return;

	}

}

/**
 * @typedef {object} DropboxExploreArgs
 * @property {string} [path=''] a folder path. Empty is the root.
 */
class DropboxExplore extends Operation {

	static id = 'dropbox.explore';
	static label = 'Explore Dropbox';
	static description = 'List a Dropbox folder, for a script. Returns { path, entries }.';
	static kind = 'query';

	poll( args, { tool } ) {

		return tool.Dropbox.state().connected;

	}

	/** @param {DropboxExploreArgs} args */
	async execute( { path }, { tool } ) {

		const entries = await tool.Dropbox.connector().listFolder( path );
		return { path, entries };

	}

}

/**
 * @typedef {object} DropboxBrowseArgs
 * @property {string} [path=''] a folder path. Empty is the root.
 */
class DropboxBrowse extends Operation {

	static id = 'dropbox.browse';
	static label = 'Browse Dropbox';
	static description = 'List the files in a Dropbox folder that Bonsai Web can open.';
	static kind = 'query';

	poll( args, { tool } ) {

		return tool.Dropbox.state().connected;

	}

	/** @param {DropboxBrowseArgs} args */
	async execute( { path }, { tool } ) {

		const entries = await tool.Dropbox.connector().listFiles( path );
		tool.Dropbox.set( { browsePath: path, entries } );
		return entries;

	}

}

/**
 * @typedef {object} DropboxOpenFileArgs
 * @property {string} path the Dropbox path of the file
 * @property {string} [fileName] the name to show
 */
class DropboxOpenFile extends Operation {

	static id = 'dropbox.openFile';
	static label = 'Open Dropbox File';
	static description = 'Download a model from Dropbox and load it.';

	/** @param {DropboxOpenFileArgs} args */
	poll( { path } ) {

		return Boolean( path );

	}

	// Waits for the viewer, like Project.LoadIfc.
	/** @param {DropboxOpenFileArgs} args */
	async execute( { path, fileName }, { tool } ) {

		await tool.Viewer.ready();
		const stored = await tool.Dropbox.fetchLocal( path, fileName );
		const label = fileName || stored.name;
		const bytes = stored.bytes;
		await tool.Dropbox.openBytes( path, bytes, label );
		const contentHash = await tool.Dropbox.connector().hashBytes( bytes );

		const binding = {
			connectorId: 'dropbox',
			path,
			rev: stored.rev ?? null,
			contentHash,
		};
		tool.Dropbox.set( { binding } );
		return { label, ...binding };

	}

}

class DropboxSyncNow extends Operation {

	static id = 'dropbox.sync';
	static label = 'Sync With Dropbox';
	static description = 'Download the changes in the sync folder and upload the pending ones.';

	poll( args, { tool } ) {

		return tool.Dropbox.state().connected;

	}

	async execute( args, { tool } ) {

		const result = await tool.Dropbox.connector().syncNow();
		tool.Dropbox.set( { lastSyncAt: result.lastSyncAt, pendingUploadCount: result.pendingCount } );
		return result;

	}

}

class DropboxSaveProject extends Operation {

	static id = 'dropbox.saveProject';
	static label = 'Save Project to Dropbox';
	static description = 'Save the loaded models to Dropbox as one project.';

	poll( args, { tool } ) {

		return Boolean( tool.Dropbox.state().connected && tool.Models.list().length );

	}

	async execute( args, { tool } ) {

		const packed = await tool.Federation.save();
		if ( packed.warnings.length ) console.warn( packed.warnings.join( '\n' ) );
		const state = tool.Dropbox.state();
		const saved = await tool.Dropbox.saveProjectTree( packed.files, state.binding, state.syncFolderPath );
		const fed = tool.Dropbox.projectFile( packed.files );
		tool.Dropbox.set( { binding: {
			connectorId: 'dropbox',
			path: saved.path,
			rev: saved.rev,
			contentHash: fed ? await tool.Dropbox.connector().hashBytes( fed.data ) : '',
		} } );
		return { ...saved, warnings: packed.warnings };

	}

}

class DropboxPullProject extends Operation {

	static id = 'dropbox.pullProject';
	static label = 'Reload Project From Dropbox';
	static description = 'Reload the project from Dropbox if it changed there.';

	poll( args, { tool } ) {

		const binding = tool.Dropbox.state().binding;
		return Boolean( binding?.path );

	}

	async execute( args, { tool } ) {

		const binding = tool.Dropbox.state().binding;
		if ( ! binding?.path ) throw new Error( 'Open project is not linked to Dropbox.' );

		const pull = await tool.Dropbox.connector().pullProjectIfChanged( binding );
		if ( ! pull.changed || ! pull.bytes ) return { changed: false };

		await tool.Dropbox.openBytes( binding.path, pull.bytes, tool.Dropbox.basename( binding.path ) );

		tool.Dropbox.set( { binding: {
			connectorId: 'dropbox',
			path: binding.path,
			rev: pull.rev ?? binding.rev,
			contentHash: pull.contentHash ?? binding.contentHash,
		} } );
		return { changed: true, rev: pull.rev };

	}

}

export default [
	DropboxRefreshStatus,
	DropboxSaveSettings,
	DropboxSaveSyncFolder,
	DropboxBeginAuth,
	DropboxCompleteAuth,
	DropboxDisconnect,
	DropboxExplore,
	DropboxBrowse,
	DropboxOpenFile,
	DropboxSyncNow,
	DropboxSaveProject,
	DropboxPullProject,
];
