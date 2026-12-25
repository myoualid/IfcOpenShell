// This file was generated with the assistance of an AI coding tool.
//
// What a file of the toolkit may import. Each module can be used alone, and
// none of them knows a page, a user interface or an undo history.

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath( new URL( '../../src/toolkit/', import.meta.url ) );
const files = ( readdirSync( root, { recursive: true } ) as string[] ).filter( ( name ) => name.endsWith( '.ts' ) ).map( ( name ) => name.replaceAll( '\\', '/' ) );
const codeOf = ( file: string ) => readFileSync( root + file, 'utf8' ).replaceAll( /\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, '' );
const importsOf = ( file: string ) => [ ...codeOf( file ).matchAll( /(?:from|import\(?) ?'([^']+)'/g ) ].map( ( [ , path ] ) => path!.startsWith( '.' ) ? new URL( path!, `file:///src/toolkit/${ file }` ).pathname.slice( 1 ) : path! );

const PACKAGES = [ 'clipper2-ts', 'fast-xml-parser', 'fflate' ];
/** The modules that a module may use, besides shared. */
const MAY_USE: Record<string, string[]> = { model: [ 'placement' ], cost: [ 'schedule' ], resource: [ 'schedule' ], clash: [ 'placement' ], federation: [ 'placement' ], sync: [ 'diff', 'placement' ] };

it( 'the toolkit uses ifcopenshell and three small packages, and never the entry that ships every plugin', () => {

	for ( const file of files ) for ( const path of importsOf( file ) ) {

		expect( path.startsWith( 'src/' ) || PACKAGES.includes( path ), `${ file } imports ${ path }` ).toBe( true );
		expect( path, file ).not.toBe( 'src/index.js' );

	}

} );

it( 'a module uses only the modules it may use', () => {

	for ( const file of files ) for ( const path of importsOf( file ) ) {

		const [ from, to ] = [ file.split( '/' )[ 0 ]!, path.match( /^src\/toolkit\/(\w+)\// )?.[ 1 ] ];
		if ( to && to !== from && to !== 'shared' ) expect( MAY_USE[ from ] ?? [], `${ file } imports ${ path }` ).toContain( to );

	}

} );

it( 'the toolkit knows no page and keeps no steps of undo', () => {

	for ( const file of files ) expect( codeOf( file ), file ).not.toMatch( /\b(document\.|window\.|HTMLElement|localStorage|customElements)|beginTransaction|\.undo\(/ );

} );
