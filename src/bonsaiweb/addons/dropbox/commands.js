// This file was generated with the assistance of an AI coding tool.

import { Command } from '../../src/core/commands.js';
import { basename, isProjectPath, parseIfcfed, sidecarPath, textOf } from '../../src/persistence/ifcfed.js';
import { isDropboxNotFoundError } from './api.js';
import { dropboxConnector } from './connector.js';
import { joinSyncPath, readBundledDropboxClientId } from './const.js';
import { listPendingUploads } from './sync-store.js';
import { ensureDropboxState } from './state.js';

function previewClientId( clientId ) {

	const trimmed = clientId?.trim() ?? '';
	if ( ! trimmed ) return '';
	if ( trimmed.length <= 10 ) return trimmed;
	return `${ trimmed.slice( 0, 4 ) }…${ trimmed.slice( - 4 ) }`;

}

async function refreshDropboxSettings( bonsai ) {

	const state = ensureDropboxState( bonsai );
	const settings = await dropboxConnector.getSettings();
	state.syncFolderPath = settings.syncFolderPath;
	state.usesBundledAppKey = dropboxConnector.usesBundledAppKey();
	state.clientId = state.usesBundledAppKey ? '' : ( settings.clientId ?? '' );
	const effectiveClientId = readBundledDropboxClientId() || settings.clientId || '';
	state.clientIdPreview = previewClientId( effectiveClientId );
	return settings;

}

function setBinding( bonsai, binding ) {

	ensureDropboxState( bonsai ).binding = binding;

}

function parentDropboxPath( path ) {

	const parts = String( path || '' ).split( '/' ).filter( Boolean );
	parts.pop();
	return parts.length ? `/${ parts.join( '/' ) }` : '';

}

function joinDropboxPath( folder, relative ) {

	const rel = String( relative || '' ).replace( /^\/+/, '' );
	const base = String( folder || '' ).replace( /\/+$/, '' );
	if ( ! base ) return `/${ rel }`;
	return rel ? `${ base }/${ rel }` : base;

}

async function fetchLocal( bonsai, cloudPath, name ) {

	const state = ensureDropboxState( bonsai );
	const cached = state.localFiles.get( cloudPath );
	if ( cached?.bytes ) {

		state.explorer?.setTransfer( cloudPath, { phase: 'local', name: cached.name || name } );
		return cached;

	}

	const label = name || cloudPath.split( '/' ).filter( Boolean ).pop() || 'file';
	state.explorer?.setTransfer( cloudPath, { phase: 'downloading', progress: null, name: label } );
	try {

		const download = await dropboxConnector.downloadFile( cloudPath, ( progress ) => {

			state.explorer?.setTransfer( cloudPath, {
				phase: 'downloading',
				progress: progress.ratio,
				name: label,
			} );

		} );
		const stored = {
			bytes: download.bytes,
			rev: download.rev ?? null,
			name: download.name || label,
		};
		state.localFiles.set( cloudPath, stored );
		state.explorer?.setTransfer( cloudPath, { phase: 'local', name: stored.name } );
		return stored;

	} catch ( error ) {

		state.explorer?.setTransfer( cloudPath, null );
		throw error;

	}

}

async function downloadRelative( bonsai, cloudPath ) {

	try {

		return await fetchLocal( bonsai, cloudPath );

	} catch ( error ) {

		if ( isDropboxNotFoundError( error ) ) return null;
		throw error;

	}

}

// The `.ifcfed` names files relative to its own folder. A zip snapshot is
// different: the zip already contains those bytes.
async function projectEntriesFromDropbox( bonsai, cloudPath, bytes ) {

	const label = basename( cloudPath );
	const parsed = parseIfcfed( textOf( bytes ) );
	const folder = parentDropboxPath( cloudPath );
	const entries = [ { path: label, bytes } ];
	const wanted = new Set();
	for ( const model of parsed.doc.models ) {

		if ( model.connector !== 'local' || ! model.path ) continue;
		wanted.add( model.path );
		const side = sidecarPath( model.path );
		if ( side ) wanted.add( side );

	}

	for ( const relative of wanted ) {

		const file = await downloadRelative( bonsai, joinDropboxPath( folder, relative ) );
		if ( ! file ) {

			console.warn( `Dropbox project is missing ${ relative }` );
			continue;

		}

		entries.push( { path: relative, bytes: file.bytes } );

	}

	return { entries, label, warnings: parsed.warnings };

}

async function openDropboxBytes( bonsai, cloudPath, bytes, label ) {

	const lower = label.toLowerCase();
	if ( lower.endsWith( '.zip' ) ) {

		await bonsai.run( 'project.load', { source: fileFromBytes( label, bytes ) } );
		return;

	}

	if ( isProjectPath( label ) ) {

		const project = await projectEntriesFromDropbox( bonsai, cloudPath, bytes );
		if ( project.warnings.length ) console.warn( project.warnings.join( '\n' ) );
		await bonsai.run( 'project.openBag', { entries: project.entries, label: project.label } );
		return;

	}

	await bonsai.run( 'project.load', { source: fileFromBytes( label, bytes ) } );

}

