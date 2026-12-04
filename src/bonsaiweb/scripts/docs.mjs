// This file was generated with the assistance of an AI coding tool.
//
// Writes, from the code, the part of the docs that is never edited by hand:
//
//   docs/reference/<page>.md   one page for each entry of the package: its
//                              functions with their signatures and comments,
//                              and the operations of its domain
//   docs/reference/signals.md  the signals and their payloads
//   docs/reference/README.md   the index
//   docs/reference/api.json    the same data, which docs/explorer.html shows
//   docs/_sidebar.md           the links to those pages, between the two
//                              reference marks
//
// The functions and the signal payloads come from the TypeScript checker;
// the operations describe themselves (src/catalog); the state is that of a
// new project.
//
//   npm run docs              write
//   npm run docs -- --check   fail if a file differs from what the code says

import * as esbuild from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { DOMAINS, ENTRIES, root } from './build.mjs';

const PACKAGE = '@aeco-dev/bonsaiweb';
const reference = resolve( root, 'docs/reference' );

// Each page: the entry it documents, what it is, and the operation
// domains it holds.
const PAGES = {
	main: { entry: 'index', title: PACKAGE, lead: 'The project, the engine, and the model and view domains. The project domain is in this page; model and view have their own.', domains: [ 'project' ], own: [ 'project', 'engine' ] },
	model: { entry: 'model', lead: 'Load, create, list and place the models of the project.', domains: [ 'model' ] },
	object: { entry: 'object', lead: 'Select, hide, colour and read the elements of the models.', domains: [ 'object' ] },
	view: { entry: 'view', lead: 'The camera, navigation and the standard views.', domains: [ 'view' ] },
	viewpoint: { entry: 'viewpoint', lead: 'The named views of the project.', domains: [ 'viewpoint' ] },
	scene: { entry: 'scene', lead: 'The unit, the false origin, the section and the render settings.', domains: [ 'scene' ] },
	pointer: { entry: 'pointer', lead: 'What a click in the viewport does: select, fly or measure.', domains: [ 'pointer' ] },
	measure: { entry: 'measure', lead: 'The points of the measurement.', domains: [ 'measure' ] },
	preferences: { entry: 'preferences', lead: 'Geometry and snapshot settings of the session.', domains: [ 'preferences' ] },
	undo: { entry: 'undo', lead: 'Undo and redo: attach it to a project, and each operation run is one step.', domains: [ 'history' ] },
	storage: { entry: 'storage', lead: 'Where a project is written and read: a folder on disk, the origin private file system, a zip.', domains: [] },
	catalog: { entry: 'catalog', lead: 'Every operation by id, for the callers that work by name: the ribbon, a terminal, an agent.', domains: [] },
	ifc: { entry: 'ifc', lead: 'The IFC helpers: elements, property sets, the spatial tree, georeferencing. They take an ifcopenshell file: liveFile( project, modelId ) gives the one of a model.', domains: [] },
	shell: { entry: 'shell', lead: 'The GUI around a project: the layout, the ribbon, the panels and the plugins.', domains: [] },
	testing: { entry: 'testing', lead: 'A project on a fake viewer, for the tests of a plugin.', domains: [] },
};

const NOTE = 'Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.';

// ---------------------------------------------------------------- functions

// The `//` lines just above a declaration, as one paragraph.
function commentOf( node ) {

	const statement = ts.isVariableDeclaration( node ) ? node.parent.parent : node;
	const source = statement.getSourceFile().getFullText();
	const all = ts.getLeadingCommentRanges( source, statement.getFullStart() ) ?? [];
	// Only the block that touches the declaration: a blank line ends it, so
	// a section heading above it is not part of it.
	const ranges = [];
	let end = statement.getStart();
	for ( const range of [ ...all ].reverse() ) {

		if ( /\n[ \t]*\r?\n/.test( source.slice( range.end, end ) ) ) break;
		ranges.unshift( range );
		end = range.pos;

	}

	return ranges
		.map( ( range ) => source.slice( range.pos, range.end ) )
		.filter( ( text ) => text.startsWith( '//' ) && ! /generated with the assistance/.test( text ) )
		.map( ( text ) => text.replace( /^\/\/ ?/, '' ) )
		.join( ' ' )
		.trim();

}

