// This file was generated with the assistance of an AI coding tool.

// Plugins: what definePlugin accepts, what installing one gives the session,
// state saved in the project, working state per session, cleanup on destroy,
// and loading by URL.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai, Operation, definePlugin, loadPlugins } = await import( '../src/index.js' );

class Ping extends Operation {

	static id = 'ping.ping';
	static description = 'Answer pong.';
	static undoable = true;

	execute( args, { plugins } ) {

		plugins.setState( 'ping', ( state ) => ( { ...state, count: state.count + 1 } ) );
		return 'pong';

	}

}

function pingPlugin( log = [] ) {

	return definePlugin( {
		id: 'ping',
		name: 'Ping',
		operations: [ Ping ],
		signals: { pinged: '{ count }: a ping happened' },
		state: { version: 1, initial: { count: 0 } },
		drop: { types: [ [ 'application/x-ping', ( text ) => ( { ping: text } ) ] ], handle: ( payload ) => Boolean( payload.ping ) },
		setup( bonsai ) {

			log.push( 'setup' );
			const off = bonsai.signals.on( 'pinged', () => log.push( 'pinged' ) );
			return () => {

				off();
				log.push( 'cleanup' );

			};

		},
	} );

}

const session = ( plugins ) => new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins } );

test( 'definePlugin wants an object with a lower-case id', () => {

	assert.throws( () => definePlugin( null ), /object/ );
	assert.throws( () => definePlugin( { id: 'Ping' } ), /lower-case/ );
	assert.deepEqual( definePlugin( { id: 'ok' } ).operations, [] );

} );

test( 'a plugin gives operations, documented signals and drop handling, and runs setup', () => {

	const log = [];
	const bonsai = session( [ pingPlugin( log ) ] );
	assert.equal( bonsai.ops.describe().find( ( entry ) => entry.id === 'ping.ping' ).plugin, 'ping' );
	assert.ok( bonsai.signals.describe().some( ( entry ) => entry.name === 'pinged' && entry.payload ) );
	// The shell's drop reads the plugin's drop types and handler.
	const [ plugin ] = bonsai.plugins.all();
	assert.equal( plugin.drop.types[ 0 ][ 0 ], 'application/x-ping' );
	assert.equal( plugin.drop.handle( { ping: 'x' } ), true );
	assert.deepEqual( log, [ 'setup' ] );
	bonsai.signals.emit( 'pinged' );
	bonsai.destroy();
	bonsai.signals.emit( 'pinged' );
	assert.deepEqual( log, [ 'setup', 'pinged', 'cleanup' ] );

} );

test( 'a plugin state is in the document: saved, and undone with the command', async () => {

	const bonsai = session( [ pingPlugin() ] );
	assert.deepEqual( bonsai.plugins.state( 'ping' ), { count: 0 } );
	assert.equal( bonsai.state.get().plugins.ping, undefined, 'the initial state is not written' );
	bonsai.ops.run( 'ping.ping' );
	bonsai.ops.run( 'ping.ping' );
	assert.deepEqual( bonsai.state.get().plugins.ping, { count: 2, version: 1 } );
	await bonsai.ops.history.undo();
	assert.equal( bonsai.plugins.state( 'ping' ).count, 1 );
	bonsai.destroy();

} );

test( 'working state is per session', () => {

	const a = session( [ pingPlugin() ] );
	const b = session( [ pingPlugin() ] );
	const seen = [];
	b.context.subscribe( ( context ) => context.plugins.ping, ( value ) => seen.push( value ) );
	a.plugins.setContext( 'ping', { active: 7 } );
	a.plugins.setContext( 'ping', ( { active } ) => ( { active: active + 1 } ) );
	assert.equal( a.plugins.context( 'ping' ).active, 8 );
	assert.equal( b.plugins.context( 'ping' ).active, undefined );
	assert.deepEqual( seen, [], 'the other session is not told' );
	a.destroy();
	b.destroy();

} );

test( 'a plugin may not use a built-in domain or come twice; a failing setup is reported', () => {

	assert.throws( () => session( [ definePlugin( { id: 'view' } ) ] ), /domain of built-in operations/ );
	assert.throws( () => session( [ pingPlugin(), pingPlugin() ] ), /twice/ );
	const bonsai = session( [ definePlugin( { id: 'broken', setup() {

		throw new Error( 'nope' );

	} } ) ] );
	assert.deepEqual( bonsai.plugins.list().map( ( entry ) => [ entry.id, entry.error ] ), [ [ 'broken', 'nope' ] ] );
	assert.deepEqual( bonsai.plugins.all(), [] );
	bonsai.destroy();

} );

test( 'the operations of a plugin are in its domain: its id in camelCase', () => {

	class Stray extends Operation {

		static id = 'other.thing';
		execute() {}

	}

	class Greet extends Operation {

		static id = 'helloThere.greet';
		execute() {}

	}

	const bonsai = session( [ definePlugin( { id: 'stray', operations: [ Stray ] } ), definePlugin( { id: 'hello-there', operations: [ Greet ] } ) ] );
	assert.deepEqual( bonsai.plugins.list().map( ( entry ) => [ entry.id, entry.error ] ), [ [ 'stray', 'the operation "other.thing" is not in the domain stray' ], [ 'hello-there', null ] ] );
	assert.ok( bonsai.ops.has( 'helloThere.greet' ) );
	bonsai.destroy();

} );

test( 'loadPlugins imports each URL\'s default export and leaves out what fails', async () => {

	const base = pathToFileURL( `${ process.cwd() }/` ).href;
	const plugins = await loadPlugins( [ 'legacy/tests/helpers/plugin.js', 'missing/plugin.js', pingPlugin() ], { base } );
	assert.deepEqual( plugins.map( ( plugin ) => plugin.id ), [ 'from-file', 'ping' ] );

} );

test( 'a plugin installs after those it requires, gives its tools, and is left out when one is missing', async () => {

	const { Bonsai, definePlugin } = await import( '../src/index.js' );
	const order = [];
	class Base {

		static greet( name ) {

			return `hello ${ name }`;

		}

	}

	const base = definePlugin( { id: 'base', tools: { Base }, setup: () => void order.push( 'base' ) } );
	const user = definePlugin( { id: 'user', requires: [ 'base' ], setup: ( bonsai ) => void order.push( bonsai.tool.Base.greet( 'user' ) ) } );
	const orphan = definePlugin( { id: 'orphan', requires: [ 'absent' ] } );
	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ user, orphan, base ] } );
	try {

		assert.deepEqual( order, [ 'base', 'hello user' ] );
		assert.equal( bonsai.plugins.has( 'absent' ), false );
		assert.equal( bonsai.plugins.has( 'orphan' ), false );
		assert.match( bonsai.plugins.list().find( ( plugin ) => plugin.id === 'orphan' ).error, /needs absent/ );
		assert.equal( bonsai.plugins.has( 'user' ), true );

	} finally {

		bonsai.destroy();

	}

} );
