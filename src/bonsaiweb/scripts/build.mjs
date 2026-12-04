// This file was generated with the assistance of an AI coding tool.
//
// Builds Bonsai Web into dist/: the one entry, the chunks it loads by
// dynamic import, and the worker. Every file is flat in dist/, so a URL
// relative to import.meta.url means the same from any of them:
//
//   index.js           the package: everything it exports
//   chunk-*.js         what index.js loads on first use: the IFC layer, the shell, each panel
//   ifc-worker.js      the convert worker the engine starts by URL
//   viewer/            the scripts and wasm of @aeco-dev/viewer
//
// The shell's styles (src/shell/css) go into the shell's chunk as text,
// which createShell() puts in a <style>.
//
// Only our code is bundled. Each dependency (ifcopenshell, @aeco-dev/gui,
// @aeco-dev/layout) is imported by URL, so a page needs no import map
// (../ts/build/browser-imports.mjs).
//
// It also writes the declarations into types/ (tsconfig.build.json).
//
//   node scripts/build.mjs               minified; dependencies on jsDelivr, at the installed versions
//   node scripts/build.mjs --local       dependencies from node_modules and linked checkouts
//   node scripts/build.mjs --sourcemap   with .map files
//   node scripts/build.mjs --watch       rebuild on change (--local, with .map files, not minified)
//
// scripts/size.mjs builds the same modules in memory and checks their size.

import * as esbuild from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { browserImports } from '../../ts/build/browser-imports.mjs';

export const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const outdir = resolve( root, 'dist' );

// The domains, all in the main entry.
export const DOMAINS = [ 'model', 'object', 'view' ];

export const ENTRIES = {
	index: 'src/index.ts',
	'ifc-worker': 'src/ifc/worker.ts',
};

const { dependencies } = JSON.parse( await readFile( resolve( root, 'package.json' ), 'utf8' ) );

async function copyAssets() {

	await cp( resolve( root, 'node_modules/@aeco-dev/viewer/dist' ), resolve( outdir, 'viewer' ), { recursive: true } );

}

// `import css from './file.css?inline'`: the file's text, its @imports
// bundled in.
const inlineCss = ( minify ) => ( {
	name: 'inline-css',
	setup( build ) {

		build.onResolve( { filter: /\?inline$/ }, ( args ) => ( { path: resolve( args.resolveDir, args.path.replace( /\?inline$/, '' ) ), namespace: 'inline-css' } ) );
		build.onLoad( { filter: /.*/, namespace: 'inline-css' }, async ( args ) => {

			const result = await esbuild.build( { entryPoints: [ args.path ], bundle: true, write: false, metafile: true, minify, logLevel: 'silent' } );
			return { contents: `export default ${ JSON.stringify( result.outputFiles[ 0 ].text ) };`, loader: 'js', watchFiles: Object.keys( result.metafile?.inputs ?? {} ) };

		} );

	},
} );

const assets = {
	name: 'assets',
	setup( build ) {

		build.onEnd( async ( result ) => {

			if ( ! result.errors.length ) await copyAssets();

		} );

	},
};

// The options of the modules: `local` links the dependencies from
// node_modules, `minify` makes a release build, `write` false keeps the
// files in memory (scripts/size.mjs).
export function codeOptions( { local = false, minify = true, sourcemap = false, write = true } = {} ) {

	return {
		absWorkingDir: root,
		entryPoints: ENTRIES,
		bundle: true,
		splitting: true,
		format: 'esm',
		outdir,
		entryNames: '[name]',
		chunkNames: 'chunk-[hash]',
		target: 'es2022',
		minify,
		sourcemap,
		write,
		metafile: ! write,
		logLevel: write ? 'info' : 'warning',
		plugins: [ inlineCss( minify ), browserImports( { mode: local ? 'local' : 'cdn', packages: Object.keys( dependencies ), outputDir: () => outdir } ), ...( write ? [ assets ] : [] ) ],
	};

}

function declarations() {

	const tsc = createRequire( import.meta.url ).resolve( 'typescript/bin/tsc' );
	execFileSync( process.execPath, [ tsc, '-p', 'tsconfig.build.json' ], { cwd: root, stdio: 'inherit' } );

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {

	const watch = process.argv.includes( '--watch' );
	const local = watch || process.argv.includes( '--local' );
	const sourcemap = watch || process.argv.includes( '--sourcemap' );
	const code = codeOptions( { local, sourcemap, minify: ! watch } );
	console.log( `dependencies: ${ local ? 'local' : 'jsDelivr' }` );
	if ( watch ) {

		await ( await esbuild.context( code ) ).watch();

	} else {

		await rm( outdir, { recursive: true, force: true } );
		await rm( resolve( root, 'types' ), { recursive: true, force: true } );
		await esbuild.build( code );
		declarations();

	}

}
