// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Writes package/: the npm package @aeco-dev/ifcopenshell, made from the two
// upstream packages of this repository, which this script does not change:
//
//   dist/   the build of ../ifcopenshell-js (npm run build there first)
//   wasm/   the staged wasm of ../ifcopenshell-wasm (npm run stage there first)
//
// The JS imports the wasm as "@ifcopenshell/wasm". Here that becomes
// "@aeco-dev/ifcopenshell/wasm", a self-reference through "exports", so the
// package needs no other package, and the browser and node conditions of the
// wasm entry stay. The browser build of ifcopenshell-js (dist/browser, its
// "cdn" condition) is left out: its URLs name the upstream packages.
//
// Every .wasm file is gzipped, to .wasm.gz. The entry files that load them are the
// ones in wasm-entry/, in place of those of ../ifcopenshell-wasm.
//
// Every .mjs file becomes a .js file: some web hosts send .mjs as text/plain, and a
// browser refuses such a module.
//
// With AECO_WASM_THREADS_DIR set to the output of a threaded build (its ifcwrap/wasm
// folder), the package also holds wasm-threads/: the same wasm entry files, with the
// threaded main module and plugins. Its generated API must be the same as the one of
// the non-threaded build: wasm-threads/ re-exports that one, so both builds share one
// copy of the API classes.
//
//   node scripts/assemble.mjs        then: cd package && npm publish

import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const js = resolve( here, '../ifcopenshell-js' );
const wasm = resolve( here, '../ifcopenshell-wasm' );
const repository = resolve( here, '../../..' );
const out = join( here, 'package' );

const read = ( path ) => JSON.parse( readFileSync( path, 'utf8' ) );
const source = read( join( here, 'package.json' ) );
const jsPackage = read( join( js, 'package.json' ) );
const wasmPackage = read( join( wasm, 'package.json' ) );

for ( const path of [ join( js, 'dist/index.js' ), join( wasm, 'wasm/ifcopenshell_wasm.wasm' ) ] ) {

	if ( ! existsSync( path ) ) throw new Error( `${ path } is missing: build ifcopenshell-js and stage ifcopenshell-wasm first` );

}

rmSync( out, { recursive: true, force: true } );

