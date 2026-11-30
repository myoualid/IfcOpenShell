// Builds the two flavours of Bonsai Web into dist/:
//
//   bonsai.js          headless: the session, its commands and the viewer
//   bonsai-full.js     the same plus the gui Shell
//   convert-worker.js  the convert worker both flavours spawn by URL
//   wasm/              the .ifcview converter's wasm
//   window_wall.ifc    the sample model project.loadSample opens
//
// The plugins (addons/: Planning, Costing, Review, Library, Dropbox, the
// profiler) are not part of these bundles: scripts/build-addons.mjs
// builds them into addons/dist/.
//
// Only our code is bundled. Each package dependency (ifcopenshell,
// @aeco-dev/gui, @aeco-dev/layout) is imported by URL and fetched when it is
// needed, so a page loads a bundle with no import map and no install. See
// ../ts/build/browser-imports.mjs.
//
//   node scripts/build.mjs               dependencies on jsDelivr, at the installed versions
//   node scripts/build.mjs --local       dependencies from node_modules and linked checkouts
//   node scripts/build.mjs --sourcemap   with .map files
//   node scripts/build.mjs --watch       rebuild on change (--local, with .map files)
//
// A --local build points at files outside dist/: serve src/ so the page sees them.

import * as esbuild from 'esbuild';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserImports } from '../../ts/build/browser-imports.mjs';

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const watch = process.argv.includes( '--watch' );
const local = watch || process.argv.includes( '--local' );
const sourcemap = watch || process.argv.includes( '--sourcemap' );
const outdir = 'dist';

// The dependencies become URLs. The dev dependencies (signals) are bundled.
const { dependencies } = JSON.parse( await readFile( resolve( root, 'package.json' ), 'utf8' ) );

async function copyAssets() {

	await copyFile(
		resolve( root, 'app/files/ifc/window_wall.ifc' ),
		resolve( root, outdir, 'window_wall.ifc' ),
	);
	// The .ifcview converter's wasm, at the URL src/pipeline/ifcview/index.js
	// resolves from the bundles in this directory.
	await mkdir( resolve( root, outdir, 'wasm' ), { recursive: true } );
	await copyFile(
		resolve( root, 'src/pipeline/ifcview/wasm/ifcview_wasm_bg.wasm' ),
		resolve( root, outdir, 'wasm/ifcview_wasm_bg.wasm' ),
	);

}

const copyAssetsPlugin = {
	name: 'copy-assets',
	setup( build ) {

		build.onEnd( async ( result ) => {

			if ( ! result.errors.length ) await copyAssets();

		} );

	},
};

// No code splitting: each entry is one file, and a dynamic import() of our
// own code (the main-thread converter) is inlined into it.
const options = {
	absWorkingDir: root,
	entryPoints: {
		'bonsai': 'src/index.js',
		'bonsai-full': 'src/full.js',
		'convert-worker': 'src/pipeline/worker.js',
	},
	bundle: true,
	format: 'esm',
	outdir,
	entryNames: '[name]',
	target: 'es2022',
	sourcemap,
	logLevel: 'info',
	plugins: [
		browserImports( { mode: local ? 'local' : 'cdn', packages: Object.keys( dependencies ) } ),
		copyAssetsPlugin,
	],
};


console.log( `dependencies: ${ local ? 'local' : 'jsDelivr' }` );

if ( watch ) {

	await ( await esbuild.context( options ) ).watch();

} else {

	await rm( resolve( root, outdir ), { recursive: true, force: true } );
	await esbuild.build( options );

}