// The exports of each entry: functions, constants and types.
function readExports() {

	const files = Object.fromEntries( Object.entries( ENTRIES ).filter( ( [ name ] ) => name !== 'ifc-worker' ).map( ( [ name, file ] ) => [ name, resolve( root, file ) ] ) );
	const config = ts.getParsedCommandLineOfConfigFile( resolve( root, 'tsconfig.json' ), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} } );
	const program = ts.createProgram( Object.values( files ), config.options );
	const checker = program.getTypeChecker();
	const flags = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;
	const result = {};
	for ( const [ name, file ] of Object.entries( files ) ) {

		const module = checker.getSymbolAtLocation( program.getSourceFile( file ) );
		const items = [];
		for ( const symbol of checker.getExportsOfModule( module ) ) {

			const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol( symbol ) : symbol;
			const declaration = target.declarations?.[ 0 ];
			if ( ! declaration ) continue;
			const folder = relative( resolve( root, 'src' ), declaration.getSourceFile().fileName ).split( /[\\/]/ )[ 0 ];
			const base = { name: symbol.name, folder, doc: commentOf( declaration ) };
			if ( ts.isFunctionDeclaration( declaration ) ) {

				const signatures = checker.getTypeOfSymbolAtLocation( target, declaration ).getCallSignatures();
				items.push( { ...base, kind: 'function', signature: signatures.map( ( signature ) => `${ symbol.name }${ checker.signatureToString( signature, undefined, flags ) }` ).join( '\n' ) } );

			} else if ( ts.isVariableDeclaration( declaration ) ) {

				const type = checker.getTypeOfSymbolAtLocation( target, declaration );
				const signatures = type.getCallSignatures();
				items.push( signatures.length
					? { ...base, kind: 'function', signature: signatures.map( ( signature ) => `${ symbol.name }${ checker.signatureToString( signature, undefined, flags ) }` ).join( '\n' ) }
					: { ...base, kind: 'constant', signature: `${ symbol.name }: ${ checker.typeToString( type, undefined, flags ) }` } );

			} else if ( ts.isInterfaceDeclaration( declaration ) || ts.isTypeAliasDeclaration( declaration ) ) {

				items.push( { ...base, kind: 'type', signature: `type ${ symbol.name }` } );

			}

		}

		result[ name ] = items.sort( ( a, b ) => a.name.localeCompare( b.name ) );

	}

	// The payload of each signal, from the Signals interface.
	const signalsFile = program.getSourceFile( resolve( root, 'src/project/signals.ts' ) );
	const signals = signalsFile.statements.find( ( node ) => ts.isInterfaceDeclaration( node ) && node.name.text === 'Signals' );
	const payloads = Object.fromEntries( signals.members.filter( ts.isPropertySignature ).map( ( member ) => [ member.name.getText(), member.type.getText() ] ) );
	return { exports: result, payloads };

}

// --------------------------------------------------------------- operations

