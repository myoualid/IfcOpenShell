// This file was generated with the assistance of an AI coding tool.
//
// Builds Bonsai Web into dist/:
//
//   index.js        the package: everything it exports
//   gui.js          @aeco-dev/gui, built in: `@aeco-dev/bonsaiweb/gui`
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
// copies those of the gui into types/gui/. Last, it compiles the apps:
// each .ts file of apps/ becomes the .js file beside it.
//
//   node scripts/build.mjs               minified
//   node scripts/build.mjs --sourcemap   with .map files
//   node scripts/build.mjs --watch       rebuild on change, with .map files, not minified
//
// scripts/size.mjs builds the same modules in memory and checks the size of
// the entry.

import * as esbuild from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const outdir = resolve( root, 'dist' );
const assets = resolve( outdir, 'assets' );
const require = createRequire( resolve( root, 'package.json' ) );

// The wasm that the worker loads: ./wasm/ beside ifc-worker.js, as the asset
// manifest of @ifcopenshell/wasm says. The copy is the one that ifcopenshell
// uses, which the worker bundles. Its plugin manifest names the files: the
// core, each schema and its mapping, and the kernels of KERNEL_PLUGINS
// (src/ifc/runtime.ts).
async function copyWasm() {

	const source = await readFile( resolve( root, 'src/ifc/runtime.ts' ), 'utf8' );
	const list = source.match( /^export const KERNEL_PLUGINS\b[^[]*\[([^\]]*)\]/m );
	if ( ! list ) throw new Error( 'build: no KERNEL_PLUGINS in src/ifc/runtime.ts' );
	const kernels = [ ...list[ 1 ].matchAll( /'([^']+)'/g ) ].map( ( match ) => match[ 1 ] );
	const ifcopenshell = fileURLToPath( import.meta.resolve( 'ifcopenshell' ) );
	const wasm = dirname( createRequire( ifcopenshell ).resolve( '@ifcopenshell/wasm/wasm/ifcopenshell_wasm.wasm' ) );
	const plugins = JSON.parse( await readFile( resolve( wasm, 'ifcopenshell_plugins.json' ), 'utf8' ) );
	const missing = kernels.filter( ( kernel ) => ! plugins.kernel[ kernel ] );
	if ( missing.length ) throw new Error( `build: the wasm has no kernel ${ missing.join( ', ' ) } (it has ${ Object.keys( plugins.kernel ).join( ', ' ) })` );
	const files = [
		'ifcopenshell_wasm.wasm',
		...Object.values( plugins.schema ).map( ( entry ) => entry.wasm ),
		...Object.values( plugins.mapping ).map( ( entry ) => entry.wasm ),
		...kernels.map( ( kernel ) => plugins.kernel[ kernel ].wasm ),
	];
	for ( const file of files ) await cp( resolve( wasm, file ), resolve( assets, 'wasm', file ) );

}

async function copyAssets() {

	await cp( resolve( root, 'node_modules/@aeco-dev/viewer/dist' ), resolve( assets, 'viewer' ), { recursive: true } );
	await copyWasm();

}

// `import css from './file.css?inline'` or `'pkg/file.css?inline'`: the
// file's text, its @imports bundled in.
const inlineCss = ( minify ) => ( {
	name: 'inline-css',
	setup( build ) {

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
		external: [ 'ifcopenshell', 'ifcopenshell/*' ],
		plugins: [ inlineCss( minify ) ],
	};

}

// The apps: each .ts file becomes the .js file beside it, with its imports
// as they are. The import map of each page gives @aeco-dev/bonsaiweb and
// ifcopenshell, as a page of an app that uses the package does. The .js
// files are not in the repository.
function appOptions( { sourcemap = false } = {} ) {

	return {
		absWorkingDir: root,
		entryPoints: [ 'apps/**/*.ts' ],
		outdir: 'apps',
		outbase: 'apps',
		format: 'esm',
		target: 'es2022',
		sourcemap,
		logLevel: 'info',
	};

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
	await copyAssets();
	if ( watch ) {

		await ( await esbuild.context( codeOptions( options ) ) ).watch();
		await ( await esbuild.context( workerOptions( options ) ) ).watch();
		await ( await esbuild.context( appOptions( options ) ) ).watch();

	} else {

		await rm( resolve( root, 'types' ), { recursive: true, force: true } );
		await esbuild.build( codeOptions( options ) );
		await esbuild.build( workerOptions( options ) );
		await declarations();
		await esbuild.build( appOptions( options ) );

	}

}
