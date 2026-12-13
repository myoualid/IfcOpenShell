// This file was generated with the assistance of an AI coding tool.
//
// The layers of docs/architecture.md: each folder of src/ imports only the
// folders its row gives, and never the index.ts of another folder. A type
// import is left out: it is not in the built code. The engine loads ifc/
// only by dynamic import. A file outside src/ (the assets of Bonsai) comes
// in only as text, with ?raw.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const SRC = resolve( dirname( fileURLToPath( import.meta.url ) ), '../../src' );

const ALLOWED: Record<string, string[]> = {
	context: [],
	ifc: [ 'context' ],
	engine: [ 'context' ],
	undo: [ 'context', 'engine' ],
	storage: [ 'context', 'engine' ],
	model: [ 'context', 'ifc', 'engine' ],
	object: [ 'context', 'ifc', 'engine' ],
	view: [ 'context', 'ifc', 'engine' ],
	geo: [ 'context', 'engine' ],
	clash: [ 'context', 'engine', 'object', 'view', 'shell' ],
	structural: [],
	author: [ 'context', 'engine', 'undo' ],
	shell: [ 'context', 'ifc', 'engine', 'undo', 'storage', 'model', 'object', 'view' ],
};

const files = ( readdirSync( SRC, { recursive: true } ) as string[] )
	.map( ( file ) => file.replaceAll( '\\', '/' ) )
	.filter( ( file ) => file.includes( '/' ) && file.endsWith( '.ts' ) && ! file.endsWith( '.d.ts' ) );

// The static imports that stay in the built code, as paths from src/.
function imports( file: string ): string[] {

	const text = readFileSync( resolve( SRC, file ), 'utf8' );
	const found = text.matchAll( /^\s*(?:import|export)\s+(?!type\b)[^'"]*?from\s+'(\.[^']+)'/gm );
	return [ ...found ].map( ( match ) => relative( SRC, resolve( SRC, dirname( file ), match[ 1 ]! ) ).replaceAll( '\\', '/' ) );

}

it( 'each folder imports only the folders above it, never their index.ts', () => {

	const faults: string[] = [];
	for ( const file of files ) {

		const folder = file.split( '/' )[ 0 ]!;
		for ( const target of imports( file ) ) {

			const other = target.split( '/' )[ 0 ]!;
			if ( other === folder ) continue;
			// a file outside src/, such as the stylesheet of Bonsai, comes in only as text
			if ( other === '..' ) {

				if ( ! target.endsWith( '?raw' ) ) faults.push( `${ file } imports ${ target }, outside src/, as code` );
				continue;

			}

			if ( ! ALLOWED[ folder ]!.includes( other ) ) faults.push( `${ file } imports ${ target }` );
			else if ( target === `${ other }/index.js` ) faults.push( `${ file } imports the index of ${ other }` );

		}

	}

	expect( faults ).toEqual( [] );

} );
