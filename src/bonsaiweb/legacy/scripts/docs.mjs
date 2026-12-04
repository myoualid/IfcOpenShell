// This file was generated with the assistance of an AI coding tool.
//
// Writes, from the code, what is never edited by hand:
//
//   docs/reference/         one page for each domain of operations, signals.md,
//                           the index (README.md), and
//                           api.json: the same data, which docs/explorer.html shows
//   docs/_sidebar.md        the links to those pages, between the two
//                           reference marks
//   types/operations.d.ts   the built-in operations' arguments and results, and
//                           the core signals, for types/index.d.ts
//
// The operations describe themselves (src/core/operations.js). Their
// arguments come from the JSDoc typedef of each class, through the
// params.js files that scripts/params.mjs writes. Their results come from
// the @returns of each execute() (readResults, scripts/params.mjs).
//
//   npm run docs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { operationFiles, readResults } from './params.mjs';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

// The domains of the built-in operations: one folder of src/modules for each.
const DOMAINS = {
	project: 'Open, save and clear the project.',
	model: 'Load, create, list and place the models of the project.',
	object: 'Select, hide, colour and read the elements of the models.',
	view: 'The camera, navigation and the standard views.',
	viewpoint: 'The named views of the project.',
	scene: 'The unit, the false origin, the section and the render settings.',
	pointer: 'What a click in the viewport does: select, fly or measure.',
	measure: 'The points of the measurement.',
	preferences: 'Geometry and snapshot settings of the session.',
	history: 'Undo and redo the steps of the session.',
};

const domainOf = ( id ) => id.split( '.' )[ 0 ];

// { id: { type, description } }: what each built-in operation returns. An
// operation that is not here returns nothing.
function coreResults() {

	const results = {};
	for ( const file of operationFiles().filter( ( name ) => name.startsWith( 'src/modules/' ) ) ) Object.assign( results, readResults( file ) );
	return results;

}

const cell = ( text ) => String( text ?? '' ).replaceAll( '|', '\\|' ).replaceAll( '\n', ' ' );

function typeOf( param ) {

	if ( param.type === 'enum' ) return `one of ${ ( param.options ?? [] ).map( ( option ) => `\`${ option }\`` ).join( ', ' ) }`;
	if ( param.type === 'object' && param.properties ) return `object { ${ Object.keys( param.properties ).join( ', ' ) } }`;
	if ( param.type === 'array' ) return `array of ${ param.items?.type ?? 'any' }`;
	return param.type;

}

function operationSection( entry ) {

	const flags = [ entry.kind, entry.undoable ? 'undoable' : null ].filter( Boolean ).join( ', ' );
	const lines = [ `## \`${ entry.id }\``, '', `${ entry.label } (${ flags }). ${ entry.description }`, '' ];
	if ( entry.params.length ) {

		lines.push( '| Argument | Type | |', '| --- | --- | --- |' );
		for ( const param of entry.params ) {

			const optional = param.optional || param.default !== undefined ? ' (optional)' : '';
			lines.push( `| \`${ param.name }\`${ optional } | ${ cell( typeOf( param ) ) } | ${ cell( param.description ) } |` );

		}

		lines.push( '' );

	}

	if ( entry.returns ) lines.push( `Returns \`${ entry.returns.type }\`: ${ entry.returns.description }.`, '' );
	return lines.join( '\n' );

}

// A session with no plugin, on a fake page: the catalog is all it is used for.
async function catalogSession() {

	const { fakeElement, fakeViewer, installDom } = await import( '../tests/helpers/fake.mjs' );
	installDom();
	const { Bonsai } = await import( '../src/index.js' );
	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer() } );

}

const NOTE = 'Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.';

