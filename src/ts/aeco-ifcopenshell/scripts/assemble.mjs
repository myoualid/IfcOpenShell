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
//   node scripts/assemble.mjs        then: cd package && npm publish

import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
	for ( const file of readdirSync( from ) ) if ( match.test( file ) ) cpSync( join( from, file ), join( out, 'wasm', folder, file ) );

}

// "exports": the entries of ifcopenshell-js with no "cdn", and the wasm
// entries of the wasm package under ./wasm
const exports = {};
for ( const [ key, value ] of Object.entries( jsPackage.exports ) ) {

	const { cdn, ...rest } = value;
	exports[ key ] = rest;

}

const inWasm = ( path ) => path.replace( /^\.\//, './wasm/' );
const inWasmEntry = ( value ) => typeof value === 'string' ? inWasm( value ) : Object.fromEntries( Object.entries( value ).map( ( [ key, path ] ) => [ key, inWasm( path ) ] ) );
exports[ './wasm' ] = inWasmEntry( wasmPackage.exports[ '.' ] );
exports[ './wasm/api' ] = inWasmEntry( wasmPackage.exports[ './api' ] );
exports[ './wasm/*' ] = './wasm/*';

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
	files: [ 'dist', 'wasm', 'README.md', 'COPYING', 'COPYING.LESSER' ],
}, null, 2 ) + '\n' );

cpSync( join( here, 'README.md' ), join( out, 'README.md' ) );
for ( const file of [ 'COPYING', 'COPYING.LESSER' ] ) cpSync( join( repository, file ), join( out, file ) );

// A file: link (src/bonsaiweb) does not install the dependencies of the package, so install them
// here. npm pack leaves node_modules out.
execSync( 'npm install --omit=dev --no-package-lock --ignore-scripts', { cwd: out, stdio: 'inherit' } );

console.log( `${ source.name } ${ source.version } written to ${ out }` );
