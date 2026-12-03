// This file was generated with the assistance of an AI coding tool.

// Where a project goes. A storage is two methods:
//
//   write( { filename, blob } ) → false when the user cancelled
//   read() → a File, project entries [ { path, bytes } ], or null
//
// The session never picks one. The page passes options.storage, or calls
// bonsai.tool.Files.save() and handles the bytes itself.
//
//   downloadStorage()     every save is a download
//   fileSystemStorage()   the File System Access API: open keeps the file
//                         handle, so Save writes back and Save As asks.
//                         Falls back to a download where the API is missing.
//   opfsStorage( name )   the browser's private file system: autosave and
//                         recovery, no dialog

import { writeStoredZip } from '../formats/zip.js';
import { writeProject } from '../formats/project.js';

const PROJECT_TYPES = [ {
	description: 'Bonsai project',
	accept: { 'application/zip': [ '.zip' ] },
}, {
	description: 'IFC model or federation',
	accept: { 'application/octet-stream': [ '.ifc', '.ifcview', '.ifcfed' ] },
} ];

export function download( blob, filename ) {

	const anchor = document.createElement( 'a' );
	const url = URL.createObjectURL( blob );
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	setTimeout( () => URL.revokeObjectURL( url ), 0 );

}

export function downloadStorage() {

	return {
		name: 'download',
		async write( { filename, blob } ) {

			download( blob, filename );
			return true;

		},
		read: () => pickFile(),
	};

}

// The browser's file picker. Resolves with a File, or null when cancelled.
// Call it from a click: browsers refuse a picker that no gesture asked for.
export function pickFile( accept = '.ifc,.ifcview,.ifcfed,.zip,application/zip' ) {

	return new Promise( ( resolve ) => {

		const input = document.createElement( 'input' );
		input.type = 'file';
		input.accept = accept;
		input.style.display = 'none';
		let done = false;
		const finish = ( file ) => {

			if ( done ) return;
			done = true;
			window.removeEventListener( 'focus', onFocus );
			input.remove();
			resolve( file );

		};

		// Browsers without a `cancel` event only give the focus back.
		const onFocus = () => setTimeout( () => {

			if ( input.isConnected && ! input.files?.length ) finish( null );

		}, 300 );
		window.addEventListener( 'focus', onFocus );
		input.addEventListener( 'change', () => finish( input.files?.[ 0 ] ?? null ), { once: true } );
		input.addEventListener( 'cancel', () => finish( null ), { once: true } );
		document.body.appendChild( input );
		input.click();

	} );

}

export function fileSystemStorage() {

	const supported = typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
	let handle = null;

	return {
		name: 'file-system',
		get handle() {

			return handle;

		},
		get filename() {

			return handle?.name ?? null;

		},
		// The next write asks for a place: Save As.
		forget() {

			handle = null;

		},
		async write( { filename, blob } ) {

			if ( ! supported ) {

				download( blob, filename );
				return true;

			}

			try {

				if ( ! handle ) {

					handle = await window.showSaveFilePicker( { suggestedName: filename, types: [ PROJECT_TYPES[ 0 ] ] } );

				}

				const writable = await handle.createWritable();
				await writable.write( blob );
				await writable.close();
				return true;

			} catch ( error ) {

				if ( error?.name === 'AbortError' ) return false;
				throw error;

			}

		},
		async read() {

			if ( typeof window?.showOpenFilePicker !== 'function' ) return pickFile();
			try {

				const [ picked ] = await window.showOpenFilePicker( { types: PROJECT_TYPES, multiple: false } );
				const file = await picked.getFile();
				// Only a project zip can be written back as it is.
				handle = /\.zip$/i.test( file.name ) ? picked : null;
				return file;

			} catch ( error ) {

				if ( error?.name === 'AbortError' ) return null;
				throw error;

			}

		},
	};

}

// The origin-private file system: no dialog, and it survives a reload.
// write() keeps one project zip under `name`.
export function opfsStorage( name = 'autosave' ) {

	const path = `bonsai-${ name }.zip`;
	const root = () => navigator.storage.getDirectory();
	return {
		name: 'opfs',
		supported: typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function',
		async write( { blob } ) {

			const file = await ( await root() ).getFileHandle( path, { create: true } );
			const writable = await file.createWritable();
			await writable.write( blob );
			await writable.close();
			return true;

		},
		async read() {

			try {

				const file = await ( await ( await root() ).getFileHandle( path ) ).getFile();
				return new File( [ file ], path, { type: 'application/zip' } );

			} catch {

				return null;

			}

		},
		async clear() {

			try {

				await ( await root() ).removeEntry( path );

			} catch { /* nothing saved */ }

		},
	};

}

// Saves to `storage` a few seconds after the project changes, while it is
// dirty. Returns the function that stops. The page decides to use it.
export function autosave( bonsai, storage, { delay = 5000 } = {} ) {

	let timer = null;
	let running = false;
	const run = async () => {

		timer = null;
		if ( running || ! bonsai.tool.Files.dirty() || ! bonsai.tool.Models.list().length ) return;
		running = true;
		try {

			const { files, name } = await writeCopy( bonsai );
			await storage.write( { filename: `${ name }.zip`, blob: files } );

		} catch ( error ) {

			console.warn( '[bonsai] autosave failed:', error );

		} finally {

			running = false;

		}

	};

	const schedule = () => {

		if ( timer ) clearTimeout( timer );
		timer = setTimeout( run, delay );

	};

	const offState = bonsai.state.subscribe( ( s ) => [ s.revision, s.session.models ], schedule );
	return () => {

		offState();
		if ( timer ) clearTimeout( timer );

	};

}

// A copy of the project as a zip Blob, without marking it saved.
async function writeCopy( bonsai ) {

	const written = writeProject( structuredClone( bonsai.state.get().doc ), await bonsai.tool.Files.modelFiles() );
	return { name: written.stem, files: new Blob( [ writeStoredZip( written.files ) ], { type: 'application/zip' } ) };

}