// The call that runs an operation, with a value for each required argument.
function exampleCall( entry ) {

	const sample = ( param ) => {

		if ( param.type === 'enum' ) return JSON.stringify( param.options?.[ 0 ] ?? '' );
		if ( param.type === 'number' ) return '0';
		if ( param.type === 'boolean' ) return 'true';
		if ( param.type === 'ids' ) return '[ guid ]';
		if ( param.type === 'color' ) return "'#d04040'";
		if ( param.type === 'file' ) return 'file';
		if ( param.type === 'array' ) return '[]';
		if ( param.type === 'object' ) return '{}';
		return `'${ param.name }'`;

	};

	const required = entry.params.filter( ( param ) => ! param.optional && param.default === undefined );
	const args = required.map( ( param ) => `${ param.name }: ${ sample( param ) }` ).join( ', ' );
	return `await bonsai.ops.run( '${ entry.id }'${ args ? `, { ${ args } }` : '' } );`;

}

// The public static methods of a tool: [ { name, signature } ]. A name that
// starts with _ is a step of the tool.
function methodsOf( ToolClass ) {

	const methods = new Map();
	for ( let current = ToolClass; current && current !== Function.prototype; current = Object.getPrototypeOf( current ) ) {

		for ( const name of Object.getOwnPropertyNames( current ) ) {

			if ( name.startsWith( '_' ) || methods.has( name ) ) continue;
			const { value } = Object.getOwnPropertyDescriptor( current, name );
			if ( typeof value !== 'function' ) continue;
			const head = String( value ).match( /^(?:static\s+)?(async\s+)?[\w$]+\s*\(([^)]*)\)/ );
			methods.set( name, { name, signature: `${ head?.[ 1 ] ? 'async ' : '' }${ name }( ${ ( head?.[ 2 ] ?? '' ).trim() } )`.replace( '(  )', '()' ) } );

		}

	}

	return [ ...methods.values() ].sort( ( x, y ) => x.name.localeCompare( y.name ) );

}

// What the reference shows, as data: the groups of operations, the signals,
// the tools and the state of a new session.
async function catalog() {

	const bonsai = await catalogSession();
	const results = coreResults();
	const byGroup = new Map();
	for ( const entry of bonsai.ops.describe() ) {

		const id = domainOf( entry.id );
		if ( ! byGroup.has( id ) ) byGroup.set( id, [] );
		byGroup.get( id ).push( { ...entry, returns: results[ entry.id ] ?? null, tool: entry.id.replace( '.', '_' ), call: exampleCall( entry ) } );

	}

	const unlisted = [ ...byGroup.keys() ].filter( ( id ) => ! ( id in DOMAINS ) );
	if ( unlisted.length ) throw new Error( `scripts/docs.mjs: no description of the domains ${ unlisted.join( ', ' ) } in DOMAINS` );
	const groups = Object.entries( DOMAINS ).map( ( [ id, description ] ) => ( { id, title: id, description, operations: byGroup.get( id ) ?? [] } ) );
	const tools = Object.keys( bonsai.tool ).sort().map( ( name ) => ( {
		name,
		methods: methodsOf( bonsai.tool[ name ] ),
	} ) );
	const state = JSON.parse( JSON.stringify( { state: bonsai.state.get(), context: bonsai.context.get() } ) );
	// The dates of a new project change on each run.
	state.state.project.created = state.state.project.modified = 'an ISO date';
	const signals = bonsai.signals.describe();
	bonsai.destroy();
	return { groups, signals, tools, state };

}

