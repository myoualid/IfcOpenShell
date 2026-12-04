// This file was generated with the assistance of an AI coding tool.
//
// The package has one entry, src/index.ts, built to dist/index.js with its
// declarations in types/. No module has a side effect on import, so a
// bundler keeps only what a page imports.

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ROOT } from '../helpers/source.js';

interface Package {
	exports: Record<string, string | { types: string, default: string }>;
	sideEffects: boolean;
	main: string;
	types: string;
}

const pkg = JSON.parse( readFileSync( `${ ROOT }/package.json`, 'utf8' ) ) as Package;
const build = readFileSync( `${ ROOT }/scripts/build.mjs`, 'utf8' );

it( 'exports one entry, with its declarations, and no side effects', () => {

	expect( pkg.exports ).toEqual( {
		'.': { types: './types/index.d.ts', default: './dist/index.js' },
		'./package.json': './package.json',
	} );
	expect( pkg.main ).toBe( './dist/index.js' );
	expect( pkg.types ).toBe( './types/index.d.ts' );
	expect( pkg.sideEffects ).toBe( false );
	// the build makes the entry and the worker the engine starts by URL
	expect( build ).toMatch( /ENTRIES = \{\s*index: 'src\/index\.ts',\s*'ifc-worker': 'src\/ifc\/worker\.ts',\s*\};/ );

} );

it( 'gives every part from the one entry', async () => {

	const main = await import( '../../src/index.js' );
	for ( const name of [ 'createProject', 'createEngine', 'liveFile', 'psetValues', 'attachUndo', 'writeProject', 'objectSetColor', 'createShell', 'createTestProject' ] ) expect( typeof ( main as Record<string, unknown> )[ name ], name ).not.toBe( 'undefined' );

} );
