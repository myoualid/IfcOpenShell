// This file was generated with the assistance of an AI coding tool.
//
// The .ifcview cache: the browser's form of the <stem>.ifcview the desktop
// viewer writes beside an IFC on its first open and reads on the next. A
// page has no folder to write beside, so the cache is in the origin-private
// file system, one file per IFC, named by the SHA-256 of its bytes. A
// changed IFC has another name, so a cached .ifcview is never stale.
//
// Where the browser has no private file system or no crypto.subtle (an
// insecure origin, Node), the cache does nothing.

import { SIDECAR_FORMAT_VERSION } from '../engine/types.js';
import type { ViewCache } from '../engine/types.js';
import { createLogger } from '../context/log.js';

const log = /* @__PURE__ */ createLogger( 'storage' );

const DIR = 'bonsai-ifcview-cache';
// magic, version, endianness
const HEADER_BYTES = 12;

const supported = (): boolean => typeof navigator !== 'undefined'
	&& typeof navigator.storage?.getDirectory === 'function'
	&& typeof crypto !== 'undefined' && typeof crypto.subtle?.digest === 'function';

// The cache is optional: a failure is a warning and no value.
async function optional<T>( what: string, task: () => Promise<T> ): Promise<T | null> {

	try {

		return await task();

	} catch ( error ) {

		log.warn( `.ifcview cache ${ what } failed:`, error );
		return null;

	}

}

async function keyOf( ifc: Uint8Array ): Promise<string> {

	const digest = await crypto.subtle.digest( 'SHA-256', ifc as BufferSource );
	return Array.from( new Uint8Array( digest ), ( byte ) => byte.toString( 16 ).padStart( 2, '0' ) ).join( '' );

}

const directory = async (): Promise<FileSystemDirectoryHandle> => ( await navigator.storage.getDirectory() ).getDirectoryHandle( DIR, { create: true } );

/**
 * A .ifcview cache in the origin-private file system. It deletes the files of
 * another format version, because it cannot read them.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, opfsViewCache } from '@aeco-dev/bonsaiweb';
 *
 * // the first open of an .ifc makes its geometry; the next opens read it from the cache
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/', viewCache: opfsViewCache() } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * ```
 */
export function opfsViewCache( formatVersion = SIDECAR_FORMAT_VERSION ): ViewCache {

	return {
		async get( ifc ) {

			if ( ! supported() ) return null;
			return optional( 'read', async () => {

				const dir = await directory();
				const name = `${ await keyOf( ifc ) }.ifcview`;
				const handle = await dir.getFileHandle( name ).catch( () => null );
				if ( ! handle ) return null;
				const file = await handle.getFile();
				const head = new DataView( await file.slice( 0, HEADER_BYTES ).arrayBuffer() );
				if ( file.size > HEADER_BYTES && head.getUint32( 4, true ) === formatVersion ) return { name, data: new Uint8Array( await file.arrayBuffer() ) };
				await dir.removeEntry( name );
				return null;

			} );

		},
		async put( ifc, view ) {

			if ( ! supported() ) return;
			await optional( 'write', async () => {

				const dir = await directory();
				const handle = await dir.getFileHandle( `${ await keyOf( ifc ) }.ifcview`, { create: true } );
				const writable = await handle.createWritable();
				await writable.write( view.data as BlobPart );
				await writable.close();

			} );

		},
	};

}
