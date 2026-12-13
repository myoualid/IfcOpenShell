// This file was generated with the assistance of an AI coding tool.
//
// Builds Bonsai Web into dist/:
//
//   index.js        the package: everything it exports
//   gui.js          @aeco-dev/gui, built in: `@aeco-dev/bonsaiweb/gui`
//   gui.css         the styles of the gui, and fonts.css its fonts: for a page with no shell
//   chunk-*.js      what index.js loads on first use: the IFC layer, the shell, the GUI, each panel
//   assets/         the files that are not modules of the page (createEngine's `assets`):
//     viewer/         the scripts and wasm of @aeco-dev/viewer
//     ifc-worker.js   the convert worker, with ifcopenshell in it: a worker sees no import map
//     wasm/           the wasm that the worker loads: the core, the schemas, the mappings, the kernels
//
// index.js and the chunks import ifcopenshell by its bare name. The bundler
// of the app, Node, or an import map in the page gives one copy to the app,
// to Bonsai Web and to each plugin. @aeco-dev/gui and @aeco-dev/viewer are
// built in: an app does not install them. The styles (src/shell/css, and
// gui.css and fonts.css of the gui) go into the shell's chunk as text, which
// createShell() puts in a <style>.
//
// It also writes the declarations into types/ (tsconfig.build.json), and
// copies those of the gui into types/gui/. Last, it builds the apps and
// compiles the samples of the docs (see appOptions).
//
//   node scripts/build.mjs               minified
//   node scripts/build.mjs --sourcemap   with .map files
//   node scripts/build.mjs --watch       rebuild on change, with .map files, not minified
//
// scripts/size.mjs builds the same modules in memory and checks the size of
// the entry.

import * as esbuild from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const outdir = resolve( root, 'dist' );

// The folders of apps/: each one is an app. apps/ also has files (README.md).
const appNames = async () => ( await readdir( resolve( root, 'apps' ), { withFileTypes: true } ) ).filter( ( item ) => item.isDirectory() ).map( ( item ) => item.name );
const assets = resolve( outdir, 'assets' );
const require = createRequire( resolve( root, 'package.json' ) );

// The wasm that the worker loads: ./wasm/ beside ifc-worker.js, as the asset
// manifest of @aeco-dev/ifcopenshell/wasm says. The worker bundles that
// package. Its plugin manifest names the files: the
// core, each schema and its mapping, the kernels of KERNEL_PLUGINS
// (src/ifc/runtime.ts), and the clash tree with its kernel.
async function copyWasm() {

	const source = await readFile( resolve( root, 'src/ifc/runtime.ts' ), 'utf8' );
	const list = source.match( /^export const KERNEL_PLUGINS\b[^[]*\[([^\]]*)\]/m );
	if ( ! list ) throw new Error( 'build: no KERNEL_PLUGINS in src/ifc/runtime.ts' );
	const kernels = [ ...list[ 1 ].matchAll( /'([^']+)'/g ) ].map( ( match ) => match[ 1 ] );
	const wasm = dirname( require.resolve( '@aeco-dev/ifcopenshell/wasm/wasm/ifcopenshell_wasm.wasm' ) );
	const plugins = JSON.parse( await readFile( resolve( wasm, 'ifcopenshell_plugins.json' ), 'utf8' ) );
	const missing = kernels.filter( ( kernel ) => ! plugins.kernel[ kernel ] );
	if ( missing.length ) throw new Error( `build: the wasm has no kernel ${ missing.join( ', ' ) } (it has ${ Object.keys( plugins.kernel ).join( ', ' ) })` );
	// the clash tree of src/ifc/clash.ts, and the kernel it needs
	const tree = plugins.tree?.[ 'opencascade.trianglebvh' ];
	if ( ! tree ) throw new Error( 'build: the wasm has no tree opencascade.trianglebvh (clash detection)' );
	const files = [ ...new Set( [
		'ifcopenshell_wasm.wasm',
		...Object.values( plugins.schema ).map( ( entry ) => entry.wasm ),
		...Object.values( plugins.mapping ).map( ( entry ) => entry.wasm ),
		...kernels.map( ( kernel ) => plugins.kernel[ kernel ].wasm ),
		plugins.kernel.opencascade.wasm,
		tree.wasm,
	] ) ];
	for ( const file of files ) await cp( resolve( wasm, file ), resolve( assets, 'wasm', file ) );

}

