// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Writes dist/browser/: a copy of dist/ that a browser loads with no import
// map. Each file stays a file, its relative imports stay as they are, and
// its imports of @ifcopenshell/wasm become URLs (see ../../build/browser-imports.mjs).
// The data files the util modules open next to themselves are copied too.
// package.json exposes it through the "cdn" export condition.
//
//   node scripts/build-browser.mjs           URLs on jsDelivr
//   node scripts/build-browser.mjs --local   relative URLs to the local @ifcopenshell/wasm

import * as esbuild from 'esbuild';
import { cpSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserImports } from '../../build/browser-imports.mjs';

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const dist = join( root, 'dist' );
const outdir = join( dist, 'browser' );
const mode = process.argv.includes( '--local' ) ? 'local' : 'cdn';

const isCode = ( name ) => name.endsWith( '.js' ) || name.endsWith( '.map' ) || name.endsWith( '.d.ts' );
const files = readdirSync( dist, { recursive: true, withFileTypes: true } )
	.filter( ( entry ) => entry.isFile() )
	.map( ( entry ) => join( entry.parentPath, entry.name ) )
	.filter( ( path ) => ! path.startsWith( outdir ) );

rmSync( outdir, { recursive: true, force: true } );

// Relative imports stay external, so every output file is its input file.
const keepRelative = {
	name: 'keep-relative',
	setup( build ) {

		build.onResolve( { filter: /^\.\.?\// }, ( args ) => args.kind === 'entry-point' ? undefined : { path: args.path, external: true } );
		// The Lark.js grammars use require("util"), if it exists, only to print values: give them null.
		build.onResolve( { filter: /^util$/ }, () => ( { path: 'util', namespace: 'no-util' } ) );
		build.onLoad( { filter: /.*/, namespace: 'no-util' }, () => ( { contents: 'module.exports = null;' } ) );

	},
};

await esbuild.build( {
	absWorkingDir: root,
	entryPoints: files.filter( ( path ) => path.endsWith( '.js' ) ),
	outbase: dist,
	outdir,
	bundle: true,
	format: 'esm',
	platform: 'browser',
	target: 'es2022',
	logLevel: 'warning',
	plugins: [
		keepRelative,
		browserImports( { mode, outputDir: ( importer ) => join( outdir, dirname( relative( dist, importer ) ) ) } ),
	],
} );

for ( const path of files.filter( ( path ) => ! isCode( path ) ) ) {

	cpSync( path, join( outdir, relative( dist, path ) ) );

}

console.log( `dist/browser (${ mode })` );
