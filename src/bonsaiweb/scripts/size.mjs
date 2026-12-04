// This file was generated with the assistance of an AI coding tool.
//
// Pay for what you use, measured: the release build of each entry, with
// every chunk it imports at once (not the ones it loads later), minified
// and gzipped. Each must stay within its budget (size-budget.json), and the
// main entry must load no gui and no ifcopenshell at once.
//
//   npm run size              check
//   npm run size -- --write   write the budgets: the sizes now, plus 10 %

import * as esbuild from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { ENTRIES, codeOptions, root } from './build.mjs';

const budgetFile = resolve( root, 'scripts/size-budget.json' );
const result = await esbuild.build( codeOptions( { write: false } ) );
const bytes = new Map( result.outputFiles.map( ( file ) => [ relative( root, file.path ).replaceAll( '\\', '/' ), file.contents ] ) );
const outputs = result.metafile.outputs;

// The files an output loads at once: itself and its static imports, and
// the URLs (dependencies) among them.
function closure( path, files = new Set(), urls = new Set() ) {

	if ( files.has( path ) ) return { files, urls };
	files.add( path );
	for ( const item of outputs[ path ]?.imports ?? [] ) {

		if ( item.kind !== 'import-statement' ) continue;
		if ( item.external ) urls.add( item.path );
		else closure( item.path, files, urls );

	}

	return { files, urls };

}

const sizes = {};
const eager = {};
for ( const [ path, output ] of Object.entries( outputs ) ) {

	const name = path.replace( /^dist\//, '' ).replace( /\.js$/, '' );
	if ( ! output.entryPoint || ! ( name in ENTRIES ) ) continue;
	const { files, urls } = closure( path );
	sizes[ name ] = [ ...files ].reduce( ( total, file ) => total + gzipSync( bytes.get( file ) ).byteLength, 0 );
	eager[ name ] = [ ...urls ];

}

if ( process.argv.includes( '--write' ) ) {

	const budgets = Object.fromEntries( Object.entries( sizes ).sort().map( ( [ name, size ] ) => [ name, Math.ceil( size * 1.1 / 100 ) * 100 ] ) );
	await writeFile( budgetFile, `${ JSON.stringify( budgets, null, '\t' ) }\n` );
	console.log( `wrote ${ relative( root, budgetFile ) }` );

}

const budgets = JSON.parse( await readFile( budgetFile, 'utf8' ) );
const failures = [];
for ( const [ name, size ] of Object.entries( sizes ).sort() ) {

	const budget = budgets[ name ];
	const over = budget == null || size > budget;
	console.log( `${ over ? '✗' : '✓' } ${ name.padEnd( 12 ) } ${ ( size / 1024 ).toFixed( 1 ).padStart( 6 ) } kB gzip  (budget ${ budget == null ? 'none' : `${ ( budget / 1024 ).toFixed( 1 ) } kB` })` );
	if ( over ) failures.push( budget == null ? `${ name } has no budget` : `${ name } is ${ size } bytes, over its budget of ${ budget }` );

}

const heavy = eager.index.filter( ( url ) => /@aeco-dev\/(gui|layout)|ifcopenshell/.test( url ) );
if ( heavy.length ) failures.push( `the main entry loads at once: ${ heavy.join( ', ' ) }` );
if ( failures.length ) {

	console.error( failures.join( '\n' ) );
	process.exit( 1 );

}
