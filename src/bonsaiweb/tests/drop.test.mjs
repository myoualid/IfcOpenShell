// Drop in the shell: event handling, how a drop becomes a payload, the
// operation it runs, and handlers a plugin adds. No wasm, no browser: DOM
// targets, DataTransfer and the session are mocked.

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { collectDrop, enableDrop } from '../src/shell/drop.js';

// What a plugin gives in `drop.types`: a drag type and its parser.
const MARKER_TYPE = 'application/x-test-marker';
const parseMarker = ( text ) => ( { marker: JSON.parse( text ) } );

// A session with these plugins and this viewer adapter. `runs` holds the
// operations a drop ran.
function fakeSession( { plugins = [], api = null } = {} ) {

	const runs = [];
	return {
		runs,
		plugins: { all: () => plugins },
		tool: { Viewer: { api: () => api } },
		ops: { run: async ( id, args ) => runs.push( [ id, args ] ) },
		emit: () => {},
	};

}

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
	enableDrop( fakeSession(), target );
	for ( const evt of [ 'dragover', 'dragenter' ] ) {

		const ev = createEvent();
		target.listeners[ evt ]( ev );
		assert.equal( ev.prevented, true, `${ evt } must preventDefault` );

	}

} );

test( 'window handlers keep a stray drop from navigating the page', () => {

	enableDrop( fakeSession(), createTarget() );
	const over = createEvent();
	const drop = createEvent();
	window.listeners.dragover( over );
	window.listeners.drop( drop );
	assert.equal( over.prevented, true );
	assert.equal( drop.prevented, true );

} );

test( 'a file dragged over the window passes through the viewer canvas', () => {

	const canvas = { style: {} };
	const stop = enableDrop( fakeSession( { api: { canvas: () => canvas } } ), createTarget() );
	window.listeners.dragover( createEvent() );
	assert.equal( canvas.style.pointerEvents, 'none' );
	window.listeners.drop( createEvent() );
	assert.equal( canvas.style.pointerEvents, '' );
	stop();

} );

test( 'the function enable returns removes every listener', () => {

	const target = createTarget();
	target.removeEventListener = ( evt, fn ) => {

		if ( target.listeners[ evt ] === fn ) delete target.listeners[ evt ];

	};
	const stop = enableDrop( fakeSession(), target );
	stop();
	assert.deepEqual( Object.keys( target.listeners ), [] );
	assert.deepEqual( Object.keys( window.listeners ), [] );

} );

test( 'a handler a plugin adds can take the drop', async () => {

	const target = createTarget();
	const bonsai = fakeSession( { plugins: [ { drop: { handle: ( payload ) => payload.file?.name === 'mine.ifc' } } ] } );
	enableDrop( bonsai, target );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [ fakeFile( 'mine.ifc' ) ] } ) );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [ fakeFile( 'other.ifc' ) ] } ) );
	assert.deepEqual( bonsai.runs.map( ( [ id, args ] ) => [ id, args.source.name ] ), [ [ 'model.load', 'other.ifc' ] ] );

} );

test( 'a dropped file runs model.load, a project runs project.open', async () => {

	const target = createTarget();
	const bonsai = fakeSession();
	enableDrop( bonsai, target );
	const file = fakeFile( 'model.ifc' );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [ file ] } ) );
	await target.listeners.drop( createEvent( itemsTransfer( [ fileEntry( 'site.ifcfed', '{}' ) ] ) ) );
	assert.deepEqual( bonsai.runs[ 0 ], [ 'model.load', { source: file } ] );
	assert.equal( bonsai.runs[ 1 ][ 0 ], 'project.open' );
	assert.equal( bonsai.runs[ 1 ][ 1 ].label, 'site.ifcfed' );

} );

test( 'drop with nothing in it runs nothing', async () => {

	const target = createTarget();
	const bonsai = fakeSession();
	enableDrop( bonsai, target );
	await target.listeners.drop( createEvent( null ) );
	await target.listeners.drop( createEvent( { getData: () => '', items: [], files: [] } ) );
	assert.equal( bonsai.runs.length, 0 );

} );

// ---- collect

const collector = { collect: ( dataTransfer ) => collectDrop( dataTransfer, [ [ MARKER_TYPE, parseMarker ] ] ) };

test( 'a drag type of a plugin becomes its payload', async () => {

	const marker = JSON.stringify( { path: '/a/model.ifc', name: 'model.ifc' } );
	const payload = await collector.collect( {
		getData: ( type ) => ( type === MARKER_TYPE ? marker : '' ),
		items: [],
		files: [],
	} );
	assert.deepEqual( payload, { marker: { path: '/a/model.ifc', name: 'model.ifc' } } );

} );

test( 'a malformed marker falls back to the dropped file', async () => {

	const file = fakeFile( 'model.ifc' );
	const payload = await collector.collect( {
		getData: ( type ) => ( type === MARKER_TYPE ? '{not json' : '' ),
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
		fileEntry( 'a.ifc' ), fileEntry( 'b.ifcview' ), fileEntry( 'notes.txt' ), fileEntry( 'c.glb' ), fileEntry( 'd.zip' ),
	] ) );
	assert.deepEqual( payload.files.map( ( f ) => f.name ), [ 'a.ifc', 'b.ifcview', 'd.zip' ] );

} );

test( 'a folder with an .ifcfed becomes a project bag with relative paths', async () => {

	const payload = await collector.collect( itemsTransfer( [
		dirEntry( 'site', [ fileEntry( 'site.ifcfed', '{}' ), dirEntry( 'models', [ fileEntry( 'a.ifc' ) ] ) ] ),
	] ) );
	assert.equal( payload.label, 'site.ifcfed' );
	assert.deepEqual( payload.entries.map( ( e ) => e.path ), [ 'site/site.ifcfed', 'site/models/a.ifc' ] );
	assert.ok( payload.entries.every( ( e ) => e.bytes instanceof Uint8Array ) );

} );
