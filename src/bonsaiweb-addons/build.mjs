// This file was generated with the assistance of an AI coding tool.
//
// Builds the add-ons, <name>/index.js, into dist/:
//
//   <addon>/index.js           the plugin (definePlugin), for loadPlugins( [ '<addon>/' ] )
//   shared/                    chunks the add-ons share, each one's ui among them
//   library/ifc-library.js     the IFC Library Editor core alone
//
// An add-on imports Bonsai Web as any user of the package does:
// `@aeco-dev/bonsaiweb` (and `/full` for panels). The build points both at the
// full bundle the app page loads (dist/bonsai-full.js), so the add-on and the
// page share one Bonsai Web; `--headless` points `@aeco-dev/bonsaiweb` at
// dist/bonsai.js instead, for a page without the shell. In the tests, the
// same names are the source (tests/url-imports.mjs). Package dependencies
// (ifcopenshell, @aeco-dev/gui) become URLs, the same ones the core bundle
// uses, so the browser loads each package once.
//
//   node build.mjs             dependencies on jsDelivr
//   node build.mjs --local     dependencies from node_modules and linked checkouts
//   node build.mjs --watch     rebuild on change (--local, with .map files)
//   node build.mjs --headless  for a page that loads dist/bonsai.js

import * as esbuild from 'esbuild';
import { copyFile, mkdir, readFile, readdir, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserImports } from '../ts/build/browser-imports.mjs';
import { writeParams } from '../bonsaiweb/scripts/params.mjs';

const root = dirname( fileURLToPath( import.meta.url ) );
// Bonsai Web, which the add-ons are built against: its dependencies and its bundle.
const core = resolve( root, '../bonsaiweb' );
const watch = process.argv.includes( '--watch' );
const local = watch || process.argv.includes( '--local' );
const sourcemap = watch || process.argv.includes( '--sourcemap' );
const headless = process.argv.includes( '--headless' );
const source = root;
const outdir = resolve( source, 'dist' );

// Every folder here with an index.js, but the shared code and the tests.
const ADDONS = [];
for ( const name of await readdir( source ) ) {

	if ( [ 'dist', 'shared', 'tests', 'node_modules' ].includes( name ) ) continue;
	if ( await stat( resolve( source, name, 'index.js' ) ).catch( () => null ) ) ADDONS.push( name );

}

// Source path, or [ source, output ] when the file moves.
const COPY = [
	'shared/schedules.css',
	'shared/review.css',
	'review/files/review_4d5d.ifc',
];

async function copyAssets() {

	for ( const entry of COPY ) {

		const [ from, to ] = Array.isArray( entry ) ? entry : [ entry, entry ];
		await mkdir( dirname( resolve( outdir, to ) ), { recursive: true } );
		await copyFile( resolve( source, from ), resolve( outdir, to ) );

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

const { dependencies } = JSON.parse( await readFile( resolve( core, 'package.json' ), 'utf8' ) );

const entryPoints = {};
for ( const name of ADDONS ) entryPoints[ `${ name }/index` ] = `${ name }/index.js`;
entryPoints[ 'library/ifc-library' ] = 'library/core/index.js';

// Every output file is one folder down (sequence/, shared/, ...), so one
// relative URL works from all of them: to Bonsai Web's bundle, and to a
// local package.
const BUNDLE = {
	'@aeco-dev/bonsaiweb': `../../../bonsaiweb/dist/${ headless ? 'bonsai.js' : 'bonsai-full.js' }`,
	'@aeco-dev/bonsaiweb/full': '../../../bonsaiweb/dist/bonsai-full.js',
};
const bonsaiweb = {
	name: 'bonsaiweb',
	setup( build ) {

		build.onResolve( { filter: /^@aeco-dev\/bonsaiweb(\/full)?$/ }, ( args ) => ( { path: BUNDLE[ args.path ], external: true } ) );

	},
};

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
		// Each build writes the params.js of the add-ons from their JSDoc
		// typedefs first, a rebuild of --watch too.
		{ name: 'params', setup: ( build ) => build.onStart( () => void writeParams( '../bonsaiweb-addons' ) ) },
		bonsaiweb,
		browserImports( { mode: local ? 'local' : 'cdn', packages: Object.keys( dependencies ), outputDir: () => resolve( outdir, 'shared' ) } ),
		copyAssetsPlugin,
	],
};

console.log( `add-ons: ${ ADDONS.join( ', ' ) }; dependencies: ${ local ? 'local' : 'jsDelivr' }; Bonsai Web: ${ BUNDLE[ '@aeco-dev/bonsaiweb' ] }` );

if ( watch ) {

	await ( await esbuild.context( options ) ).watch();

} else {

	await rm( outdir, { recursive: true, force: true } );
	await esbuild.build( options );

}
