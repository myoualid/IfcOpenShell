// This file was generated with the assistance of an AI coding tool.
//
// The zip reader and writer: STORE and DEFLATE entries, no ZIP64.

import { describe, expect, it } from 'vitest';
import { listZipEntries, readZipEntry, writeStoredZip } from '../../src/project/files/zip.js';

const text = ( value: string ): Uint8Array => new TextEncoder().encode( value );

async function deflateRaw( data: Uint8Array ): Promise<Uint8Array> {

	const stream = new Blob( [ data as BlobPart ] ).stream().pipeThrough( new CompressionStream( 'deflate-raw' ) );
	return new Uint8Array( await new Response( stream ).arrayBuffer() );

}

// A zip of one entry, written with the DEFLATE method.
function deflatedZip( name: string, deflated: Uint8Array, size: number ): Uint8Array {

	const zip = writeStoredZip( [ { name, data: deflated } ] );
	const view = new DataView( zip.buffer );
	// method 8 in the local header and the central header; the real size
	view.setUint16( 8, 8, true );
	const central = 30 + name.length + deflated.byteLength;
	view.setUint16( central + 10, 8, true );
	view.setUint32( central + 24, size, true );
	return zip;

}

describe( 'zip', () => {

	it( 'lists the entries in order, and reads each one back', async () => {

		const files = [
			{ name: 'model.ifc', data: text( 'ISO-10303-21;\nHEADER;' ) },
			{ name: 'model.ifcview', data: new Uint8Array( [ 0x89, 0, 0xff, 0xfe ] ) },
			{ name: 'nested/other.txt', data: text( 'bystander' ) },
		];
		const zip = writeStoredZip( files );
		const entries = listZipEntries( zip );
		expect( entries.map( ( entry ) => entry.name ) ).toEqual( [ 'model.ifc', 'model.ifcview', 'nested/other.txt' ] );
		for ( const [ index, entry ] of entries.entries() ) {

			expect( entry.compressionMethod ).toBe( 0 );
			expect( entry.compressedSize ).toBe( entry.uncompressedSize );
			expect( Array.from( await readZipEntry( zip, entry ) ) ).toEqual( Array.from( files[ index ]!.data ) );

		}

	} );

	it( 'inflates a DEFLATE entry', async () => {

		const source = text( 'IFCWALL '.repeat( 200 ) );
		const deflated = await deflateRaw( source );
		const zip = deflatedZip( 'a.ifc', deflated, source.byteLength );
		const [ entry ] = listZipEntries( zip );
		expect( entry!.compressionMethod ).toBe( 8 );
		expect( new TextDecoder().decode( await readZipEntry( zip, entry! ) ) ).toBe( 'IFCWALL '.repeat( 200 ) );

	} );

	it( 'refuses ZIP64 rather than reading wrong offsets', () => {

		const zip = writeStoredZip( [ { name: 'a.txt', data: text( 'hi' ) } ] );
		new DataView( zip.buffer ).setUint16( zip.byteLength - 22 + 10, 0xffff, true );
		expect( () => listZipEntries( zip ) ).toThrow( /ZIP64/ );

	} );

	it( 'refuses what is not a zip', () => {

		expect( () => listZipEntries( text( 'not a zip at all, just text' ) ) ).toThrow( /not a zip/ );

	} );

} );