async function copyAssets() {

	await cp( resolve( root, 'node_modules/@aeco-dev/viewer/dist' ), resolve( assets, 'viewer' ), { recursive: true } );
	for ( const name of [ 'gui.css', 'fonts.css' ] ) await cp( resolve( root, 'node_modules/@aeco-dev/gui/dist', name ), resolve( root, 'dist', name ) );
	await copyWasm();

}

// `import css from './file.css?inline'` or `'pkg/file.css?inline'`: the
// file's text, its @imports bundled in. `import text from './file.svg?raw'`:
// the file's text as it is, as Vite gives it (the stylesheet and the
// symbols of Bonsai, with their licence notice).
const inlineCss = ( minify ) => ( {
	name: 'inline-css',
	setup( build ) {

		build.onResolve( { filter: /\?raw$/ }, ( args ) => ( { path: resolve( args.resolveDir, args.path.replace( /\?raw$/, '' ) ), namespace: 'raw-text' } ) );
		build.onLoad( { filter: /.*/, namespace: 'raw-text' }, async ( args ) => ( { contents: `export default ${ JSON.stringify( await readFile( args.path, 'utf8' ) ) };`, loader: 'js', watchFiles: [ args.path ] } ) );

		build.onResolve( { filter: /\?inline$/ }, ( args ) => {

			const file = args.path.replace( /\?inline$/, '' );
			const path = /^\.\.?\//.test( file ) ? resolve( args.resolveDir, file ) : createRequire( resolve( args.resolveDir, 'index.js' ) ).resolve( file );
			return { path, namespace: 'inline-css' };

		} );
		build.onLoad( { filter: /.*/, namespace: 'inline-css' }, async ( args ) => {

			const result = await esbuild.build( { entryPoints: [ args.path ], bundle: true, write: false, metafile: true, minify, logLevel: 'silent' } );
			return { contents: `export default ${ JSON.stringify( result.outputFiles[ 0 ].text ) };`, loader: 'js', watchFiles: Object.keys( result.metafile?.inputs ?? {} ) };

		} );

	},
} );

// The options of the modules: `minify` makes a release build, `write`
// false keeps the files in memory (scripts/size.mjs), `out` writes them to
// another folder (tests/package/node.test.ts).
export function codeOptions( { minify = true, sourcemap = false, write = true, out = outdir } = {} ) {

	return {
		absWorkingDir: root,
		entryPoints: { index: 'src/index.ts', gui: 'src/shell/gui.ts' },
		bundle: true,
		splitting: true,
		format: 'esm',
		outdir: out,
		entryNames: '[name]',
		chunkNames: 'chunk-[hash]',
		target: 'es2022',
		minify,
		sourcemap,
		write,
		metafile: ! write,
		logLevel: write ? 'info' : 'warning',
		external: [ '@aeco-dev/ifcopenshell', '@aeco-dev/ifcopenshell/*' ],
		plugins: [ inlineCss( minify ) ],
	};

}