// The catalog, the signals and a new project, read from the source: bundled
// for Node, our code only, then imported.
async function readCatalog() {

	const out = resolve( root, 'node_modules/.cache/bonsai-docs/catalog.mjs' );
	await esbuild.build( {
		absWorkingDir: root,
		stdin: {
			resolveDir: root,
			loader: 'ts',
			contents: [
				'import { createProject, SIGNALS } from \'./src/project/index.js\';',
				'import { describeOperations, listOperations } from \'./src/catalog/index.js\';',
				'export { createProject, SIGNALS, describeOperations, listOperations };',
			].join( '\n' ),
		},
		bundle: true,
		platform: 'node',
		format: 'esm',
		packages: 'external',
		outfile: out,
		logLevel: 'warning',
	} );
	const { createProject, SIGNALS, listOperations } = await import( `${ pathToFileURL( out ).href }?${ Date.now() }` );
	const project = createProject();
	const operations = await listOperations( project );
	// A time is the time of the run: written as what it is, so the files
	// stay the same from one run to the next.
	const timeless = ( value ) => JSON.parse( JSON.stringify( value, ( key, item ) => ( typeof item === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test( item ) ? '(the time it is created)' : item ) ) );
	return { operations, signals: SIGNALS, state: { saved: timeless( project.saved ), current: timeless( project.current ) } };

}

function paramData( name, param ) {

	return {
		name,
		type: param.type,
		description: param.description,
		optional: ! param.required,
		...( param.fallback !== undefined ? { default: param.fallback } : {} ),
		...( param.values ? { options: [ ...param.values ] } : {} ),
		...( param.fields ? { properties: Object.fromEntries( Object.entries( param.fields ).map( ( [ key, field ] ) => [ key, { type: field.type } ] ) ) } : {} ),
		...( param.item ? { items: { type: param.item.type } } : {} ),
	};

}

// The call that runs an operation, with a value for each required argument.
function exampleCall( id, params ) {

	const sample = ( param ) => ( {
		enum: JSON.stringify( param.options?.[ 0 ] ?? '' ),
		number: '0',
		boolean: 'true',
		ids: '[ guid ]',
		color: '\'#d04040\'',
		file: 'file',
		array: '[]',
		object: '{}',
	} )[ param.type ] ?? `'${ param.name }'`;
	const args = params.filter( ( param ) => ! param.optional ).map( ( param ) => `${ param.name }: ${ sample( param ) }` ).join( ', ' );
	return `await run( project, '${ id }'${ args ? `, { ${ args } }` : '' } );`;

}

function operationData( operation ) {

	const params = Object.entries( operation.params ).map( ( [ name, param ] ) => paramData( name, param ) );
	return {
		id: operation.id,
		label: operation.label,
		description: operation.description,
		kind: operation.kind,
		undoable: operation.undoable,
		params,
		call: exampleCall( operation.id, params ),
		tool: operation.id.replace( '.', '_' ),
	};

}

// -------------------------------------------------------------------- pages

const cell = ( text ) => String( text ?? '' ).replaceAll( '|', '\\|' ).replaceAll( '\n', ' ' );
const anchor = ( text ) => text.toLowerCase().replace( /[^a-z0-9]/g, '' );

function typeOf( param ) {

	if ( param.type === 'enum' ) return `one of ${ ( param.options ?? [] ).map( ( option ) => `\`${ option }\`` ).join( ', ' ) }`;
	if ( param.type === 'object' && param.properties ) return `object { ${ Object.keys( param.properties ).join( ', ' ) } }`;
	if ( param.type === 'array' ) return `array of ${ param.items?.type ?? 'any' }`;
	return param.type;

}

function functionSection( item ) {

	return [ `### \`${ item.name }\``, '', '```ts', item.signature, '```', '', ...( item.doc ? [ item.doc, '' ] : [] ) ].join( '\n' );

}

function operationSection( entry ) {

	const flags = [ entry.kind, entry.undoable ? 'undoable' : null ].filter( Boolean ).join( ', ' );
	const lines = [ `### \`${ entry.id }\``, '', `${ entry.label } (${ flags }). ${ entry.description }`.trim(), '' ];
	if ( entry.params.length ) {

		lines.push( '| Argument | Type | |', '| --- | --- | --- |' );
		for ( const param of entry.params ) {

			const optional = param.optional ? ' (optional)' : '';
			const fallback = param.default !== undefined ? ` Default \`${ JSON.stringify( param.default ) }\`.` : '';
			lines.push( `| \`${ param.name }\`${ optional } | ${ cell( typeOf( param ) ) } | ${ cell( `${ param.description }${ fallback }`.trim() ) } |` );

		}

		lines.push( '' );

	}

	lines.push( '```js', entry.call, '```', '' );
	return lines.join( '\n' );

}

