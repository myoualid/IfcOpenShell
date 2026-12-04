// This file was generated with the assistance of an AI coding tool.
//
// Pay for what you use, measured on real pages. Each page below is a few
// lines a user would write; the release build bundles it with the library,
// as a page's bundler would, and we count what the page downloads, gzipped:
//
//   at once    the page's file and the chunks it imports statically
//   on use     the chunks it loads later by dynamic import (the IFC layer,
//              the shell, the panels), the first time it needs them
//
// The dependencies (ifcopenshell, @aeco-dev/gui, @aeco-dev/layout, the
// viewer) load by URL and are not counted; a page must not load ifcopenshell
// or the gui at once. Each page must also leave out the code of the parts it
// does not use (FORBIDDEN), and stay within its budget (size-budget.json).
// The row `index` is the whole entry with what it imports at once: what a
// page that imports dist/index.js from a CDN without a bundler downloads.
//
//   npm run size              check
//   npm run size -- --write   write the budgets: the sizes now, plus 10 %

import * as esbuild from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { codeOptions, root } from './build.mjs';

export const PAGES = {
	// open a model, look at it, select and describe what was clicked
	viewer: `
		import { createEngine, createProject, describeObject, fitAll, loadModel, on, select } from 'bonsaiweb';
		const project = createProject( await createEngine( document.body ) );
		await loadModel( project, { name: 'model.ifc', bytes: new Uint8Array() } );
		fitAll( project );
		on( project, 'picked', ( pick ) => pick && console.log( describeObject( project, pick.guid ) ) );
		select( project, [] );
	`,
	// the viewer, and edits the user can undo, saved to a folder
	editor: `
		import { attachUndo, createEngine, createProject, fileSystemStorage, loadModel, objectSetColor, objectSetHidden, runOperation, undo, writeProject } from 'bonsaiweb';
		const project = createProject( await createEngine( document.body ) );
		attachUndo( project );
		await loadModel( project, { name: 'model.ifc', bytes: new Uint8Array() } );
		await runOperation( project, objectSetColor, { ids: [ 'a' ], color: '#d04040' } );
		await runOperation( project, objectSetHidden, {} );
		undo( project );
		await writeProject( project, fileSystemStorage() );
	`,
	// the full shell: ribbon, built-in panels, drops, keyboard
	app: `
		import { attachUndo, createEngine, createProject, createShell, showProject } from 'bonsaiweb';
		const shell = await createShell( document.body, { ui: { WorldComponent: {}, layout: {} }, ribbon: { buttons: [], workModes: [], defaultWorkMode: '' } } );
		const project = createProject( await createEngine( shell.canvas ) );
		attachUndo( project );
		await showProject( shell, project );
	`,
	// read IFC data without a viewer
	headless: `
		import { openIfc, psetValues, spatialTree, summarizeFile } from 'bonsaiweb';
		const file = await openIfc( new Uint8Array(), 'model.ifc' );
		console.log( await summarizeFile( file ), await spatialTree( file ), await psetValues( file.byType( 'IfcWall' )[ 0 ] ) );
	`,
};

