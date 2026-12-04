// Builds the two flavours of Bonsai Web into dist/:
//
//   bonsai.js          headless: the session, its operations and the viewer
//   bonsai-full.js     the same plus the gui Shell
//   testing.js         testOperation and fakeTools; it imports bonsai.js
//   bonsai.css         the styles of the shell, the viewer overlays and the
//                      built-in panels (src/bonsai.css); a page links it
//   convert-worker.js  the convert worker both flavours spawn by URL
//   window_wall.ifc    the sample model model.loadSample opens
//
// Plugins are not part of these bundles. The add-ons build their own
// (../bonsaiweb-addons/build.mjs).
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
import { browserImports } from '../../../ts/build/browser-imports.mjs';
import { writeParams } from './params.mjs';

// The package folder: the legacy sources are in legacy/src.
const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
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

}

const copyAssetsPlugin = {
	name: 'copy-assets',
	setup( build ) {

		build.onEnd( async ( result ) => {

			if ( ! result.errors.length ) await copyAssets();

		} );

	},
};

// The arguments of the operations (src/modules/params.js) come from their
// JSDoc typedefs. Each build writes them first, a rebuild of --watch too, so
// no one runs `npm run params` by hand.
const paramsPlugin = {
	name: 'params',
	setup( build ) {

		build.onStart( () => {

			const written = writeParams();
			if ( written.length ) console.log( `params: ${ written.join( ', ' ) }` );

		} );

	},
};

// testing.js uses the classes of bonsai.js, not copies of them.
const testingSharesBundle = {
	name: 'testing-shares-bundle',
	setup( build ) {

		build.onResolve( { filter: /^\.\/index\.js$/ }, ( args ) => (
			args.importer === resolve( root, 'legacy/src/testing.js' ) ? { path: './bonsai.js', external: true } : undefined
		) );

	},
};

// No code splitting: each entry is one file.
const options = {
	absWorkingDir: root,
	entryPoints: {
		'bonsai': 'legacy/src/index.js',
		'bonsai-full': 'legacy/src/full.js',
		'convert-worker': 'legacy/src/convert-worker.js',
		'testing': 'legacy/src/testing.js',
	},
	bundle: true,
	format: 'esm',
	outdir,
	entryNames: '[name]',
	target: 'es2022',
	sourcemap,
	logLevel: 'info',
	plugins: [
		paramsPlugin,
		browserImports( { mode: local ? 'local' : 'cdn', packages: Object.keys( dependencies ) } ),
		copyAssetsPlugin,
		testingSharesBundle,
	],
};


// The stylesheet: each module's ui.css, bundled from src/bonsai.css.
const styles = {
	absWorkingDir: root,
	entryPoints: { 'bonsai': 'legacy/src/bonsai.css' },
	bundle: true,
	outdir,
	entryNames: '[name]',
	logLevel: 'info',
};

console.log( `dependencies: ${ local ? 'local' : 'jsDelivr' }` );

if ( watch ) {

	await ( await esbuild.context( options ) ).watch();
	await ( await esbuild.context( styles ) ).watch();

} else {

	await rm( resolve( root, outdir ), { recursive: true, force: true } );
	await esbuild.build( options );
	await esbuild.build( styles );

}