// dist/: the JS, with the wasm imports renamed
cpSync( join( js, 'dist' ), join( out, 'dist' ), { recursive: true, filter: ( path ) => path !== join( js, 'dist/browser' ) } );
const NAME = /(['"])@ifcopenshell\/wasm(\/api)?\1/g;
for ( const entry of readdirSync( join( out, 'dist' ), { recursive: true, withFileTypes: true } ) ) {

	if ( ! entry.isFile() || ! /\.(js|d\.ts)$/.test( entry.name ) ) continue;
	const path = join( entry.parentPath, entry.name );
	const text = readFileSync( path, 'utf8' );
	const renamed = text.replace( NAME, ( _, quote, api = '' ) => `${ quote }${ source.name }/wasm${ api }${ quote }` );
	if ( renamed !== text ) writeFileSync( path, renamed );

}

// wasm/: the files of the wasm package, as that package lays them out
for ( const pattern of wasmPackage.files ) {

	const folder = dirname( pattern );
	const name = basename( pattern );
	const match = new RegExp( `^${ name.replace( /\./g, '\\.' ).replace( /\*/g, '.*' ) }$` );
	const from = join( wasm, folder );
	if ( ! existsSync( from ) ) continue;
	for ( const file of readdirSync( from ) ) if ( match.test( file ) ) cpSync( join( from, file ), join( out, 'wasm', folder, file ), { recursive: true } );

}

cpSync( join( here, 'wasm-entry' ), join( out, 'wasm' ), { recursive: true } );

// wasm-threads/: the threaded build, when there is one
const threadsSource = process.env.AECO_WASM_THREADS_DIR ? resolve( process.env.AECO_WASM_THREADS_DIR ) : null;
if ( threadsSource ) await assembleThreads( threadsSource );

const folders = threadsSource ? [ 'wasm', 'wasm-threads' ] : [ 'wasm' ];
for ( const folder of folders ) compress( join( out, folder ) );
for ( const folder of folders ) rename( join( out, folder, 'wasm' ) );

async function assembleThreads( source ) {

	const staged = join( out, 'wasm' );
	const target = join( out, 'wasm-threads' );
	const manifestOf = ( folder ) => readFileSync( join( folder, 'ifcopenshell_plugins.json' ), 'utf8' );
	if ( JSON.stringify( JSON.parse( manifestOf( source ) ) ) !== JSON.stringify( JSON.parse( manifestOf( join( staged, 'wasm' ) ) ) ) ) {

		throw new Error( `${ source }: its plugins are not the plugins of the non-threaded build` );

	}

	// The stage script of ifcopenshell-wasm cuts and minifies the generated modules; do the same here.
	const { cutWasm } = await import( pathToFileURL( join( wasm, 'scripts/cut.mjs' ) ) );
	const { transform } = createRequire( join( wasm, 'package.json' ) )( 'esbuild' );
	const minify = async ( path ) => ( await transform( readFileSync( path, 'utf8' ), { format: 'esm', legalComments: 'inline', minify: true, target: 'es2022' } ) ).code;
	if ( await minify( join( source, 'ifcopenshell_api.mjs' ) ) !== readFileSync( join( staged, 'wasm/ifcopenshell_api.mjs' ), 'utf8' ) ) {

		throw new Error( `${ source }: its generated API is not the API of the non-threaded build` );

	}

	// the entry files (index.js, browser.js, asset-manifest.js, plugins/ ...), which name their files relative to themselves
	cpSync( staged, target, { recursive: true, filter: ( path ) => path !== join( staged, 'wasm' ) } );
	mkdirSync( join( target, 'wasm/plugins' ), { recursive: true } );
	const glues = [ 'ifcopenshell_wasm.mjs', 'ifcopenshell_wasm.node.mjs' ];
	for ( const name of [ ...glues, 'ifcopenshell_wasm.wasm', 'ifcopenshell_plugins.json', 'ifcopenshell_api.d.ts', 'ifcopenshell_api.mjs' ] ) cpSync( join( source, name ), join( target, 'wasm', name ) );
	for ( const entries of Object.values( JSON.parse( manifestOf( source ) ) ) ) {

		for ( const entry of Object.values( entries ) ) cpSync( join( source, entry.wasm ), join( target, 'wasm', entry.wasm ) );

	}

	await cutWasm( join( target, 'wasm' ) );
	for ( const name of glues ) writeFileSync( join( target, 'wasm', name ), await minify( join( target, 'wasm', name ) ) );
	writeFileSync( join( target, 'wasm/ifcopenshell_api.mjs' ), "export * from '../../wasm/wasm/ifcopenshell_api.mjs';\n" );

}

// Gzips each .wasm file and changes its name in the plugin entries and manifests
function compress( folder ) {

	let before = 0, after = 0;
	for ( const entry of readdirSync( folder, { recursive: true, withFileTypes: true } ) ) {

		if ( ! entry.isFile() ) continue;
		const path = join( entry.parentPath, entry.name );
		if ( entry.name.endsWith( '.wasm' ) ) {

			writeFileSync( `${ path }.gz`, gzipSync( readFileSync( path ), { level: 9 } ) );
			before += statSync( path ).size;
			after += statSync( `${ path }.gz` ).size;
			rmSync( path );

		} else if ( entry.name === 'asset-manifest.js' || entry.name === 'ifcopenshell_plugins.json' || basename( dirname( entry.parentPath ) ) === 'plugins' ) {

			writeFileSync( path, readFileSync( path, 'utf8' ).replaceAll( '.wasm"', '.wasm.gz"' ) );

		}

	}

	console.log( `${ basename( folder ) }: .wasm files ${ ( before / 1e6 ).toFixed( 1 ) } MB, gzipped ${ ( after / 1e6 ).toFixed( 1 ) } MB` );

}

// Makes each .mjs file a .js file, and changes the names in them: a thread starts from the file of its module
function rename( folder ) {

	for ( const name of readdirSync( folder ).filter( ( name ) => name.endsWith( '.mjs' ) ) ) {

		const text = readFileSync( join( folder, name ), 'utf8' );
		writeFileSync( join( folder, name.replace( /\.mjs$/, '.js' ) ), text.replace( /(ifcopenshell_[\w.]+)\.mjs/g, '$1.js' ) );
		rmSync( join( folder, name ) );

	}

}

// "exports": the entries of ifcopenshell-js with no "cdn", and the wasm
// entries of the wasm package under ./wasm (and ./wasm-threads)
const exports = {};
for ( const [ key, value ] of Object.entries( jsPackage.exports ) ) {

	const { cdn, ...rest } = value;
	exports[ key ] = rest;

}

// The names of the wasm package are shorter here: ./core is ./wasm/core, and
// ./plugins/schema/ifc4 is ./wasm/schema/ifc4.
for ( const folder of folders ) {

	const inFolder = ( entry ) => Object.fromEntries( Object.entries( entry ).map( ( [ key, path ] ) => [ key, path.replace( /^\.\//, `./${ folder }/` ).replace( /\.mjs$/, '.js' ) ] ) );
	exports[ `./${ folder }` ] = inFolder( wasmPackage.exports[ '.' ] );
	exports[ `./${ folder }/core` ] = inFolder( wasmPackage.exports[ './core' ] );
	for ( const kind of readdirSync( join( out, folder, 'plugins' ) ) ) exports[ `./${ folder }/${ kind }/*` ] = inFolder( { types: './plugin.d.ts', default: `./plugins/${ kind }/*.js` } );
	if ( folder === 'wasm' ) exports[ './wasm/api' ] = inFolder( wasmPackage.exports[ './api' ] ); // both builds share it
	exports[ `./${ folder }/*` ] = `./${ folder }/*`;

}

const { private: _, scripts: __, ...fields } = source;
writeFileSync( join( out, 'package.json' ), JSON.stringify( {
	...fields,
	type: 'module',
	main: jsPackage.main,
	types: jsPackage.types,
	sideEffects: false,
	exports,
	// The dependencies of ifcopenshell-js, less @ifcopenshell/wasm, which this package holds under wasm/
	dependencies: Object.fromEntries( Object.entries( jsPackage.dependencies ).filter( ( [ name ] ) => name !== '@ifcopenshell/wasm' ) ),
	files: [ 'dist', ...folders, 'README.md', 'COPYING', 'COPYING.LESSER' ],
}, null, 2 ) + '\n' );

cpSync( join( here, 'README.md' ), join( out, 'README.md' ) );
for ( const file of [ 'COPYING', 'COPYING.LESSER' ] ) cpSync( join( repository, file ), join( out, file ) );

// A file: link (src/bonsaiweb) does not install the dependencies of the package, so install them
// here. npm pack leaves node_modules out.
execSync( 'npm install --omit=dev --no-package-lock --ignore-scripts', { cwd: out, stdio: 'inherit' } );

console.log( `${ source.name } ${ source.version } written to ${ out }` );
