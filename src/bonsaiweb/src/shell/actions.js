// This file was generated with the assistance of an AI coding tool.

// What the shell does that is not a command: dialogs, downloads, undo.
// A ribbon button names one with `action`; a plugin adds its own with
// shell.actions.add( name, fn ).

import { download, pickFile } from '../persistence/storage.js';

const stamp = () => new Date().toISOString().slice( 0, 19 ).replace( /[-:]/g, '' ).replace( 'T', '-' );

export function createActions( shell ) {

	const { bonsai } = shell;
	const actions = new Map();

	// Asks before a change that would drop unsaved work.
	const confirmDiscard = () => ! bonsai.project.dirty || globalThis.confirm?.( 'The project has unsaved changes. Discard them?' ) !== false;

	const storage = () => bonsai.options.storage;

	actions.set( 'open', async () => {

		const file = storage()?.read ? await storage().read() : await pickFile();
		if ( ! file ) return;
		if ( /\.(zip|ifcfed)$/i.test( file.name ) && bonsai.models.list().length && ! confirmDiscard() ) return;
		return bonsai.run( 'project.load', { source: file } );

	} );

	actions.set( 'save', async () => {

		if ( ! storage() ) {

			const { file } = await bonsai.project.saveZip();
			download( file, file.name );
			return;

		}

		return bonsai.run( 'project.save' );

	} );

	actions.set( 'saveAs', async () => {

		storage()?.forget?.();
		return actions.get( 'save' )();

	} );

	actions.set( 'new', () => {

		if ( ! confirmDiscard() ) return;
		storage()?.forget?.();
		return bonsai.run( 'project.clear' );

	} );

	actions.set( 'snapshot', async () => {

		const result = await bonsai.run( 'viewer.snapshot' );
		if ( result.status !== 'FINISHED' ) return result;
		const blob = result.result;
		const ext = ( blob.type.split( '/' )[ 1 ] || 'png' ).replace( 'jpeg', 'jpg' );
		download( blob, `snapshot-${ stamp() }.${ ext }` );

	} );

	// Downloads one model: { sourceId, format: 'ifc' | 'view' | 'zip' }.
	actions.set( 'exportModel', async ( args ) => {

		const result = await bonsai.run( 'project.exportModel', args );
		if ( result.status === 'FINISHED' ) download( result.result, result.result.name );
		return result;

	} );

	actions.set( 'undo', () => bonsai.undo() );
	actions.set( 'redo', () => bonsai.redo() );
	actions.set( 'panels', () => shell.panelDialog?.toggle() );

	return {
		add( name, fn ) {

			actions.set( name, fn );

		},
		has: ( name ) => actions.has( name ),
		run( name, args ) {

			const fn = actions.get( name );
			if ( ! fn ) throw new Error( `shell: unknown action "${ name }"` );
			return Promise.resolve( fn( args ) ).catch( ( error ) => console.error( `[bonsai] ${ name }:`, error ) );

		},
		confirmDiscard,
	};

}

// Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z, Ctrl+S, Ctrl+Shift+S, Ctrl+O. Not while a
// text field has the focus. Returns the function that unbinds.
export function bindKeyboard( shell ) {

	const onKey = ( e ) => {

		const el = document.activeElement;
		if ( el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable ) return;
		if ( ! ( e.ctrlKey || e.metaKey ) ) return;
		const key = e.key.toLowerCase();
		const action = key === 'z' ? ( e.shiftKey ? 'redo' : 'undo' )
			: key === 'y' ? 'redo'
				: key === 's' ? ( e.shiftKey ? 'saveAs' : 'save' )
					: key === 'o' ? 'open'
						: null;
		if ( ! action ) return;
		e.preventDefault();
		shell.actions.run( action );

	};

	document.addEventListener( 'keydown', onKey );
	return () => document.removeEventListener( 'keydown', onKey );

}