// The parts a page leaves out when it does not use them.
const FORBIDDEN = {
	viewer: [ /^src\/undo\//, /^src\/storage\//, /^src\/operations\//, /^src\/shell\//, /^src\/testing\// ],
	editor: [ /^src\/shell\//, /^src\/testing\// ],
	app: [ /^src\/testing\// ],
	headless: [ /^src\/undo\//, /^src\/storage\//, /^src\/operations\//, /^src\/shell\//, /^src\/testing\//, /^src\/engine\/engine/ ],
};

// What no page loads at once: the IFC layer, the shell and its panels come
// when the page first needs them. A page that does not save loads the zip
// code only when the user opens a zip.
const ON_USE = [ /^src\/ifc\/(?!helpers|index)/, /^src\/shell\/(shell|gui|ribbon|panels\/(?!index))/ ];
const ON_USE_IN = { viewer: [ /^src\/project\/files\/zip/ ], headless: [ /^src\/project\/files\/zip/ ] };

const pages = {
	name: 'pages',
	setup( build ) {

		build.onResolve( { filter: /^page:/ }, ( args ) => ( { path: args.path.slice( 5 ), namespace: 'page' } ) );
		build.onResolve( { filter: /^bonsaiweb$/ }, () => ( { path: resolve( root, 'src/index.ts' ), sideEffects: false } ) );
		build.onLoad( { filter: /.*/, namespace: 'page' }, ( args ) => ( { contents: PAGES[ args.path ], loader: 'js', resolveDir: root } ) );

	},
};

// One build for each page, as its own bundler would make it; `index` is
// the release build of the package.
async function build( name ) {

	const options = codeOptions( { write: false } );
	const result = await esbuild.build( name === 'index' ? options : { ...options, entryPoints: { page: `page:${ name }` }, plugins: [ pages, ...options.plugins ] } );
	const bytes = new Map( result.outputFiles.map( ( file ) => [ relative( root, file.path ).replaceAll( '\\', '/' ), file.contents ] ) );
	return { bytes, outputs: result.metafile.outputs, entry: name === 'index' ? 'dist/index.js' : 'dist/page.js' };

}

// What an output loads: `kinds` the import kinds followed. Gives the files
// and the URLs (dependencies) among them.
function closure( outputs, path, kinds, files = new Set(), urls = new Set() ) {

	if ( files.has( path ) ) return { files, urls };
	files.add( path );
	for ( const item of outputs[ path ]?.imports ?? [] ) {

		if ( ! kinds.includes( item.kind ) ) continue;
		if ( item.external ) urls.add( item.path );
		else closure( outputs, item.path, kinds, files, urls );

	}

	return { files, urls };

}

const rows = {};
const failures = [];
for ( const name of [ 'index', ...Object.keys( PAGES ) ] ) {

	const { bytes, outputs, entry } = await build( name );
	const gzip = ( files ) => [ ...files ].reduce( ( total, file ) => total + gzipSync( bytes.get( file ) ).byteLength, 0 );
	const now = closure( outputs, entry, [ 'import-statement' ] );
	const all = closure( outputs, entry, [ 'import-statement', 'dynamic-import' ] );
	rows[ name ] = gzip( now.files );
	rows[ `${ name } on use` ] = gzip( all.files ) - rows[ name ];
	const heavy = [ ...now.urls ].filter( ( url ) => /@aeco-dev\/(gui|layout)|ifcopenshell/.test( url ) );
	if ( heavy.length ) failures.push( `${ name } loads at once: ${ heavy.join( ', ' ) }` );
	const sourcesOf = ( files ) => [ ...files ].flatMap( ( file ) => Object.entries( outputs[ file ]?.inputs ?? {} ).filter( ( [ , input ] ) => input.bytesInOutput > 0 ).map( ( [ source ] ) => source ) );
	const early = sourcesOf( now.files ).filter( ( source ) => [ ...ON_USE, ...( ON_USE_IN[ name ] ?? [] ) ].some( ( pattern ) => pattern.test( source ) ) );
	if ( early.length ) failures.push( `${ name } loads at once what it needs only on use: ${ early.join( ', ' ) }` );
	const leaked = sourcesOf( all.files ).filter( ( source ) => FORBIDDEN[ name ]?.some( ( pattern ) => pattern.test( source ) ) );
	if ( leaked.length ) failures.push( `${ name } bundles code it does not use: ${ [ ...new Set( leaked ) ].join( ', ' ) }` );

}

const budgetFile = resolve( root, 'scripts/size-budget.json' );
if ( process.argv.includes( '--write' ) ) {

	const budgets = Object.fromEntries( Object.entries( rows ).map( ( [ name, size ] ) => [ name, Math.ceil( size * 1.1 / 100 ) * 100 ] ) );
	await writeFile( budgetFile, `${ JSON.stringify( budgets, null, '\t' ) }\n` );
	console.log( `wrote ${ relative( root, budgetFile ) }` );

}

const budgets = JSON.parse( await readFile( budgetFile, 'utf8' ) );
for ( const [ name, size ] of Object.entries( rows ) ) {

	const budget = budgets[ name ];
	const over = budget == null || size > budget;
	console.log( `${ over ? '✗' : '✓' } ${ name.padEnd( 16 ) } ${ ( size / 1024 ).toFixed( 1 ).padStart( 6 ) } kB gzip  (budget ${ budget == null ? 'none' : `${ ( budget / 1024 ).toFixed( 1 ) } kB` })` );
	if ( over ) failures.push( budget == null ? `${ name } has no budget` : `${ name } is ${ size } bytes, over its budget of ${ budget }` );

}

if ( failures.length ) {

	console.error( failures.join( '\n' ) );
	process.exit( 1 );

}
