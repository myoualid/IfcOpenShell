// This file was generated with the assistance of an AI coding tool.

// The architecture, checked from the source:
//
//   1. The headless entry and every plugin entry reach no gui code; a
//      plugin's ui is a lazy import that only a shell makes.
//   2. Commands touch no DOM, no browser storage and no shell.
//   3. The core, the services and the persistence never import a panel, the
//      shell or a plugin.
//   4. Session state lives on the instance: no module-level `let` in the
//      core, the services or the commands, and no global API object.
//   5. The library does not act like an application: no keyboard, no URL,
//      no global error handler, no patched fetch outside the shell.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const rel = ( file ) => relative( root, file ).split( '\\' ).join( '/' );

// Source without comments: an import or a word in prose is not code.
const code = ( text ) => text.replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /^\s*\/\/.*$/gm, '' ).replace( /([;,{}()\]])\s*\/\/.*$/gm, '$1' );

function specifiers( text, { dynamic = true } = {} ) {

	text = code( text );
	const out = [];
	for ( const match of text.matchAll( /from\s+['"]([^'"]+)['"]/g ) ) out.push( match[ 1 ] );
	for ( const match of text.matchAll( /import\s+['"]([^'"]+)['"]/g ) ) out.push( match[ 1 ] );
	if ( dynamic ) for ( const match of text.matchAll( /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g ) ) out.push( match[ 1 ] );
	return out;

}

// Every file an entry reaches, and the packages it imports.
function walk( entry, options ) {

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

	visit( resolve( root, entry ) );
	return { files: [ ...seen ].map( rel ), bare };

}

function sources( dir, filter = () => true ) {

	const out = [];
	const visit = ( path ) => {

		for ( const name of readdirSync( path ) ) {

			const full = join( path, name );
			if ( name === 'node_modules' || name === 'dist' || name === 'wasm' ) continue;
			if ( statSync( full ).isDirectory() ) visit( full );
			else if ( name.endsWith( '.js' ) && filter( rel( full ) ) ) out.push( full );

		}

	};

	visit( resolve( root, dir ) );
	return out;

}

const GUI = [ '@aeco-dev/gui', '@aeco-dev/layout' ];
const isUi = ( file ) => file.endsWith( '/ui.js' ) || file.startsWith( 'src/shell/' ) || file.endsWith( '/commandbar.js' );

describe( 'entries', () => {

	it( 'the headless entry reaches no gui, no panel and no shell', () => {

		const { files, bare } = walk( 'src/index.js' );
		for ( const marker of GUI ) assert.equal( bare.has( marker ), false, marker );
		assert.deepEqual( files.filter( isUi ), [] );

	} );

	it( 'a plugin entry reaches no gui until its ui is imported', () => {

		const entries = [
			'addons/dropbox/index.js', 'addons/profiler/index.js', 'addons/planning/index.js', 'addons/costing/index.js', 'addons/review/index.js', 'addons/library/index.js',
		];
		for ( const entry of entries ) {

			const { files, bare } = walk( entry, { dynamic: false } );
			for ( const marker of GUI ) assert.equal( bare.has( marker ), false, `${ entry } → ${ marker }` );
			assert.deepEqual( files.filter( isUi ), [], entry );

		}

	} );

	it( 'the shell reaches every module panel and the gui packages, and no ifcopenshell before it draws', () => {

		const { files, bare } = walk( 'src/shell/index.js' );
		for ( const panel of [ 'project', 'settings', 'georeferencing', 'properties', 'spatial-hierarchy', 'terminal', 'viewer' ] ) {

			assert.ok( files.includes( `src/modules/${ panel }/ui.js` ), panel );

		}

		for ( const marker of GUI ) assert.ok( bare.has( marker ), marker );
		const eager = walk( 'src/shell/index.js', { dynamic: false } ).bare;
		assert.equal( eager.has( 'ifcopenshell' ), false );

	} );

} );

describe( 'rules', () => {

	const commandFiles = [
		...sources( 'src', ( file ) => /\/commands\.js$/.test( file ) && ! file.startsWith( 'src/core/' ) && ! file.startsWith( 'src/script/' ) ),
		...sources( 'addons', ( file ) => /^addons\/[^/]+\/commands\.js$/.test( file ) ),
	];

	it( 'commands touch no DOM, no browser storage and no shell', () => {

		assert.ok( commandFiles.length >= 10 );
		const problems = [];
		for ( const file of commandFiles ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const pattern of [ /(?<![\w/])document\.(?!js\b)/, /\bwindow\./, /localStorage/, /\bpickFile\(/, /from '(?:[^']*\/)?shell\//, /from '@aeco-dev\/(gui|layout)'/ ] ) {

				if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the core, the services and the persistence import no panel, shell or plugin', () => {

		const problems = [];
		for ( const file of sources( 'src', ( path ) => /^src\/(core|services|persistence)\//.test( path ) || path === 'src/session.js' ) ) {

			for ( const spec of specifiers( readFileSync( file, 'utf8' ) ) ) {

				if ( /\/(shell|plugins)\/|\/ui\.js$|^@aeco-dev\/(gui|layout)/.test( spec ) ) problems.push( `${ rel( file ) } → ${ spec }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'session state lives on the instance', () => {

		// A page holds one set of viewer scripts; that is page state, not session state.
		const allowed = new Set( [ 'src/services/viewer.js:scriptsLoading' ] );
		const problems = [];
		for ( const file of [ ...sources( 'src', ( path ) => /^src\/(core|services)\//.test( path ) || path === 'src/session.js' ), ...commandFiles ] ) {

			for ( const match of readFileSync( file, 'utf8' ).matchAll( /^let (\w+)/gm ) ) {

				if ( ! allowed.has( `${ rel( file ) }:${ match[ 1 ] }` ) ) problems.push( `${ rel( file ) }: let ${ match[ 1 ] }` );

			}

		}

		for ( const file of [ ...sources( 'src' ), ...sources( 'addons' ), ...sources( 'app' ) ] ) {

			if ( /globalThis\.bonsaiweb/.test( readFileSync( file, 'utf8' ) ) ) problems.push( `${ rel( file ) }: globalThis.bonsaiweb` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the library leaves the page to the page', () => {

		const problems = [];
		// The worker has its own global scope; the Dropbox file browser is a panel.
		const pageCode = ( path ) => path.startsWith( 'src/shell/' ) || /\/ui\.js$|commandbar\.js$|explorer\.js$|pipeline\/worker\.js$/.test( path );
		for ( const file of sources( 'src', ( path ) => ! pageCode( path ) ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const pattern of [ /addEventListener\( 'keydown'/, /\blocation\.(search|hash|href)/, /'unhandledrejection'/, /globalThis\.fetch\s*=/, /addEventListener\( 'beforeunload'/ ] ) {

				if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

} );
