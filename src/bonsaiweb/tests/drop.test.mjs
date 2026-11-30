// bonsai.drop: event handling, how a drop becomes a payload, and handlers a
// plugin adds. No wasm, no browser: DOM targets and DataTransfer are mocked.

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { Drop } from '../src/services/drop.js';
import { DROPBOX_DRAG_TYPE, parseDropboxDrag } from '../addons/dropbox/const.js';

// A drop service of a session that has no viewer yet.
const newDrop = () => new Drop( { viewer: { api: null } } );

// ---- Helpers --------------------------------------------------------

function createTarget() {

	const listeners = {};
	const classes = new Set();
	return {
		listeners,
		classes,
		addEventListener( evt, fn ) {

			listeners[ evt ] = fn;

		},
		classList: {
			toggle( name, on ) {

				if ( on ) classes.add( name );
				else classes.delete( name );

			},
		},
	};

}

function createEvent( dataTransfer = null ) {

	const ev = { dataTransfer, prevented: false, stopped: false };
	ev.preventDefault = () => {

		ev.prevented = true;

	};

	ev.stopPropagation = () => {

		ev.stopped = true;

	};

	return ev;

}

function fakeFile( name, text = 'x' ) {

	const bytes = new TextEncoder().encode( text );
	return { name, size: bytes.length, arrayBuffer: async () => bytes.buffer };

}

function fileEntry( name, text ) {

	return { isFile: true, isDirectory: false, name, file: ( resolve ) => resolve( fakeFile( name, text ) ) };

}

function dirEntry( name, children ) {

	return {
		isFile: false,
		isDirectory: true,
		name,
		createReader() {

			let done = false;
			return {
				readEntries( resolve ) {

					const batch = done ? [] : children;
					done = true;
					resolve( batch );

				},
			};

		},
	};

}

function itemsTransfer( entries ) {

	return {
		getData: () => '',
		items: entries.map( ( entry ) => ( { webkitGetAsEntry: () => entry } ) ),
		files: [],
	};

}

let savedWindow;

beforeEach( () => {

	savedWindow = globalThis.window;
	const listeners = {};
	globalThis.window = {
		listeners,
		addEventListener( evt, fn ) {

			listeners[ evt ] = fn;

		},
		removeEventListener( evt, fn ) {

			if ( listeners[ evt ] === fn ) delete listeners[ evt ];

		},
	};

} );

afterEach( () => {

	if ( savedWindow === undefined ) delete globalThis.window;
	else globalThis.window = savedWindow;

} );

// ---- enable

test( 'dragover and dragenter prevent default so drop can fire', () => {

	const target = createTarget();
	newDrop().enable( target, () => {} );
	for ( const evt of [ 'dragover', 'dragenter' ] ) {

		const ev = createEvent();
		target.listeners[ evt ]( ev );
		assert.equal( ev.prevented, true, `${ evt } must preventDefault` );

	}

} );

test( 'window handlers keep a stray drop from navigating the page', () => {

	newDrop().enable( createTarget(), () => {} );
	const over = createEvent();
	const drop = createEvent();
	window.listeners.dragover( over );
	window.listeners.drop( drop );
	assert.equal( over.prevented, true );
	assert.equal( drop.prevented, true );

} );

test( 'the function enable returns removes every listener', () => {

	const target = createTarget();
	target.removeEventListener = ( evt, fn ) => {

		if ( target.listeners[ evt ] === fn ) delete target.listeners[ evt ];

	};
	const stop = newDrop().enable( target, () => {} );
	stop();
	assert.deepEqual( Object.keys( target.listeners ), [] );
	assert.deepEqual( Object.keys( window.listeners ), [] );

} );

test( 'a handler a plugin adds can take the drop', async () => {

	const target = createTarget();
	const drop = newDrop();
	const got = [];
	drop.handlers.push( ( payload ) => payload.file?.name === 'mine.ifc' );
	drop.enable( target, ( payload ) => got.push( payload ) );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [ fakeFile( 'mine.ifc' ) ] } ) );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [ fakeFile( 'other.ifc' ) ] } ) );
	assert.deepEqual( got.map( ( payload ) => payload.file.name ), [ 'other.ifc' ] );

} );

test( 'drop hands the collected file to the callback', async () => {

	const target = createTarget();
	const got = [];
	newDrop().enable( target, ( payload ) => got.push( payload ) );
	const file = fakeFile( 'model.ifc' );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [ file ] } ) );
	assert.deepEqual( got, [ { file } ] );

} );

test( 'drop with nothing in it does not call back', async () => {

	const target = createTarget();
	const got = [];
	newDrop().enable( target, ( payload ) => got.push( payload ) );
	await target.listeners.drop( createEvent( null ) );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [] } ) );
	assert.equal( got.length, 0 );

} );

// ---- collect

const collector = newDrop();
collector.types.set( DROPBOX_DRAG_TYPE, parseDropboxDrag );

test( 'a Dropbox marker becomes a dropbox payload', async () => {

	const marker = JSON.stringify( { path: '/a/model.ifc', name: 'model.ifc' } );
	const payload = await collector.collect( {
		getData: ( type ) => ( type === DROPBOX_DRAG_TYPE ? marker : '' ),
		items: [],
		files: [],
	} );
	assert.deepEqual( payload, { dropbox: { path: '/a/model.ifc', name: 'model.ifc' } } );

} );

test( 'a malformed Dropbox marker falls back to the dropped file', async () => {

	const file = fakeFile( 'model.ifc' );
	const payload = await collector.collect( {
		getData: ( type ) => ( type === DROPBOX_DRAG_TYPE ? '{not json' : '' ),
		items: [],
		files: [ file ],
	} );
	assert.deepEqual( payload, { file } );

} );

test( 'one walked file stays a single model drop', async () => {

	const payload = await collector.collect( itemsTransfer( [ fileEntry( 'a.ifc' ) ] ) );
	assert.equal( payload.file.name, 'a.ifc' );

} );

test( 'several files keep only the loadable formats', async () => {

	const payload = await collector.collect( itemsTransfer( [
		fileEntry( 'a.ifc' ), fileEntry( 'b.ifcview' ), fileEntry( 'notes.txt' ), fileEntry( 'c.glb' ),
	] ) );
	assert.deepEqual( payload.files.map( ( f ) => f.name ), [ 'a.ifc', 'b.ifcview', 'c.glb' ] );

} );

test( 'a folder with an .ifcfed becomes a project bag with relative paths', async () => {

	const payload = await collector.collect( itemsTransfer( [
		dirEntry( 'site', [ fileEntry( 'site.ifcfed', '{}' ), dirEntry( 'models', [ fileEntry( 'a.ifc' ) ] ) ] ),
	] ) );
	assert.equal( payload.label, 'site.ifcfed' );
	assert.deepEqual( payload.entries.map( ( e ) => e.path ), [ 'site/site.ifcfed', 'site/models/a.ifc' ] );
	assert.ok( payload.entries.every( ( e ) => e.bytes instanceof Uint8Array ) );

} );
