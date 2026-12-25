// This file was generated with the assistance of an AI coding tool.

import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const filesIn = ( folder: string ) => ( readdirSync( folder, { recursive: true } ) as string[] ).filter( ( name ) => name.endsWith( '.ts' ) ).map( ( name ) => `${ folder }/${ name.replaceAll( '\\', '/' ) }` );
const codeOf = ( file: string ) => readFileSync( file, 'utf8' );
const noComments = ( code: string ) => code.replaceAll( /\/\*[\s\S]*?\*\/|\/\/.*/g, '' );
const importsOf = ( file: string ) => [ ...noComments( codeOf( file ) ).matchAll( /(?:from|import) '([^']+)'/g ) ].map( ( [ , path ] ) => path.startsWith( '.' ) ? new URL( path, `file:///${ file.replaceAll( '../', '' ) }` ).pathname.slice( 1 ) : path );
const PAGE = /\b(document\.|window\.|HTMLElement|localStorage|customElements)/;

it( 'the GUI knows no IFC and no app', () => {

	for ( const file of filesIn( '../ui-kit/src' ) ) {

		expect( noComments( codeOf( file ) ).replaceAll( /ifcviewer(web)?/gi, '' ), file ).not.toMatch( /ifc/i ); // the engine has it in its name
		for ( const path of importsOf( file ) ) expect( path, file ).toMatch( /^ui-kit\// );

	}

} );
it( 'the core and the features know no page, and no feature knows another one', () => {

	for ( const file of [ 'core', 'model', 'files', 'tools', 'ai', 'features' ].flatMap( ( folder ) => filesIn( `src/${ folder }` ) ) ) {

		const own = file.match( /^src\/features\/[^/]+\// )?.[ 0 ] ?? 'src/core/';
		expect( noComments( codeOf( file ) ), file ).not.toMatch( PAGE );
		for ( const path of importsOf( file ) ) if ( path.startsWith( 'src/' ) ) expect( path.startsWith( own ) || /^src\/(core|model|tools|files)\//.test( path ), `${ file } imports ${ path }` ).toBe( true );
		for ( const line of codeOf( file ).split( '\n' ) ) if ( line.includes( "from 'ui-kit'" ) ) expect( line, file ).toMatch( /^import type/ ); // only shapes of data

	}

} );
it( 'the core knows no feature and no wasm file', () => {

	for ( const file of [ ...filesIn( 'src/core' ), ...filesIn( 'src/ai' ) ] ) for ( const path of importsOf( file ) ) expect( path, file ).toMatch( /^(src\/(core|ai|model)\/|ifcopenshell\/(core|toolkit\/)|ui-kit$)/ );

} );
it( 'a tool is a pure function: it imports types only', () => {

	for ( const file of filesIn( 'src/tools' ) ) for ( const line of codeOf( file ).split( '\n' ) ) if ( line.startsWith( 'import' ) ) expect( line, file ).toMatch( /^import type/ );

} );
it( 'only one place names the wasm files', () => {

	for ( const file of filesIn( 'src' ) ) if ( importsOf( file ).some( ( path ) => path.startsWith( 'ifcopenshell/wasm' ) || path === 'ifcopenshell' ) ) expect( file ).toBe( 'src/files/open.ts' );

} );