function page( id, spec, items, groups ) {

	const module = spec.entry === 'index' ? PACKAGE : `${ PACKAGE }/${ spec.entry }`;
	const functions = items.filter( ( item ) => item.kind !== 'type' );
	const types = items.filter( ( item ) => item.kind === 'type' );
	const operations = groups.flatMap( ( group ) => group.operations );
	const lines = [ `# \`${ spec.title ?? spec.entry }\``, '', spec.lead, '', '```js', `import { … } from '${ module }';`, '```', '', NOTE, '' ];
	if ( functions.length ) {

		lines.push( '## Functions', '', '| Function | |', '| --- | --- |' );
		for ( const item of functions ) lines.push( `| [\`${ item.name }\`](#${ anchor( item.name ) }) | ${ cell( item.doc.split( /(?<=\.)\s/ )[ 0 ] ) } |` );
		lines.push( '', ...functions.map( functionSection ) );

	}

	if ( operations.length ) {

		lines.push( '## Operations', '', `Run one by name with \`run( project, id, args )\` from \`${ PACKAGE }/catalog\`. A ribbon button, a terminal and an agent call them so.`, '', '| Operation | |', '| --- | --- |' );
		for ( const entry of operations ) lines.push( `| [\`${ entry.id }\`](#${ anchor( entry.id ) }) | ${ cell( entry.label ) } |` );
		lines.push( '', ...operations.map( operationSection ) );

	}

	if ( types.length ) lines.push( '## Types', '', types.map( ( item ) => `\`${ item.name }\`` ).join( ', ' ), '' );
	return `<!-- This file was generated with the assistance of an AI coding tool. -->\n\n${ lines.join( '\n' ).trimEnd() }\n`;

}

function signalsPage( signals ) {

	const lines = [
		'# Signals', '',
		'A signal is something that happened and is not data: a model finished loading, a save was written, something failed with no caller. The data is in `project.saved` and `project.current`; follow it with `subscribe`.', '',
		'```js', 'import { on } from \'@aeco-dev/bonsaiweb\';', 'const off = on( project, \'modelLoaded\', ( { modelId } ) => { … } );', '```', '',
		NOTE, '',
		'| Signal | Payload | |', '| --- | --- | --- |',
		...signals.map( ( signal ) => `| \`${ signal.name }\` | \`${ cell( signal.type ) }\` | ${ cell( signal.payload ) } |` ),
	];
	return `<!-- This file was generated with the assistance of an AI coding tool. -->\n\n${ lines.join( '\n' ) }\n`;

}

function indexPage( pages ) {

	const lines = [
		'# Reference', '',
		'One page for each entry of the package: its functions, and the operations of its domain. A page that imports one entry loads only that entry and what it needs.', '',
		NOTE, '',
		'| Entry | |', '| --- | --- |',
		...Object.entries( pages ).map( ( [ id, spec ] ) => `| [\`${ spec.entry === 'index' ? PACKAGE : `${ PACKAGE }/${ spec.entry }` }\`](/reference/${ id }.md) | ${ cell( spec.lead ) } |` ),
		'| [Signals](/reference/signals.md) | What happened, and is not data. |',
		'',
		'The [API explorer](../explorer.html) shows the same, with a search.',
	];
	return `<!-- This file was generated with the assistance of an AI coding tool. -->\n\n${ lines.join( '\n' ) }\n`;

}