function fileFromBytes( name, bytes ) {

	return new File( [ bytes ], name );

}

class DropboxRefreshStatus extends Command {

	static id = 'dropbox.refreshStatus';
	static label = 'Refresh Dropbox Status';
	static description = 'Read the Dropbox connection state: signed in or not, and the sync folder.';
	static kind = 'query';

	async execute() {

		const state = ensureDropboxState( this.bonsai );
		const status = await dropboxConnector.getConnectionStatus();
		state.connected = status.connected;
		state.accountLabel = status.accountLabel ?? '';
		await refreshDropboxSettings( this.bonsai );
		state.pendingUploadCount = ( await listPendingUploads() ).length;
		return { status: 'FINISHED', result: state };

	}

}

class DropboxSaveSettings extends Command {

	static id = 'dropbox.saveSettings';
	static label = 'Save Dropbox Settings';
	static description = 'Save the Dropbox app key (client id) that sign-in uses.';
	static params = [ { name: 'clientId', type: 'string', default: '', description: 'the Dropbox app key; empty uses the one the page ships' } ];


	async execute() {

		const trimmed = this.clientId.trim();
		if ( trimmed ) await dropboxConnector.saveSettings( { clientId: trimmed } );
		else if ( ! dropboxConnector.usesBundledAppKey() ) {

			throw new Error( 'Paste your Dropbox app key before saving settings.' );

		}

		await refreshDropboxSettings( this.bonsai );
		return { status: 'FINISHED' };

	}

}

class DropboxSaveSyncFolder extends Command {

	static id = 'dropbox.saveSyncFolder';
	static label = 'Save Sync Folder';
	static description = 'Choose the Dropbox folder that Sync reads and writes.';
	static params = [ { name: 'syncFolderPath', type: 'string', default: '', description: 'a path such as /Projects' } ];


	poll() {

		return Boolean( this.syncFolderPath.trim() );

	}

	async execute() {

		await dropboxConnector.saveSyncFolderPath( this.syncFolderPath.trim() );
		await refreshDropboxSettings( this.bonsai );
		return { status: 'FINISHED' };

	}

}

class DropboxBeginAuth extends Command {

	static id = 'dropbox.beginAuth';
	static label = 'Begin Dropbox Authentication';
	static description = 'Start the Dropbox sign-in. Returns the URL the user must open.';

	async execute() {

		const state = ensureDropboxState( this.bonsai );
		const { authUrl } = await dropboxConnector.beginAuth();
		state.authUrl = authUrl;
		return { status: 'FINISHED', result: { authUrl } };

	}

}

class DropboxCompleteAuth extends Command {

	static id = 'dropbox.completeAuth';
	static label = 'Complete Dropbox Authentication';
	static description = 'Finish the Dropbox sign-in with the code that Dropbox gave the user.';
	static params = [ { name: 'authCode', type: 'string', default: '', description: 'the authorization code' } ];


	poll() {

		return Boolean( this.authCode.trim() );

	}

	async execute() {

		await dropboxConnector.completeAuth( this.authCode );
		const state = ensureDropboxState( this.bonsai );
		state.authUrl = '';
		const status = await dropboxConnector.getConnectionStatus();
		state.connected = status.connected;
		state.accountLabel = status.accountLabel ?? '';
		return { status: 'FINISHED', result: status };

	}

}

class DropboxDisconnect extends Command {

	static id = 'dropbox.disconnect';
	static label = 'Disconnect Dropbox';
	static description = 'Sign out of Dropbox and forget the stored token.';

	async execute() {

		await dropboxConnector.disconnect();
		const state = ensureDropboxState( this.bonsai );
		state.connected = false;
		state.accountLabel = '';
		state.entries = [];
		state.browsePath = '';
		state.binding = null;
		state.pendingUploadCount = 0;
		state.localFiles = new Map();
		state.explorer?.clearTransfers();
		return { status: 'FINISHED' };

	}

}

class DropboxExplore extends Command {

	static id = 'dropbox.explore';
	static label = 'Explore Dropbox';
	static description = 'List a Dropbox folder, for a script. Returns { path, entries }.';
	static kind = 'query';
	static params = [ { name: 'path', type: 'string', default: '', description: 'a folder path. Empty is the root.' } ];


	poll() {

		return ensureDropboxState( this.bonsai ).connected;

	}

	async execute() {

		const entries = await dropboxConnector.listFolder( this.path );
		return { status: 'FINISHED', result: { path: this.path, entries } };

	}

}

class DropboxBrowse extends Command {

	static id = 'dropbox.browse';
	static label = 'Browse Dropbox';
	static description = 'List the files in a Dropbox folder that Bonsai Web can open.';
	static kind = 'query';
	static params = [ { name: 'path', type: 'string', default: '', description: 'a folder path. Empty is the root.' } ];


	poll() {

		return ensureDropboxState( this.bonsai ).connected;

	}

	async execute() {

		const entries = await dropboxConnector.listFiles( this.path );
		const state = ensureDropboxState( this.bonsai );
		state.browsePath = this.path;
		state.entries = entries;
		return { status: 'FINISHED', result: entries };

	}

}

