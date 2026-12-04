// This file was generated with the assistance of an AI coding tool.

// Reads the source for the rule tests: tests/layers.test.mjs (the library)
// and ../bonsaiweb-addons/tests/rules.test.mjs (the add-ons).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
// The package folder: the docs, the app and the README (root is legacy/).
export const pkg = resolve( root, '..' );
// A path of the package: in legacy/ when it is there, else beside it.
export const at = ( path ) => ( existsSync( resolve( root, path ) ) ? resolve( root, path ) : resolve( pkg, path ) );
export const rel = ( file ) => relative( root, file ).split( '\\' ).join( '/' );

// Source without comments: an import or a word in prose is not code.
export const code = ( text ) => text.replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /^\s*\/\/.*$/gm, '' ).replace( /([;,{}()\]])\s*\/\/.*$/gm, '$1' );

export function specifiers( text, { dynamic = true } = {} ) {

	text = code( text );
	const out = [];
	for ( const match of text.matchAll( /from\s+['"]([^'"]+)['"]/g ) ) out.push( match[ 1 ] );
	for ( const match of text.matchAll( /import\s+['"]([^'"]+)['"]/g ) ) out.push( match[ 1 ] );
	if ( dynamic ) for ( const match of text.matchAll( /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g ) ) out.push( match[ 1 ] );
	return out;

}

// Every file an entry reaches, and the packages it imports.
export function walk( entry, options ) {

	const seen = new Set();
	const bare = new Set();
	const visit = ( file ) => {

		if ( seen.has( file ) ) return;
		seen.add( file );
		for ( const spec of specifiers( readFileSync( file, 'utf8' ), options ) ) {

			if ( ! spec.startsWith( '.' ) ) {

				bare.add( spec.replace( /\?url$/, '' ) );
				continue;

			}

			let next = resolve( dirname( file ), spec );
			if ( ! /\.[cm]?js$/.test( next ) ) next += '.js';
			visit( next );

		}

	};

	visit( at( entry ) );
	return { files: [ ...seen ].map( rel ), bare };

}

export function sources( dir, filter = () => true ) {

	const out = [];
	const visit = ( path ) => {

		for ( const name of readdirSync( path ) ) {

			const full = join( path, name );
			if ( name === 'node_modules' || name === 'dist' || name === 'wasm' ) continue;
			if ( statSync( full ).isDirectory() ) visit( full );
			else if ( name.endsWith( '.js' ) && filter( rel( full ) ) ) out.push( full );

		}

	};

	visit( at( dir ) );
	return out;

}

// Every text file of these folders: no doc keeps the old names.
const HISTORY = [];
export const texts = ( dirs = [ 'src', 'tests', 'scripts', 'types', 'docs' ] ) => {

	const out = [];
	const visit = ( path ) => {

		for ( const name of readdirSync( path ) ) {

			const full = join( path, name );
			if ( [ 'node_modules', 'dist', 'wasm', 'vendor', 'test-results', 'playwright-report' ].includes( name ) ) continue;
			if ( statSync( full ).isDirectory() ) visit( full );
			else if ( /\.(m?js|ts|md|html|json)$/.test( name ) && name !== 'package-lock.json' && ! HISTORY.includes( rel( full ) ) ) out.push( full );

		}

	};

	for ( const dir of dirs ) visit( at( dir ) );
	for ( const name of [ 'README.md', 'AGENTS.md', 'CLAUDE.md' ] ) {

		try {

			if ( statSync( at( name ) ).isFile() ) out.push( at( name ) );

		} catch {

			// not in this checkout

		}

	}

	return out.filter( ( file ) => ! /\/(layers|rules)\.test\.mjs$/.test( file.split( '\\' ).join( '/' ) ) );

};

export const GUI = [ '@aeco-dev/gui', '@aeco-dev/layout' ];
export const isUi = ( file ) => file.endsWith( '/ui.js' ) || file.startsWith( 'src/shell/' ) || file === 'src/modules/panels.js';
