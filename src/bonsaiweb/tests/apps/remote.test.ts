// This file was generated with the assistance of an AI coding tool.
//
// The ?src= link of the example app (app/remote.js): which URL is fetched,
// the name of the file, and what is not a model.

import { expect, it } from 'vitest';
import { contentUrl, fileNameFromUrl, isHtmlBody, isZipBody, sharedSrc } from '../../apps/shared/src/remote.js';

const HOUSE = 'https://raw.githubusercontent.com/aothms/IfcOpenHouse/refs/heads/master/IfcOpenHouse_IFC4.ifc';

it( 'reads one src parameter, and leaves a plain file URL as it is', () => {

	expect( sharedSrc( `?src=${ encodeURIComponent( HOUSE ) }` ) ).toBe( HOUSE );
	expect( sharedSrc( `?src=${ HOUSE }` ) ).toBe( HOUSE );
	expect( sharedSrc( '' ) ).toBe( '' );
	expect( contentUrl( HOUSE ) ).toBe( HOUSE );
	expect( fileNameFromUrl( HOUSE ) ).toBe( 'IfcOpenHouse_IFC4.ifc' );

} );

it( 'fetches a Dropbox file from the content host, and refuses a folder', () => {

	const url = new URL( contentUrl( 'https://www.dropbox.com/scl/fi/abc/Site.zip?rlkey=xyz&dl=0' ) );
	expect( url.hostname ).toBe( 'dl.dropboxusercontent.com' );
	expect( url.pathname ).toBe( '/scl/fi/abc/Site.zip' );
	expect( url.searchParams.get( 'rlkey' ) ).toBe( 'xyz' );
	expect( url.searchParams.get( 'dl' ) ).toBe( '1' );
	expect( fileNameFromUrl( url.href ) ).toBe( 'Site.zip' );
	expect( () => contentUrl( 'https://www.dropbox.com/scl/fo/abc/Site?rlkey=xyz&dl=0' ) ).toThrow( /folder link/ );

} );

it( 'knows an HTML page and a zip from a model', () => {

	const text = ( value: string ): Uint8Array => new TextEncoder().encode( value );
	expect( isHtmlBody( text( '<!DOCTYPE html><html>' ) ) ).toBe( true );
	expect( isHtmlBody( text( 'ISO-10303-21;' ) ) ).toBe( false );
	expect( isZipBody( new Uint8Array( [ 0x50, 0x4b, 0x03, 0x04 ] ) ) ).toBe( true );
	expect( isZipBody( text( 'ISO-10303-21;' ) ) ).toBe( false );

} );