class DropboxOpenFile extends Command {

	static id = 'dropbox.openFile';
	static label = 'Open Dropbox File';
	static description = 'Download a model from Dropbox and load it.';
	static params = [ { name: 'path', type: 'string', description: 'the Dropbox path of the file' }, { name: 'fileName', type: 'string', description: 'the name to show', optional: true } ];


	poll() {

		return Boolean( this.path );

	}

	// Waits for the viewer, like Project.LoadIfc.
	async execute() {

		await this.bonsai.viewer.ready();
		const stored = await fetchLocal( this.bonsai, this.path, this.fileName );
		const label = this.fileName || stored.name;
		const bytes = stored.bytes;
		await openDropboxBytes( this.bonsai, this.path, bytes, label );
		const contentHash = await dropboxConnector.hashBytes( bytes );

		const binding = {
			connectorId: 'dropbox',
			path: this.path,
			rev: stored.rev ?? null,
			contentHash,
		};
		setBinding( this.bonsai, binding );
		return { status: 'FINISHED', result: { label, ...binding } };

	}

}

class DropboxSyncNow extends Command {

	static id = 'dropbox.sync';
	static label = 'Sync With Dropbox';
	static description = 'Download the changes in the sync folder and upload the pending ones.';

	poll() {

		return ensureDropboxState( this.bonsai ).connected;

	}

	async execute() {

		const result = await dropboxConnector.syncNow();
		const state = ensureDropboxState( this.bonsai );
		state.lastSyncAt = result.lastSyncAt;
		state.pendingUploadCount = result.pendingCount;
		return { status: 'FINISHED', result };

	}

}

async function projectArchiveBytes( bonsai ) {

	const { files, warnings } = await bonsai.project.save();
	return { files, warnings };

}

async function saveProjectTree( files, binding, syncFolderPath ) {

	const fed = files.find( ( file ) => isProjectPath( file.name ) );
	if ( ! fed ) throw new Error( 'This session has no project file to save.' );
	const stem = fed.name.replace( /\.ifcfed$/i, '' );
	const ifcfedPath = binding?.path && isProjectPath( binding.path )
		? binding.path
		: joinDropboxPath( joinSyncPath( syncFolderPath, `projects/${ stem }` ), fed.name );
	const folder = parentDropboxPath( ifcfedPath );
	let rev = binding?.rev ?? null;
	for ( const file of files ) {

		const cloudPath = file === fed ? ifcfedPath : joinDropboxPath( folder, file.name );
		const updateFed = cloudPath === ifcfedPath && binding?.rev;
		const result = await dropboxConnector.uploadFile( cloudPath, file.data, updateFed
			? { revToMatch: binding.rev }
			: { forceOverwrite: true } );
		if ( cloudPath === ifcfedPath && result.rev ) rev = result.rev;

	}

	return { path: ifcfedPath, rev };

}

class DropboxSaveProject extends Command {

	static id = 'dropbox.saveProject';
	static label = 'Save Project to Dropbox';
	static description = 'Save the loaded models to Dropbox as one project.';

	poll() {

		return Boolean( ensureDropboxState( this.bonsai ).connected && this.bonsai.models.list().length );

	}

	async execute() {

		const packed = await projectArchiveBytes( this.bonsai );
		if ( packed.warnings.length ) console.warn( packed.warnings.join( '\n' ) );
		const state = ensureDropboxState( this.bonsai );
		const saved = await saveProjectTree( packed.files, state.binding, state.syncFolderPath );
		const fed = packed.files.find( ( file ) => isProjectPath( file.name ) );
		setBinding( this.bonsai, {
			connectorId: 'dropbox',
			path: saved.path,
			rev: saved.rev,
			contentHash: fed ? await dropboxConnector.hashBytes( fed.data ) : '',
		} );
		return { status: 'FINISHED', result: { ...saved, warnings: packed.warnings } };

	}

}

class DropboxPullProject extends Command {

	static id = 'dropbox.pullProject';
	static label = 'Reload Project From Dropbox';
	static description = 'Reload the project from Dropbox if it changed there.';

	poll() {

		const binding = ensureDropboxState( this.bonsai ).binding;
		return Boolean( binding?.path );

	}

	async execute() {

		const binding = ensureDropboxState( this.bonsai ).binding;
		if ( ! binding?.path ) throw new Error( 'Open project is not linked to Dropbox.' );

		const pull = await dropboxConnector.pullProjectIfChanged( binding );
		if ( ! pull.changed || ! pull.bytes ) return { status: 'FINISHED', result: { changed: false } };

		const label = basename( binding.path );
		if ( isProjectPath( label ) ) {

			await openDropboxBytes( this.bonsai, binding.path, pull.bytes, label );

		} else {

			await this.bonsai.run( 'project.load', { source: fileFromBytes( label, pull.bytes ) } );

		}

		setBinding( this.bonsai, {
			connectorId: 'dropbox',
			path: binding.path,
			rev: pull.rev ?? binding.rev,
			contentHash: pull.contentHash ?? binding.contentHash,
		} );
		return { status: 'FINISHED', result: { changed: true, rev: pull.rev } };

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
