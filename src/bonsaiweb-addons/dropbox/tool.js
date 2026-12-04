// This file was generated with the assistance of an AI coding tool.
//
// bonsai.tool.Dropbox: the Dropbox connector, the working state of the
// session (state.js) and the steps that the dropbox.* operations combine:
// download a file once per session, open it, save the project as a tree of
// files next to its .ifcfed.

import { basename, isProjectPath, parseIfcfed, sidecarPath, textOf } from '@aeco-dev/bonsaiweb';
import { isDropboxNotFoundError } from './api.js';
import { dropboxConnector } from './connector.js';
import { joinSyncPath, readBundledDropboxClientId } from './const.js';
import { listPendingUploads } from './sync-store.js';
import { dropboxState, setDropbox, setTransfer } from './state.js';

function previewClientId( clientId ) {

	const trimmed = clientId?.trim() ?? '';
	if ( ! trimmed ) return '';
	if ( trimmed.length <= 10 ) return trimmed;
	return `${ trimmed.slice( 0, 4 ) }…${ trimmed.slice( - 4 ) }`;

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

function fileFromBytes( name, bytes ) {

	return new File( [ bytes ], name );

}

export class Dropbox {

	// The connector: sign-in, settings, list, download, upload, sync.
	static connector() {

		return dropboxConnector;

	}

	// bonsai.plugins.context( 'dropbox' ).
	static state() {

		return dropboxState( this.bonsai );

	}

	static set( patch ) {

		setDropbox( this.bonsai, patch );

	}

	// The file name of a Dropbox path.
	static basename( path ) {

		return basename( path );

	}

	// The .ifcfed among the files of a project, or undefined.
	static projectFile( files ) {

		return files.find( ( file ) => isProjectPath( file.name ) );

	}

	static async pendingUploadCount() {

		return ( await listPendingUploads() ).length;

	}

	// Reads the settings of the connector into the state.
	static async refreshSettings() {

		const settings = await dropboxConnector.getSettings();
		const usesBundledAppKey = dropboxConnector.usesBundledAppKey();
		const effectiveClientId = readBundledDropboxClientId() || settings.clientId || '';
		this.set( {
			syncFolderPath: settings.syncFolderPath,
			usesBundledAppKey,
			clientId: usesBundledAppKey ? '' : ( settings.clientId ?? '' ),
			clientIdPreview: previewClientId( effectiveClientId ),
		} );
		return settings;

	}

	// A file of Dropbox, downloaded once per session: { bytes, rev, name }.
	static async fetchLocal( cloudPath, name ) {

		const bonsai = this.bonsai;
		const cached = dropboxState( bonsai ).localFiles[ cloudPath ];
		if ( cached?.bytes ) {

			setTransfer( bonsai, cloudPath, { phase: 'local', name: cached.name || name } );
			return cached;

		}

		const label = name || cloudPath.split( '/' ).filter( Boolean ).pop() || 'file';
		setTransfer( bonsai, cloudPath, { phase: 'downloading', progress: null, name: label } );
		try {

			const download = await dropboxConnector.downloadFile( cloudPath, ( progress ) => {

				setTransfer( bonsai, cloudPath, { phase: 'downloading', progress: progress.ratio, name: label } );

			} );
			const stored = {
				bytes: download.bytes,
				rev: download.rev ?? null,
				name: download.name || label,
			};
			setDropbox( bonsai, ( { localFiles } ) => ( { localFiles: { ...localFiles, [ cloudPath ]: stored } } ) );
			setTransfer( bonsai, cloudPath, { phase: 'local', name: stored.name } );
			return stored;

		} catch ( error ) {

			setTransfer( bonsai, cloudPath, null );
			throw error;

		}

	}

	static async downloadRelative( cloudPath ) {

		try {

			return await this.fetchLocal( cloudPath );

		} catch ( error ) {

			if ( isDropboxNotFoundError( error ) ) return null;
			throw error;

		}

	}

	// The `.ifcfed` names files relative to its own folder. A zip snapshot is
	// different: the zip already contains those bytes.
	static async projectEntries( cloudPath, bytes ) {

		const label = basename( cloudPath );
		const parsed = parseIfcfed( textOf( bytes ) );
		const folder = parentDropboxPath( cloudPath );
		const entries = [ { path: label, bytes } ];
		const wanted = new Set();
		for ( const model of parsed.project.models ) {

			if ( model.connector !== 'local' || ! model.path ) continue;
			wanted.add( model.path );
			const side = sidecarPath( model.path );
			if ( side ) wanted.add( side );

		}

		for ( const relative of wanted ) {

			const file = await this.downloadRelative( joinDropboxPath( folder, relative ) );
			if ( ! file ) {

				console.warn( `Dropbox project is missing ${ relative }` );
				continue;

			}

			entries.push( { path: relative, bytes: file.bytes } );

		}

		return { entries, label, warnings: parsed.warnings };

	}

	// Opens the bytes of a Dropbox file: a project with its files, a zip or a model.
	static async openBytes( cloudPath, bytes, label ) {

		if ( ! label.toLowerCase().endsWith( '.zip' ) && isProjectPath( label ) ) {

			const project = await this.projectEntries( cloudPath, bytes );
			if ( project.warnings.length ) console.warn( project.warnings.join( '\n' ) );
			await this.bonsai.ops.run( 'project.open', { entries: project.entries, label: project.label } );
			return;

		}

		await this.bonsai.ops.run( 'model.load', { source: fileFromBytes( label, bytes ) } );

	}

	// Uploads the files of the project next to its .ifcfed: the bound path,
	// else projects/<name>/ in the sync folder. Returns { path, rev }.
	static async saveProjectTree( files, binding, syncFolderPath ) {

		const fed = this.projectFile( files );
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

}
