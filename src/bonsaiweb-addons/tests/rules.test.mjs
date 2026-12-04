// This file was generated with the assistance of an AI coding tool.

// The rules of the add-ons, checked from the source.
// The rules of the library are in tests/layers.test.mjs.
//
//   1. The folder of an add-on has the id of its plugin.
//   2. The entry of a plugin reaches no gui code: its ui is a lazy import
//      that only a shell makes.
//   3. An operation is a function of its arguments and of the session: it
//      reads no this.bonsai, touches no DOM, and imports nothing of src/.
//   4. A panel follows the state: it listens to no signal. No module keeps a
//      table of sessions.
//   5. Every operation describes itself, and runs on a fake session.
//   6. No old name is left, and every params.js is up to date.
//   7. One DOM helper: shared/dom.js gives h(), and the package gives
//      download(). No add-on writes its own.
//   8. No add-on catches the error of an IFC attribute read. A name the
//      entity lists (entity.attributes()) can be read; a name its class may
//      not have is read with tool.Element.get.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { GUI, code, isUi, rel, root, sources, texts, walk } from '../../bonsaiweb/tests/helpers/scan.mjs';
import { addonSession } from './session.mjs';

const { anything, fakeTools, testOperation } = await import( '@aeco-dev/bonsaiweb/testing' );

// The add-ons, as the core's scan helpers name them (from src/bonsaiweb).
const HERE = '../bonsaiweb-addons';
const inAddons = ( path ) => ! /\/(dist|tests)\//.test( path );
const entries = sources( HERE, ( path ) => /^\.\.\/bonsaiweb-addons\/[^/]+\/index\.js$/.test( path ) ).map( rel );
const read = ( file ) => code( readFileSync( file, 'utf8' ) );

test( 'the folder of an add-on has the id of its plugin', () => {

	// The id is the key of the plugin's state and the domain of its
	// operations: a folder with another name hides a wrong key.
	assert.ok( entries.length >= 5, `${ entries.length } add-ons` );
	const problems = [];
	for ( const entry of entries ) {

		const id = readFileSync( `${ root }/${ entry }`, 'utf8' ).match( /^\s+id: '([^']+)'/m )?.[ 1 ];
		if ( id !== entry.split( '/' )[ 2 ] ) problems.push( `${ entry }: id "${ id }"` );

	}

	assert.deepEqual( problems, [] );

} );

test( 'a plugin entry reaches no gui until its ui is imported', () => {

	for ( const entry of entries ) {

		const { files, bare } = walk( entry, { dynamic: false } );
		for ( const marker of [ ...GUI, '@aeco-dev/bonsaiweb/full' ] ) assert.equal( bare.has( marker ), false, `${ entry } → ${ marker }` );
		assert.deepEqual( files.filter( isUi ), [], entry );

	}

} );

test( 'an operation reads no this.bonsai, touches no DOM and imports nothing of src/', () => {

	const files = sources( HERE, ( path ) => inAddons( path ) && /\/(operations|index)\.js$/.test( path ) )
		.filter( ( file ) => /extends (Operation|\w+(Operation|Base))\b/.test( read( file ) ) );
	assert.ok( files.length >= 5, `${ files.length } operation files` );
	const problems = [];
	for ( const file of files ) {

		const text = read( file );
		const operations = file.endsWith( 'operations.js' );
		const rules = [ /this\.bonsai\b/, /from '[^']*\/src\//, /from '@aeco-dev\/(gui|layout)'/ ];
		// An index.js also holds setup(), which is page code.
		if ( operations ) rules.push( /(?<![\w/])document\.(?!js\b)/, /\bwindow\./, /localStorage/ );
		for ( const pattern of rules ) if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

	}

	assert.deepEqual( problems, [] );

} );

