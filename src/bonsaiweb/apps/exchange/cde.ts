// This file was generated with the assistance of an AI coding tool.
//
// The CDE of Exchange: a server that keeps files by path. GET reads a file,
// PUT writes one. files/<name> holds the files that users upload, and
// views/<sha-256 of the .ifc>.ifcview the geometry that the browser of the
// uploader made. A real CDE puts its own calls in these two functions.

import { pickFile } from '@aeco-dev/bonsaiweb';
import type { Storage, ViewCache } from '@aeco-dev/bonsaiweb';

async function put( url: string, body: Blob | Uint8Array ): Promise<void> {

	const response = await fetch( url, { method: 'PUT', body: body as BodyInit } );
	if ( ! response.ok ) throw new Error( `CDE: PUT ${ url } answered ${ response.status }` );

}

// each user who opens the same .ifc sends the same bytes, so the hash finds its .ifcview
async function viewUrl( base: string, ifc: Uint8Array ): Promise<string> {

	const hash = new Uint8Array( await crypto.subtle.digest( 'SHA-256', ifc as Uint8Array<ArrayBuffer> ) );
	return `${ base }views/${ Array.from( hash, ( byte ) => byte.toString( 16 ).padStart( 2, '0' ) ).join( '' ) }.ifcview`;

}

/** Sends a file of the disk to the CDE. */
export const uploadFile = ( base: string, file: File ): Promise<void> => put( `${ base }files/${ encodeURIComponent( file.name ) }`, file );

/**
 * The .ifcview of an .ifc comes from the CDE. With `upload`, the .ifcview
 * that this browser makes goes to the CDE. Without it, an .ifc that has no
 * .ifcview in the CDE gets one made here, which `local` keeps for this user
 * only.
 */
export function cdeViewCache( base: string, { upload, local }: { upload: boolean, local: ViewCache } ): ViewCache {

	return {
		async get( ifc ) {

			const response = await fetch( await viewUrl( base, ifc ) );
			return response.ok ? { name: 'model.ifcview', data: new Uint8Array( await response.arrayBuffer() ) } : local.get( ifc );

		},
		async put( ifc, view ) {

			if ( upload ) await put( await viewUrl( base, ifc ), view.data );
			else await local.put( ifc, view );

		},
	};

}

/** Open sends the file that the user picks to the CDE; Save writes the context there. */
export function cdeStorage( base: string ): Storage {

	return {
		name: 'cde',
		async write( { filename, blob } ) {

			await put( `${ base }files/${ encodeURIComponent( filename ) }`, blob );
			return true;

		},
		async read() {

			const file = await pickFile();
			if ( file ) await uploadFile( base, file );
			return file;

		},
	};

}
