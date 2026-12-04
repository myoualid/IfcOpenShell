// This file was generated with the assistance of an AI coding tool.

// The browser side of files, in two parts.
//
// Where a project goes. A storage is two methods:
//
//   write( { filename, blob } ) → false when the user cancelled
//   read() → a File, project entries [ { path, bytes } ], or null
//
// The session never picks one. The page passes options.storage, or calls
// bonsai.tool.Federation.save() and handles the bytes itself.
//
//   downloadStorage()     every save is a download
//   fileSystemStorage()   the File System Access API: open keeps the file
//                         handle, so Save writes back and Save As asks.
//                         Falls back to a download where the API is missing.
//   opfsStorage( name )   the browser's private file system: autosave and
//                         recovery, no dialog
//
// The .ifcview cache (ifcviewCache, below): the .ifcview of each IFC, kept in
// the browser's private file system.

import { createLogger } from './log.js';
import { watch } from './state.js';

const log = createLogger( 'storage' );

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

	// The File System Access API is not in the DOM types.
	const page = /** @type {any} */ ( typeof window === 'undefined' ? null : window );
	const supported = typeof page?.showSaveFilePicker === 'function';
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

					handle = await page.showSaveFilePicker( { suggestedName: filename, types: [ PROJECT_TYPES[ 0 ] ] } );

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

			if ( typeof page?.showOpenFilePicker !== 'function' ) return pickFile();
			try {

				const [ picked ] = await page.showOpenFilePicker( { types: PROJECT_TYPES, multiple: false } );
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
		if ( running || ! bonsai.tool.Federation.dirty() || ! bonsai.tool.Models.list().length ) return;
		running = true;
		try {

			const { name, blob } = await bonsai.tool.Federation.copy();
			await storage.write( { filename: `${ name }.zip`, blob } );

		} catch ( error ) {

			log.warn( 'autosave failed:', error );

		} finally {

			running = false;

		}

	};

	const schedule = () => {

		if ( timer ) clearTimeout( timer );
		timer = setTimeout( run, delay );

	};

	const offState = watch( bonsai, ( { revision, context } ) => [ revision, context.models ], schedule );
	return () => {

		offState();
		if ( timer ) clearTimeout( timer );

	};

}

// THE .IFCVIEW CACHE
//
// The .ifcview cache: the browser's form of the <stem>.ifcview the desktop
// viewer writes next to an IFC on first open and reads on the next. A page has
// no path to write beside, so the cache lives in the origin-private file
// system, one file per IFC, named by the SHA-256 of the IFC bytes. A changed
// IFC has another name, so a cached .ifcview never goes stale.
//
//   const cache = ifcviewCache( formatVersion );
//   const key = await cache.key( ifcBytes );        // null where unsupported
//   const file = await cache.get( key );            // a File, or null
//   await cache.put( key, ifcviewFile );
//
// Where the browser has no OPFS or no crypto.subtle (an insecure origin,
// Node), key() resolves null and the cache does nothing.
const DIR = 'bonsai-ifcview-cache';
const HEADER_BYTES = 12; // magic, version, endian

function supported() {

	return typeof navigator !== 'undefined'
		&& typeof navigator.storage?.getDirectory === 'function'
		&& typeof crypto !== 'undefined' && typeof crypto.subtle?.digest === 'function';

}

// The cache is optional: a failure is a warning and no value.
const optional = ( what, promise ) => promise.catch( ( err ) => {

	log.warn( `${ what } failed:`, err );
	return null;

} );

async function directory() {

	const root = await navigator.storage.getDirectory();
	return root.getDirectoryHandle( DIR, { create: true } );

}

export function ifcviewCache( formatVersion ) {

	return {

		key( ifcBytes ) {

			if ( ! supported() ) return Promise.resolve( null );
			return optional( 'hash', crypto.subtle.digest( 'SHA-256', ifcBytes ).then( ( buffer ) => (
				Array.from( new Uint8Array( buffer ), ( b ) => b.toString( 16 ).padStart( 2, '0' ) ).join( '' )
			) ) );

		},

		// The cached .ifcview, or null. One written by another format version
		// is deleted, as the desktop rebuilds a cache it cannot read.
		get( key ) {

			return optional( 'read', ( async () => {

				if ( ! key ) return null;
				const dir = await directory();
				const handle = await dir.getFileHandle( `${ key }.ifcview` ).catch( () => null );
				if ( ! handle ) return null;
				const file = await handle.getFile();
				const head = new DataView( await file.slice( 0, HEADER_BYTES ).arrayBuffer() );
				if ( file.size > HEADER_BYTES && head.getUint32( 4, true ) === formatVersion ) return file;
				await dir.removeEntry( handle.name );
				return null;

			} )() );

		},

		put( key, file ) {

			return optional( 'write', ( async () => {

				if ( ! key || ! file ) return;
				const dir = await directory();
				const handle = await dir.getFileHandle( `${ key }.ifcview`, { create: true } );
				const writable = await handle.createWritable();
				await writable.write( file );
				await writable.close();

			} )() );

		},

	};

}
