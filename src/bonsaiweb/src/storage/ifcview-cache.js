// This file was generated with the assistance of an AI coding tool.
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

import { createLogger } from '../core/log.js';

const log = createLogger( 'ifcview-cache' );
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
