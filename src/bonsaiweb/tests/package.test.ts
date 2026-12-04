// This file was generated with the assistance of an AI coding tool.
//
// The entries of the package: each export of package.json is a folder
// entry of src that scripts/build.mjs builds, with its declarations beside
// it in types/. Nothing has a side effect on import but the stylesheet.

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { files, ROOT } from './helpers/source.js';

interface Package {
	exports: Record<string, string | { types: string, default: string }>;
	sideEffects: string[];
	main: string;
	types: string;
}

const pkg = JSON.parse( readFileSync( `${ ROOT }/package.json`, 'utf8' ) ) as Package;
const build = readFileSync( `${ ROOT }/scripts/build.mjs`, 'utf8' );

it( 'exports each entry of src with its declarations', () => {

	const entries = Object.entries( pkg.exports ).filter( ( [ , target ] ) => typeof target === 'object' ) as Array<[ string, { types: string, default: string } ]>;
	for ( const [ key, { types, default: module } ] of entries ) {

		const name = key === '.' ? 'index' : key.slice( 2 );
		const source = name === 'index' ? 'src/index.ts' : `src/${ name }/index.ts`;
		expect( files( 'src', ( file ) => file === source ), source ).toEqual( [ source ] );
		expect( module ).toBe( `./dist/${ name }.js` );
		expect( types ).toBe( `./${ source.replace( /^src/, 'types' ).replace( /\.ts$/, '.d.ts' ) }` );

	}

	// the build makes the same entries, and the worker
	const built = build.match( /\[ \.\.\.DOMAINS, ([^\]]+) \]/ )?.[ 1 ]?.match( /'([a-z]+)'/g )?.map( ( item ) => item.slice( 1, - 1 ) ) ?? [];
	const domains = build.match( /DOMAINS = \[ ([^\]]+) \]/ )?.[ 1 ]?.match( /'([a-z]+)'/g )?.map( ( item ) => item.slice( 1, - 1 ) ) ?? [];
	expect( [ 'index', ...domains, ...built ].sort() ).toEqual( entries.map( ( [ key ] ) => ( key === '.' ? 'index' : key.slice( 2 ) ) ).sort() );
	expect( pkg.main ).toBe( './dist/index.js' );
	expect( pkg.types ).toBe( './types/index.d.ts' );
	expect( pkg.exports[ './bonsai.css' ] ).toBe( './dist/bonsai.css' );
	expect( pkg.sideEffects ).toEqual( [ '**/*.css' ] );

} );

it( 'gives a page the live IFC files and the IFC helpers', async () => {

	const main = await import( '../src/index.js' );
	expect( typeof main.liveFile ).toBe( 'function' );
	expect( typeof main.findLive ).toBe( 'function' );
	expect( pkg.exports[ './ifc' ] ).toEqual( { types: './types/ifc/index.d.ts', default: './dist/ifc.js' } );

} );
