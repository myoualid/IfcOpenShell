// This file was generated with the assistance of an AI coding tool.
//
// Builds Bonsai Web into dist/, one module per entry and the code they
// share in chunks, every file flat in dist/ so a URL relative to
// import.meta.url means the same from any of them:
//
//   index.js           the project, the engine, the model and view domains
//   <domain>.js        object, model, view, viewpoint, scene, measure, pointer, preferences
//   undo.js, storage.js, catalog.js, testing.js, shell.js
//   ifc.js             the IFC helpers: elements, property sets, the spatial tree
//   ifc-worker.js      the convert worker the engine starts by URL
//   chunk-*.js         the code entries share
//   bonsai.css         the styles of the shell (src/shell/css/bonsai.css)
//   viewer/            the scripts and wasm of @aeco-dev/viewer
//   window_wall.ifc    the sample model model.loadSample opens
//
// Only our code is bundled. Each dependency (ifcopenshell, @aeco-dev/gui,
// @aeco-dev/layout) is imported by URL, so a page needs no import map
// (../ts/build/browser-imports.mjs).
//
// It also writes the declarations into types/ (tsconfig.build.json), one
// .d.ts beside each module, which package.json exports per entry.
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

export const DOMAINS = [ 'object', 'model', 'view', 'viewpoint', 'scene', 'measure', 'pointer', 'preferences' ];

export const ENTRIES = {
	index: 'src/index.ts',
	...Object.fromEntries( [ ...DOMAINS, 'undo', 'storage', 'catalog', 'testing', 'shell', 'ifc' ].map( ( name ) => [ name, `src/${ name }/index.ts` ] ) ),
	'ifc-worker': 'src/ifc/worker.ts',
};

const { dependencies } = JSON.parse( await readFile( resolve( root, 'package.json' ), 'utf8' ) );

async function copyAssets() {

	await cp( resolve( root, 'node_modules/@aeco-dev/viewer/dist' ), resolve( outdir, 'viewer' ), { recursive: true } );
	await cp( resolve( root, 'app/files/ifc/window_wall.ifc' ), resolve( outdir, 'window_wall.ifc' ) );

}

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
		plugins: [ browserImports( { mode: local ? 'local' : 'cdn', packages: Object.keys( dependencies ), outputDir: () => outdir } ), ...( write ? [ assets ] : [] ) ],
	};

}

const styles = ( minify ) => ( {
	absWorkingDir: root,
	entryPoints: { bonsai: 'src/shell/css/bonsai.css' },
	bundle: true,
	outdir,
	entryNames: '[name]',
	minify,
	logLevel: 'info',
} );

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
		await ( await esbuild.context( styles( false ) ) ).watch();

	} else {

		await rm( outdir, { recursive: true, force: true } );
		await rm( resolve( root, 'types' ), { recursive: true, force: true } );
		await esbuild.build( code );
		await esbuild.build( styles( true ) );
		declarations();

	}

}
