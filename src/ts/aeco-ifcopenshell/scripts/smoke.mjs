// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Checks package/ (npm run assemble first) in Node: opens an IFC4 file, makes its
// geometry with manifold and prints the number of shapes as JSON. Run once for each
// wasm build: each process can init only one.
//
//   node scripts/smoke.mjs <file.ifc> wasm            the non-threaded wasm, 1 thread
//   node scripts/smoke.mjs <file.ifc> wasm-threads    the threaded wasm, 4 threads

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [ path, kind = 'wasm' ] = process.argv.slice( 2 );
if ( ! path || ! [ 'wasm', 'wasm-threads' ].includes( kind ) ) throw new Error( 'usage: node scripts/smoke.mjs <file.ifc> wasm|wasm-threads' );

const out = join( resolve( dirname( fileURLToPath( import.meta.url ) ), '..' ), 'package' );
const load = ( file ) => import( pathToFileURL( join( out, file ) ).href );
const ifcopenshell = await load( 'dist/index.js' );
const geom = await load( 'dist/geom/index.js' );

const threads = kind === 'wasm-threads';
const options = threads ? { wasmAssets: await ( await load( 'wasm-threads/index.js' ) ).resolveWasmAssets() } : {};
const runtime = await ifcopenshell.init( options );
for ( const [ plugin, id ] of [ [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ], [ 'kernel', 'manifold' ] ] ) await runtime.loadPlugin( plugin, id );

const bytes = readFileSync( path );
const settings = new geom.Settings();

// A lazy open is for reading: geometry on it must throw.
const lazy = ifcopenshell.open( bytes, 'model.ifc', { lazy: true } );
let refused = false;
try {

	new geom.Iterator( settings, lazy, { geometryLibrary: 'manifold' } );

} catch ( error ) {

	refused = /full parse/.test( String( error?.message ) );

}

if ( ! refused ) throw new Error( 'Geometry on a lazily opened file did not throw' );

const file = ifcopenshell.open( bytes, 'model.ifc' );
const iterator = new geom.Iterator( settings, file, { geometryLibrary: 'manifold', numThreads: threads ? 4 : 1 } );
let shapes = 0;
if ( iterator.initialize() ) {

	do {

		iterator.get();
		shapes ++;

	} while ( iterator.next() );

}

if ( shapes === 0 ) throw new Error( 'No shapes' );
console.log( JSON.stringify( { kind, threaded: Boolean( runtime.raw?.threaded ), shapes } ) );
process.exit( 0 );
