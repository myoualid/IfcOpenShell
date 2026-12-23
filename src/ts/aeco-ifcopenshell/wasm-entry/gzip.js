// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// The wasm files of this package are gzipped. Some servers send a .gz file with
// "Content-Encoding: gzip" and the browser then unpacks it, so look at the bytes
// and not at the name.

/** The bytes, unpacked if they are gzipped. */
export async function unpack( bytes ) {

	const data = bytes instanceof Uint8Array ? bytes : new Uint8Array( bytes );
	if ( data[ 0 ] !== 0x1f || data[ 1 ] !== 0x8b ) return data;
	const stream = new Blob( [ data ] ).stream().pipeThrough( new DecompressionStream( 'gzip' ) );
	return new Uint8Array( await new Response( stream ).arrayBuffer() );

}

/** Fetches a wasm file and unpacks it. */
export async function fetchWasm( url ) {

	const response = await fetch( url );
	if ( ! response.ok ) throw new Error( `Failed to fetch ${ url }: ${ response.status }` );
	return unpack( await response.arrayBuffer() );

}

/** The module factory, which gets the unpacked main wasm. `read` is fetchWasm or its Node counterpart. */
export function withWasm( moduleFactory, wasmUrl, read = fetchWasm ) {

	return async ( options = {} ) => moduleFactory( {
		...options,
		wasmBinary: options.wasmBinary ?? await read( options.locateFile?.( 'ifcopenshell_wasm.wasm', '' ) ?? wasmUrl ),
	} );

}