// The apps: each folder of apps/ has its code in src/ and the build in
// dist/. src/main.ts (the page) and src/index.ts (the package, when there
// is one) become dist/main.js and dist/index.js, each with all the code of
// the app in it. Bare imports (@aeco-dev/bonsaiweb, ifcopenshell) stay as
// they are: the import map of the page, or the app that installs the
// package, gives them.
async function appOptions( { sourcemap = false } = {} ) {

	const entryPoints = {};
	for ( const name of await appNames() ) {

		for ( const entry of [ 'main', 'index' ] ) {

			if ( existsSync( resolve( root, 'apps', name, 'src', `${ entry }.ts` ) ) ) entryPoints[ `${ name }/dist/${ entry }` ] = `apps/${ name }/src/${ entry }.ts`;

		}

	}

	return {
		absWorkingDir: root,
		entryPoints,
		outdir: 'apps',
		bundle: true,
		packages: 'external',
		// tsconfig.json maps the package name to src/: keep it a bare import
		external: [ '@aeco-dev/bonsaiweb', '@aeco-dev/bonsaiweb/*' ],
		format: 'esm',
		target: 'es2022',
		sourcemap,
		logLevel: 'info',
	};

}

// The samples of the docs: each .ts file becomes the .js file beside it,
// with its imports as they are. The .js files are not in the repository.
function exampleOptions( { sourcemap = false } = {} ) {

	return {
		absWorkingDir: root,
		entryPoints: [ 'docs/examples/**/*.ts' ],
		outdir: '.',
		outbase: '.',
		format: 'esm',
		target: 'es2022',
		sourcemap,
		logLevel: 'info',
	};

}

// The declarations of each app that is a package (apps/*/package.json).
async function appDeclarations() {

	const tsc = require.resolve( 'typescript/bin/tsc' );
	for ( const name of await appNames() ) {

		if ( existsSync( resolve( root, 'apps', name, 'tsconfig.json' ) ) ) execFileSync( process.execPath, [ tsc, '-p', `apps/${ name }/tsconfig.json` ], { cwd: root, stdio: 'inherit' } );

	}

}

// The worker: one file with all its code, ifcopenshell and its wasm glue in it.
function workerOptions( { minify = true, sourcemap = false } = {} ) {

	return {
		absWorkingDir: root,
		entryPoints: { 'assets/ifc-worker': 'src/ifc/worker.ts' },
		bundle: true,
		format: 'esm',
		outdir,
		target: 'es2022',
		minify,
		sourcemap,
		logLevel: 'info',
		// the Emscripten glue runs EM_ASM code with eval: esbuild keeps its names
		logOverride: { 'direct-eval': 'silent' },
	};

}

// The declarations of the gui go into <dir>/gui/, and <dir>/shell/gui.d.ts
// points there: an app does not install @aeco-dev/gui.
export async function guiDeclarations( dir ) {

	await cp( resolve( root, 'node_modules/@aeco-dev/gui/dist/types' ), resolve( dir, 'gui' ), { recursive: true } );
	await writeFile( resolve( dir, 'shell/gui.d.ts' ), 'export * from \'../gui/index.js\';\n' );

}

async function declarations() {

	const tsc = require.resolve( 'typescript/bin/tsc' );
	execFileSync( process.execPath, [ tsc, '-p', 'tsconfig.build.json' ], { cwd: root, stdio: 'inherit' } );
	await guiDeclarations( resolve( root, 'types' ) );

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {

	const watch = process.argv.includes( '--watch' );
	const options = { minify: ! watch, sourcemap: watch || process.argv.includes( '--sourcemap' ) };
	await rm( outdir, { recursive: true, force: true } );
	for ( const name of await appNames() ) await rm( resolve( root, 'apps', name, 'dist' ), { recursive: true, force: true } );
	await copyAssets();
	if ( watch ) {

		await ( await esbuild.context( codeOptions( options ) ) ).watch();
		await ( await esbuild.context( workerOptions( options ) ) ).watch();
		await ( await esbuild.context( await appOptions( options ) ) ).watch();
		await ( await esbuild.context( exampleOptions( options ) ) ).watch();

	} else {

		await rm( resolve( root, 'types' ), { recursive: true, force: true } );
		await esbuild.build( codeOptions( options ) );
		await esbuild.build( workerOptions( options ) );
		await declarations();
		await esbuild.build( await appOptions( options ) );
		await appDeclarations();
		await esbuild.build( exampleOptions( options ) );

	}

}