// { files, sidebar }: the pages of docs/reference/ by file name, and the
// lines of docs/_sidebar.md that link to them.
export async function renderReference() {

	const { groups, signals, tools, state } = await catalog();
	const files = {};
	const fileOf = ( group ) => `${ group.id }.md`;
	for ( const group of groups ) {

		const out = [ `# \`${ group.id }\``, '', group.description, '', NOTE, '' ];
		if ( ! group.operations.length ) out.push( 'No operations.', '' );
		else {

			out.push( '| Operation | |', '| --- | --- |' );
			for ( const entry of group.operations ) out.push( `| [\`${ entry.id }\`](#${ entry.id.replace( '.', '' ).toLowerCase() }) | ${ cell( entry.label ) } |` );
			out.push( '' );

		}

		for ( const entry of group.operations ) out.push( operationSection( entry ), '```js', entry.call, '```', '' );
		files[ fileOf( group ) ] = out.join( '\n' );

	}

	const row = ( group ) => `| [\`${ group.id }\`](${ fileOf( group ) }) | ${ group.operations.length } | ${ cell( group.description ) } |`;
	files[ 'README.md' ] = [
		'# Reference',
		'',
		'Written by `npm run docs` from the code. Do not edit it by hand.',
		'',
		'[The API explorer](../explorer.html) shows the same data with a search: the operations, the tools, the signals and the state.',
		'',
		'`bonsai.ops.describe()` gives the operations as data, and `bonsai.ops.agentTools()` gives them as tools for an agent (JSON Schema). Run one with `bonsai.ops.run( id, { …named arguments } )`.',
		'',
		'## Operations',
		'',
		'| Domain | Operations | |',
		'| --- | --- | --- |',
		...groups.map( row ),
		'',
		'A plugin adds its own operations, in the domain of its id. A running session lists all of them: `bonsai.ops.describe()`.',
		'',
		'## Signals',
		'',
		'See [signals.md](signals.md).',
		'',
	].join( '\n' );
	files[ 'signals.md' ] = [
		'# Signals',
		'',
		'Written by `npm run docs` from the code. Do not edit it by hand: change the signal list (`src/core/signals.js`, the `signals` of a plugin) and run it again.',
		'',
		'What happens and is not state. Subscribe with `bonsai.signals.on( name, fn )`, which returns the function that unsubscribes. The UI follows the state: `bonsai.state.subscribe( selector, fn )`, or `watch()` in a panel.',
		'',
		'| Signal | Payload | Meaning |',
		'| --- | --- | --- |',
		...signals.map( ( { name, type, payload } ) => `| \`${ name }\` | \`${ cell( type ) }\` | ${ cell( payload ) } |` ),
		'',
	].join( '\n' );
	files[ 'api.json' ] = JSON.stringify( { groups, signals, tools, state }, null, '\t' ) + '\n';
	const sidebar = [
		'  - [Index](/reference/README.md)',
		...groups.map( ( group ) => `  - [${ group.id }](/reference/${ fileOf( group ) })` ),
		'  - [Signals](/reference/signals.md)',
	].join( '\n' );
	return { files, sidebar };

}

const MARKS = [ '<!-- reference:start -->', '<!-- reference:end -->' ];

// docs/_sidebar.md with the reference links between the two marks.
export function withReferenceLinks( text, sidebar ) {

	const [ start, end ] = MARKS.map( ( mark ) => text.indexOf( mark ) );
	if ( start < 0 || end < start ) throw new Error( 'scripts/docs.mjs: docs/_sidebar.md has no reference marks' );
	return `${ text.slice( 0, start + MARKS[ 0 ].length ) }\n${ sidebar }\n${ text.slice( end ) }`;

}

// TYPES

const HEADER = '// Written by `npm run docs` from the code (scripts/docs.mjs). Do not edit.\n';
const quote = ( text ) => JSON.stringify( text );
const doc = ( text, indent ) => ( text ? `${ indent }/** ${ String( text ).replaceAll( '*/', '*\/' ).replaceAll( '\n', ' ' ) } */\n` : '' );

// The TypeScript type of one parameter, from its `type`.
function tsType( param ) {

	switch ( param.type ) {

		case 'number': return 'number';
		case 'boolean': return 'boolean';
		case 'enum': return ( param.options ?? [] ).map( quote ).join( ' | ' ) || 'string';
		case 'ids': return 'Array<number | string>';
		case 'file': return 'File | Blob | string | Uint8Array';
		case 'array': {

			const items = param.items ?? {};
			return `Array<${ items.type ? tsType( { type: items.type === 'integer' ? 'number' : items.type, options: items.enum, properties: items.properties } ) : 'unknown' }>`;

		}
		case 'object': {

			if ( ! param.properties ) return 'Record<string, unknown>';
			const fields = Object.entries( param.properties ).map( ( [ key, schema ] ) => `${ quote( key ) }?: ${ tsType( { type: schema.type === 'integer' ? 'number' : schema.type, options: schema.enum } ) }` );
			return `{ ${ fields.join( '; ' ) } }`;

		}

		default: return 'string';

	}

}

