// This file was generated with the assistance of an AI coding tool.
//
// Pay for what you use: the release build of the entry, and what a page
// downloads at once when it imports it, gzipped. ifcopenshell stays an
// import by name and the assets load by URL: they are not counted.
//
// Two checks:
//
//   - the entry stays within BUDGET;
//   - nothing heavy loads at once: no ifcopenshell, no IFC layer, no
//     shell, no GUI and no panel. They load by dynamic import on first use.
//
// A bundler drops what a page does not import, since no module has a side
// effect ("sideEffects": false).

import * as esbuild from 'esbuild';
import { relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { codeOptions, root } from './build.mjs';

// The size of the entry at once, gzipped, in bytes: the size of 2026-12-10
// plus 10 %, plus the geo module of 2026-12-12, plus the clash operations of
// 2026-12-12 (about 3 kB), plus the drawing and authoring functions of
// 2026-12-13 (about 6 kB: the cameras, the sheet layout and the title block
// are plain code of the entry). Raise it only with a reason in the commit.
const BUDGET = 46_000;

// The sources that load only on use.
const ON_USE = [ /^src\/ifc\/(?!helpers|index)/, /^src\/structural\/(solve|checks|report|combinations|frame3dd)\.ts$/, /^src\/shell\/(shell|drop|ribbon|gui|panels\/(?!index))/, /\/dist\/gui\.js$/ ];
const HEAVY = /ifcopenshell/;

const result = await esbuild.build( codeOptions( { write: false } ) );
const bytes = new Map( result.outputFiles.map( ( file ) => [ relative( root, file.path ).replaceAll( '\\', '/' ), file.contents ] ) );
const { outputs } = result.metafile;

// The files that dist/index.js imports statically, and the names of the
// dependencies among them.
const files = new Set();
const names = new Set();
const walk = ( path ) => {

	if ( files.has( path ) ) return;
	files.add( path );
	for ( const item of outputs[ path ].imports ) {

		if ( item.kind !== 'import-statement' ) continue;
		if ( item.external ) names.add( item.path );
		else walk( item.path );

	}

};

walk( 'dist/index.js' );

const failures = [];
const size = [ ...files ].reduce( ( total, file ) => total + gzipSync( bytes.get( file ) ).byteLength, 0 );
console.log( `${ size > BUDGET ? '✗' : '✓' } index  ${ ( size / 1024 ).toFixed( 1 ) } kB gzip  (budget ${ ( BUDGET / 1024 ).toFixed( 1 ) } kB)` );
if ( size > BUDGET ) failures.push( `the entry is ${ size } bytes, over its budget of ${ BUDGET }` );
const heavy = [ ...names ].filter( ( name ) => HEAVY.test( name ) );
if ( heavy.length ) failures.push( `the entry loads at once: ${ heavy.join( ', ' ) }` );
const sources = [ ...files ].flatMap( ( file ) => Object.entries( outputs[ file ].inputs ).filter( ( [ , input ] ) => input.bytesInOutput > 0 ).map( ( [ source ] ) => source ) );
const early = sources.filter( ( source ) => ON_USE.some( ( pattern ) => pattern.test( source ) ) );
if ( early.length ) failures.push( `the entry loads at once what it needs only on use: ${ early.join( ', ' ) }` );

if ( failures.length ) {

	console.error( failures.join( '\n' ) );
	process.exit( 1 );

}