test( 'a panel follows the state, and no module keeps a table of sessions', () => {

	const problems = [];
	for ( const file of sources( HERE, ( path ) => inAddons( path ) && path.endsWith( '/ui.js' ) ) ) {

		if ( /\.signals\.on\(/.test( read( file ) ) ) problems.push( `${ rel( file ) }: a panel listens to a signal; watch the state` );

	}

	for ( const file of sources( HERE, ( path ) => inAddons( path ) && ! path.includes( '/library/core/' ) ) ) {

		if ( /new WeakMap\(/.test( read( file ) ) ) problems.push( `${ rel( file ) }: a WeakMap of sessions; keep the object in a tool of the plugin` );

	}

	assert.deepEqual( problems, [] );

} );

test( 'one DOM helper: no add-on writes its own h, el or download', () => {

	const problems = [];
	for ( const file of sources( HERE, ( path ) => inAddons( path ) && path !== `${ HERE }/shared/dom.js` ) ) {

		const match = read( file ).match( /^(export )?(function|const) (h|el|download)\b/m );
		if ( match ) problems.push( `${ rel( file ) }: ${ match[ 3 ] }(); import h from shared/dom.js, download from @aeco-dev/bonsaiweb` );

	}

	assert.deepEqual( problems, [] );

} );

test( 'no add-on catches the error of an IFC attribute read', () => {

	const problems = [];
	const guarded = /try \{\s*(?:return |[\w.]+ = )?[\w.]+(?:\.get\( |\.attributeType\( |\[ name \])[^;]*;\s*\} catch/;
	for ( const file of sources( HERE, inAddons ) ) {

		if ( guarded.test( read( file ) ) ) problems.push( `${ rel( file ) }: use tool.Element.get, or read a name the entity lists` );

	}

	assert.deepEqual( problems, [] );

} );

// Every add-on, in one session. An entry that is a function takes options.
const plugins = [];
for ( const entry of entries ) {

	const plugin = ( await import( `../../bonsaiweb/${ entry }` ) ).default;
	plugins.push( typeof plugin === 'function' ? plugin() : plugin );

}

test( 'every operation describes itself and each parameter, and labels are unique', () => {

	const bonsai = addonSession( plugins );
	const catalog = bonsai.ops.describe();
	const problems = [];
	const labels = new Map();
	for ( const entry of catalog ) {

		if ( ! entry.description ) problems.push( `${ entry.id }: no description` );
		for ( const param of entry.params ) if ( ! param.description ) problems.push( `${ entry.id }.${ param.name }: no description` );
		if ( labels.has( entry.label ) ) problems.push( `${ entry.id }: label "${ entry.label }" also on ${ labels.get( entry.label ) }` );
		labels.set( entry.label, entry.id );

	}

	assert.deepEqual( problems, [] );
	bonsai.destroy();

} );

test( 'every operation runs on a fake session', async () => {

	const sample = ( param ) => ( { string: 'x', number: 1, boolean: true, enum: param.options?.[ 0 ], ids: [ 1 ], color: '#ffffff', object: {}, file: 'x' } )[ param.type ] ?? 'x';
	const fakeSession = () => ( { tool: fakeTools( {}, { fallback: anything } ), state: anything(), context: anything(), ops: anything(), plugins: anything(), signals: anything() } );
	const bonsai = addonSession( plugins );
	const problems = [];
	for ( const [ id, OperationClass ] of bonsai.ops.registry ) {

		const args = Object.fromEntries( OperationClass.params.map( ( param ) => [ param.name, sample( param ) ] ) );
		try {

			await testOperation( OperationClass, args, fakeSession() );

		} catch ( error ) {

			// A read of something that the operation did not get.
			if ( error.cause instanceof TypeError || error.cause instanceof ReferenceError ) problems.push( `${ id }: ${ error.message }` );

		}

	}

	assert.deepEqual( problems, [] );
	bonsai.destroy();

} );

test( 'no old name is left in the app, and every params.js is up to date', () => {

	const gone = new RegExp( [
		/\btool\.(Ops|State|Events)\b/,
		/\bbonsai\??\.(on|once|off|emit|listens|addTool|shell|history|events)\b/,
		/\btool\.Files\b|\b(execute|poll)\(.*\bevents \}|['"`]file\.(open|save|clear|describe)\b/,
		/\bops\.(reversible|clearHistory)\(|\bhistory\.(add|clear)\(/,
		/^\t+(async )?(poll|execute)\(.*, bonsai \) \{$/,
		/\bactiveTool\b|\bcontext\.tools\b|\{ tool: '(fly|measure)/,
		/(\bstate|\bs|get\(\))\??\.(session|doc|context)\b|\bplugins\.(session|setSession|doc|setDoc)\(/,
		/\b(updateDoc|replaceDoc|blankDoc|readProject|writeProject|initIfcOpenShell)\b|\bstate\.setContext\(/,
		/extends Command\b|commands: typed\(|\bplugins\.api\(/,
	].map( ( pattern ) => pattern.source ).join( '|' ), 'm' );
	const problems = [];
	for ( const file of texts( [ HERE ] ) ) {

		const match = readFileSync( file, 'utf8' ).match( gone );
		if ( match ) problems.push( `${ rel( file ) }: ${ match[ 0 ] }` );

	}

	assert.deepEqual( problems, [] );
	execFileSync( process.execPath, [ 'scripts/params.mjs', '--check', HERE ], { cwd: root, stdio: 'pipe' } );

} );
