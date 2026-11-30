// This file was generated with the assistance of an AI coding tool.

// Plugins: what definePlugin accepts, what installing one gives the session,
// state saved in the project, working state per session, cleanup on destroy,
// and loading by URL.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai, Command, definePlugin, loadPlugins } = await import( '../src/index.js' );

class Ping extends Command {

	static id = 'ping.ping';
	static description = 'Answer pong.';
	static undoable = true;

	execute() {

		this.bonsai.plugins.setState( 'ping', ( state ) => ( { ...state, count: state.count + 1 } ) );
		return 'pong';

	}

}

function pingPlugin( log = [] ) {

	return definePlugin( {
		id: 'ping',
		name: 'Ping',
		commands: [ Ping ],
		events: { pinged: '{ count }: a ping happened' },
		state: { version: 1, initial: { count: 0 } },
		drop: { types: [ [ 'application/x-ping', ( text ) => ( { ping: text } ) ] ], handle: ( payload ) => Boolean( payload.ping ) },
		setup( bonsai ) {

			log.push( 'setup' );
			const off = bonsai.on( 'pinged', () => log.push( 'pinged' ) );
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
	assert.deepEqual( definePlugin( { id: 'ok' } ).commands, [] );

} );

test( 'a plugin gives commands, documented events and drop handling, and runs setup', () => {

	const log = [];
	const bonsai = session( [ pingPlugin( log ) ] );
	assert.equal( bonsai.commands.describe().find( ( entry ) => entry.id === 'ping.ping' ).module, 'ping' );
	assert.ok( bonsai.events.describe().some( ( entry ) => entry.name === 'pinged' && entry.payload ) );
	assert.equal( bonsai.drop.types.has( 'application/x-ping' ), true );
	assert.equal( bonsai.drop.handlers[ 0 ]( { ping: 'x' } ), true );
	assert.deepEqual( log, [ 'setup' ] );
	bonsai.emit( 'pinged' );
	bonsai.destroy();
	bonsai.emit( 'pinged' );
	assert.deepEqual( log, [ 'setup', 'pinged', 'cleanup' ] );

} );

test( 'a plugin state is in the document: saved, and undone with the command', () => {

	const bonsai = session( [ pingPlugin() ] );
	assert.deepEqual( bonsai.plugins.state( 'ping' ), { count: 0 } );
	assert.equal( bonsai.state.get().doc.plugins.ping, undefined, 'the initial state is not written' );
	bonsai.run( 'ping.ping' );
	bonsai.run( 'ping.ping' );
	assert.deepEqual( bonsai.state.get().doc.plugins.ping, { count: 2, version: 1 } );
	bonsai.undo();
	assert.equal( bonsai.plugins.state( 'ping' ).count, 1 );
	bonsai.destroy();

} );

test( 'working state is per session', () => {

	const a = session( [ pingPlugin() ] );
	const b = session( [ pingPlugin() ] );
	a.plugins.runtime( 'ping' ).active = 7;
	assert.equal( b.plugins.runtime( 'ping' ).active, undefined );
	a.destroy();
	b.destroy();

} );

test( 'a plugin may not reuse a module id or come twice; a failing setup is reported', () => {

	assert.throws( () => session( [ definePlugin( { id: 'viewer' } ) ] ), /module id/ );
	assert.throws( () => session( [ pingPlugin(), pingPlugin() ] ), /twice/ );
	const bonsai = session( [ definePlugin( { id: 'broken', setup() {

		throw new Error( 'nope' );

	} } ) ] );
	assert.deepEqual( bonsai.plugins.list().map( ( entry ) => [ entry.id, entry.error ] ), [ [ 'broken', 'nope' ] ] );
	assert.deepEqual( bonsai.plugins.all(), [] );
	bonsai.destroy();

} );

test( 'loadPlugins imports each URL\'s default export and leaves out what fails', async () => {

	const base = pathToFileURL( `${ process.cwd() }/` ).href;
	const plugins = await loadPlugins( [ 'addons/profiler/index.js', 'missing/plugin.js', pingPlugin() ], { base } );
	assert.deepEqual( plugins.map( ( plugin ) => plugin.id ), [ 'profiler', 'ping' ] );

} );