function argsType( entry, indent ) {

	if ( ! entry.params.length ) return 'Record<string, never>';
	const lines = entry.params.map( ( param ) => {

		const optional = param.optional || param.default !== undefined ? '?' : '';
		return `${ doc( param.description, indent + '\t' ) }${ indent }\t${ quote( param.name ) }${ optional }: ${ tsType( param ) };`;

	} );
	return `{\n${ lines.join( '\n' ) }\n${ indent }}`;

}

function commandLines( entries, indent ) {

	return entries.map( ( entry ) => `${ doc( `${ entry.label }. ${ entry.description }`, indent ) }${ indent }${ quote( entry.id ) }: ${ argsType( entry, indent ) };` ).join( '\n' );

}

function signalLines( signals, indent ) {

	return signals.map( ( { name, type, payload } ) => `${ doc( payload, indent ) }${ indent }${ quote( name ) }: ${ type };` ).join( '\n' );

}

// The types of the language that a @returns names. Any other name is a type
// of the package: types/operations.d.ts imports it from types/index.d.ts.
const BUILT_IN = new Set( [ 'Array', 'Record', 'Promise', 'File', 'Blob', 'Uint8Array', 'Partial', 'Readonly' ] );

function resultLines( entries, results, indent ) {

	return entries.map( ( entry ) => `${ doc( results[ entry.id ]?.description, indent ) }${ indent }${ quote( entry.id ) }: ${ results[ entry.id ]?.type ?? 'void' };` ).join( '\n' );

}

// The text of types/operations.d.ts.
export async function renderTypes() {

	const bonsai = await catalogSession();
	const catalog = bonsai.ops.describe();
	const coreSignals = new Set( Object.keys( ( await import( '../src/core/signals.js' ) ).SIGNALS ) );
	const signals = bonsai.signals.describe();
	bonsai.destroy();
	const results = coreResults();
	const unknown = Object.keys( results ).filter( ( id ) => ! catalog.some( ( entry ) => entry.id === id ) );
	if ( unknown.length ) throw new Error( `scripts/docs.mjs: @returns of operations that are not registered: ${ unknown.join( ', ' ) }` );
	const named = new Set( Object.values( results ).flatMap( ( result ) => result.type.match( /\b[A-Z]\w*\b/g ) ?? [] ).filter( ( name ) => ! BUILT_IN.has( name ) ) );

	return [
		HEADER,
		...( named.size ? [ `import type { ${ [ ...named ].sort().join( ', ' ) } } from './index.js';`, '' ] : [] ),
		'// The arguments of each built-in operation, by id. types/index.d.ts extends',
		'// these into Operations, which plugins add to.',
		'export interface CoreOperations {',
		commandLines( catalog, '\t' ),
		'}',
		'',
		'// What each built-in operation resolves with, by id: the @returns of its',
		'// execute(). types/index.d.ts extends these into Results.',
		'export interface CoreResults {',
		resultLines( catalog, results, '\t' ),
		'}',
		'',
		'// The core signals and their payloads.',
		'export interface CoreSignals {',
		signalLines( signals.filter( ( event ) => coreSignals.has( event.name ) ), '\t' ),
		'}',
		'',
	].join( '\n' );

}

if ( process.argv[ 1 ] && path.resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url ) ) {

	const { files, sidebar } = await renderReference();
	const folder = path.join( root, '../docs/reference' );
	fs.rmSync( folder, { recursive: true, force: true } );
	fs.mkdirSync( folder, { recursive: true } );
	for ( const [ name, text ] of Object.entries( files ) ) fs.writeFileSync( path.join( folder, name ), text );
	const sidebarPath = path.join( root, '../docs/_sidebar.md' );
	fs.writeFileSync( sidebarPath, withReferenceLinks( fs.readFileSync( sidebarPath, 'utf8' ).replaceAll( '\r\n', '\n' ), sidebar ) );
	fs.writeFileSync( path.join( root, 'types/operations.d.ts' ), await renderTypes() );
	console.log( `docs/reference/ (${ Object.keys( files ).length } files), docs/_sidebar.md and types/operations.d.ts written` );

}