function sidebarLinks() {

	return [
		'  - [Index](/reference/README.md)',
		...Object.entries( PAGES ).map( ( [ id, spec ] ) => `  - [${ spec.entry === 'index' ? 'bonsaiweb' : spec.entry }](/reference/${ id }.md)` ),
		'  - [Signals](/reference/signals.md)',
	].join( '\n' );

}

// --------------------------------------------------------------------- main

const { exports, payloads } = readExports();
const catalog = await readCatalog();
const operations = catalog.operations.map( operationData );
const domainOf = ( id ) => id.split( '.' )[ 0 ];
const groups = Object.values( PAGES ).flatMap( ( spec ) => spec.domains ).map( ( id ) => ( {
	id,
	description: Object.values( PAGES ).find( ( spec ) => spec.domains.includes( id ) ).lead,
	operations: operations.filter( ( entry ) => domainOf( entry.id ) === id ).sort( ( a, b ) => a.id.localeCompare( b.id ) ),
} ) );
const unplaced = operations.filter( ( entry ) => ! groups.some( ( group ) => group.id === domainOf( entry.id ) ) );
if ( unplaced.length ) throw new Error( `docs: no page holds ${ unplaced.map( ( entry ) => entry.id ).join( ', ' ) }` );
const missing = DOMAINS.filter( ( name ) => ! Object.values( PAGES ).some( ( spec ) => spec.entry === name ) );
if ( missing.length ) throw new Error( `docs: no page for ${ missing.join( ', ' ) }` );

const itemsOf = ( spec ) => exports[ spec.entry ].filter( ( item ) => ! spec.own || spec.own.includes( item.folder ) );
const signals = Object.entries( catalog.signals ).map( ( [ name, payload ] ) => ( { name, payload, type: payloads[ name ] ?? 'unknown' } ) );
const api = {
	groups,
	functions: Object.entries( PAGES ).map( ( [ id, spec ] ) => ( {
		id,
		module: spec.entry === 'index' ? PACKAGE : `${ PACKAGE }/${ spec.entry }`,
		description: spec.lead,
		items: itemsOf( spec ).filter( ( item ) => item.kind !== 'type' ).map( ( { name, signature, doc } ) => ( { name, signature, doc } ) ),
	} ) ),
	signals,
	state: catalog.state,
};

const files = {
	...Object.fromEntries( Object.entries( PAGES ).map( ( [ id, spec ] ) => [ `docs/reference/${ id }.md`, page( id, spec, itemsOf( spec ), groups.filter( ( group ) => spec.domains.includes( group.id ) ) ) ] ) ),
	'docs/reference/signals.md': signalsPage( signals ),
	'docs/reference/README.md': indexPage( PAGES ),
	'docs/reference/api.json': `${ JSON.stringify( api, null, '\t' ) }\n`,
};
const sidebarFile = resolve( root, 'docs/_sidebar.md' );
const sidebar = await readFile( sidebarFile, 'utf8' );
files[ 'docs/_sidebar.md' ] = sidebar.replace( /(<!-- reference:start -->\n)[\s\S]*?(\n<!-- reference:end -->)/, `$1${ sidebarLinks() }$2` );

if ( process.argv.includes( '--check' ) ) {

	const stale = [];
	for ( const [ path, text ] of Object.entries( files ) ) {

		const now = await readFile( resolve( root, path ), 'utf8' ).catch( () => null );
		if ( now?.replaceAll( '\r\n', '\n' ) !== text ) stale.push( path );

	}

	if ( stale.length ) {

		console.error( `docs: run npm run docs; these differ from the code:\n  ${ stale.join( '\n  ' ) }` );
		process.exit( 1 );

	}

	console.log( 'docs: up to date' );

} else {

	await rm( reference, { recursive: true, force: true } );
	for ( const [ path, text ] of Object.entries( files ) ) {

		await mkdir( dirname( resolve( root, path ) ), { recursive: true } );
		await writeFile( resolve( root, path ), text );

	}

	console.log( `docs: wrote ${ Object.keys( files ).length } files` );

}
