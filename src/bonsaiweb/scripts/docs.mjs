// This file was generated with the assistance of an AI coding tool.
//
// Writes docs/reference.md: every command and event, from the code. The
// commands describe themselves (src/core/commands.js), so this file is
// never edited by hand.
//
//   npm run docs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

const cell = ( text ) => String( text ?? '' ).replaceAll( '|', '\\|' ).replaceAll( '\n', ' ' );

function typeOf( param ) {

	if ( param.type === 'enum' ) return `one of ${ ( param.options ?? [] ).map( ( option ) => `\`${ option }\`` ).join( ', ' ) }`;
	if ( param.type === 'object' && param.properties ) return `object { ${ Object.keys( param.properties ).join( ', ' ) } }`;
	return param.type;

}

function commandSection( entry ) {

	const flags = [ entry.kind, entry.undoable ? 'undoable' : null ].filter( Boolean ).join( ', ' );
	const lines = [ `#### \`${ entry.id }\``, '', `${ entry.label } (${ flags }). ${ entry.description }`, '' ];
	if ( entry.params.length ) {

		lines.push( '| Argument | Type | |', '| --- | --- | --- |' );
		for ( const param of entry.params ) {

			const optional = param.optional || param.default !== undefined ? ' (optional)' : '';
			lines.push( `| \`${ param.name }\`${ optional } | ${ cell( typeOf( param ) ) } | ${ cell( param.description ) } |` );

		}

		lines.push( '' );

	}

	return lines.join( '\n' );

}

// A session with every built-in module, the built-in plugins and the add-ons
// of this repository, on a fake page: the catalog is all it is used for.
async function catalogSession() {

	const { fakeElement, fakeViewer, installDom } = await import( '../tests/helpers/fake.mjs' );
	installDom();
	const { Bonsai } = await import( '../src/index.js' );
	const { default: dropbox } = await import( '../addons/dropbox/index.js' );
	const { default: profiler } = await import( '../addons/profiler/index.js' );
	const addons = [];
	for ( const name of [ 'planning', 'costing', 'review', 'library' ] ) addons.push( ( await import( `../addons/${ name }/index.js` ) ).default );
	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ dropbox(), profiler, ...addons ] } );

}

export async function renderReference() {

	const bonsai = await catalogSession();
	const groups = new Map();
	for ( const entry of bonsai.commands.describe() ) {

		const id = entry.module ?? 'other';
		if ( ! groups.has( id ) ) groups.set( id, [] );
		groups.get( id ).push( entry );

	}

	const out = [
		'# Command and event reference',
		'',
		'Written by `npm run docs` from the code. Do not edit it by hand: change the `description` and `params` of a command, or the event list (`src/core/events.js`, a plugin\'s `events`), and run it again.',
		'',
		'`bonsai.commands.describe()` gives the same list as data, and `bonsai.commands.tools()` gives it as tools for an agent (JSON Schema). Run one with `bonsai.run( id, { …named arguments } )`.',
		'',
		'## Built-in modules',
		'',
	];
	const section = ( title, id, description ) => {

		out.push( `### ${ title } (\`${ id }\`)`, '', description, '' );
		const entries = groups.get( id ) ?? [];
		if ( ! entries.length ) out.push( 'No commands.', '' );
		for ( const entry of entries ) out.push( commandSection( entry ) );

	};

	for ( const module of bonsai.modules ) section( module.name, module.id, module.description );
	out.push( '## Plugins', '', 'The plugins of this repository (`addons/`). A page lists the ones it wants in `options.plugins`.', '' );
	for ( const plugin of bonsai.plugins.list() ) section( plugin.name, plugin.id, plugin.description );

	out.push( '## Events', '', 'Subscribe with `bonsai.on( name, fn )`, which returns the function that unsubscribes. State is read with `bonsai.state.subscribe( selector, fn )` instead.', '', '| Event | Payload |', '| --- | --- |' );
	for ( const { name, payload } of bonsai.events.describe() ) out.push( `| \`${ name }\` | ${ cell( payload ) } |` );
	bonsai.destroy();
	return out.join( '\n' ) + '\n';

}

if ( process.argv[ 1 ] && path.resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url ) ) {

	fs.writeFileSync( path.join( root, 'docs/reference.md' ), await renderReference() );
	console.log( 'docs/reference.md written' );

}
