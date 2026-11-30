// This file was generated with the assistance of an AI coding tool.
//
// Builds the add-on plugins in addons/ into addons/dist/, outside the package:
//
//   <addon>/index.js           the plugin (definePlugin), for loadPlugins( [ '<addon>/' ] )
//   shared/                    chunks the add-ons share, each one's ui among them
//   library/ifc-library.js     the IFC Library Editor core alone
//   library/studio.js          the Bonsai Web / Family Editor switch (editor loads lazily)
//
// An add-on imports what it needs from the core by relative path
// (../../src/core/commands.js), so its source runs in node tests as it is.
// Those are classes and pure helpers: bundling a copy is harmless, because
// everything stateful hangs from the session the plugin is given. Package
// dependencies become URLs, the same ones the core bundle uses, so the
// browser loads each package once.
//
//   node scripts/build-addons.mjs           dependencies on jsDelivr
//   node scripts/build-addons.mjs --local   dependencies from node_modules and linked checkouts
//   node scripts/build-addons.mjs --watch   rebuild on change (--local, with .map files)

import * as esbuild from 'esbuild';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserImports } from '../../ts/build/browser-imports.mjs';

const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const watch = process.argv.includes( '--watch' );
const local = watch || process.argv.includes( '--local' );
const sourcemap = watch || process.argv.includes( '--sourcemap' );
const outdir = resolve( root, 'addons/dist' );

const ADDONS = [ 'planning', 'costing', 'review', 'library', 'dropbox', 'profiler' ];

const COPY = [
	'shared/schedules.css',
	'shared/review.css',
	'review/files/review_4d5d.ifc',
];

async function copyAssets() {

	for ( const file of COPY ) {

		await mkdir( dirname( resolve( outdir, file ) ), { recursive: true } );
		await copyFile( resolve( root, 'addons', file ), resolve( outdir, file ) );

	}

}

const copyAssetsPlugin = {
	name: 'copy-assets',
	setup( build ) {

		build.onEnd( async ( result ) => {

			if ( ! result.errors.length ) await copyAssets();

		} );

	},
};

const { dependencies } = JSON.parse( await readFile( resolve( root, 'package.json' ), 'utf8' ) );

const entryPoints = {};
for ( const name of ADDONS ) {

	entryPoints[ `${ name }/index` ] = `addons/${ name }/index.js`;

}

entryPoints[ 'library/ifc-library' ] = 'addons/library/core/index.js';
// The Family Editor and the Bonsai / editor switch. The editor is its own
// chunk: the studio imports it only when that mode is first opened.
entryPoints[ 'library/studio' ] = 'addons/library/editor/studio.js';

// Every output file is one folder down (planning/, shared/, ...), so one
// relative URL to a local package works from all of them.
const options = {
	absWorkingDir: root,
	entryPoints,
	bundle: true,
	splitting: true,
	format: 'esm',
	outdir,
	chunkNames: 'shared/[name]-[hash]',
	target: 'es2022',
	sourcemap,
	logLevel: 'info',
	plugins: [
		browserImports( { mode: local ? 'local' : 'cdn', packages: Object.keys( dependencies ), outputDir: () => resolve( outdir, 'shared' ) } ),
		copyAssetsPlugin,
	],
};

console.log( `dependencies: ${ local ? 'local' : 'jsDelivr' }` );

if ( watch ) {

	await ( await esbuild.context( options ) ).watch();

} else {

	await rm( outdir, { recursive: true, force: true } );
	await esbuild.build( options );

}
