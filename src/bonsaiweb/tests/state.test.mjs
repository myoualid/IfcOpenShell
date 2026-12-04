// This file was generated with the assistance of an AI coding tool.

// bonsai.state: a change copies what it touches and shares the rest, so a
// change costs the same in a project with many hidden elements.

import assert from 'node:assert/strict';
import test from 'node:test';
import { produce } from '../src/core/draft.js';
import { isolateObjects, keepModels, setObjectsColor, setObjectsVisible, State } from '../src/core/state.js';

const guids = ( count ) => Array.from( { length: count }, ( _, index ) => `guid-${ String( index ).padStart( 6, '0' ) }` );

test( 'a change shares what it did not touch with the previous state', () => {

	const state = new State();
	state.update( ( draft ) => { draft.objects.a = { base: 'shown', except: [ 'x' ], colors: {} }; } );
	const before = state.get();
	assert.equal( state.update( ( draft ) => { draft.render.background = '#ffffff'; } ), true );
	const after = state.get();
	assert.notEqual( after, before );
	assert.equal( before.render.background, null, 'the previous state is a snapshot' );
	assert.equal( after.objects, before.objects );
	assert.equal( after.project, before.project );
	assert.equal( after.views, before.views );

} );

test( 'a recipe that changes nothing leaves the state and its revision', () => {

	const state = new State();
	state.update( ( draft ) => { draft.objects.a = { base: 'shown', except: [ 'x', 'y' ], colors: { '#ff0000': [ 'x' ] } }; } );
	const before = state.get();
	const revision = state.revision;
	const nothing = [
		() => {},
		( draft ) => { draft.render.background = null; },
		// The same data in a new array is no change.
		( draft ) => { draft.objects.a.except = [ 'x', 'y' ]; },
		( draft ) => setObjectsVisible( draft, new Map( [ [ 'a', [ 'x' ] ] ] ), false ),
		( draft ) => setObjectsColor( draft, new Map( [ [ 'a', [ 'x' ] ] ] ), '#ff0000' ),
		( draft ) => { delete draft.objects.none; },
		( draft ) => structuredClone( before ),
		( draft ) => draft,
	];
	for ( const recipe of nothing ) assert.equal( state.update( recipe ), false, String( recipe ) );
	assert.equal( state.get(), before );
	assert.equal( state.revision, revision );

} );

test( 'a draft reads and writes as the value does', () => {

	const base = { list: [ 3, 1, 2 ], map: { a: { n: 1 }, b: { n: 2 } }, text: 'x' };
	const next = produce( base, ( draft ) => {

		assert.equal( Array.isArray( draft.list ), true );
		assert.deepEqual( Object.keys( draft.map ), [ 'a', 'b' ] );
		assert.equal( 'a' in draft.map, true );
		assert.equal( JSON.stringify( draft.map ), '{"a":{"n":1},"b":{"n":2}}' );
		draft.list.push( 0 );
		draft.list.sort();
		draft.list.splice( 1, 1 );
		draft.map.c = { n: draft.map.a.n + draft.map.b.n };
		// A part moved to another key, and one made from drafts.
		draft.moved = draft.map.b;
		draft.pair = [ draft.map.a, { inner: draft.map.c } ];
		delete draft.map.b;
		for ( const entry of Object.values( draft.map ) ) entry.seen = true;

	} );
	assert.deepEqual( next, {
		list: [ 0, 2, 3 ],
		map: { a: { n: 1, seen: true }, c: { n: 3, seen: true } },
		text: 'x',
		moved: { n: 2 },
		pair: [ { n: 1, seen: true }, { inner: { n: 3, seen: true } } ],
	} );
	assert.deepEqual( base, { list: [ 3, 1, 2 ], map: { a: { n: 1 }, b: { n: 2 } }, text: 'x' }, 'the base did not change' );
	// No draft is left in the result.
	assert.doesNotThrow( () => structuredClone( next ) );

} );

test( 'undo keeps the models loaded since, and shares the rest', () => {

	const state = new State();
	state.update( ( draft ) => {

		draft.project.models.push( { id: 'a', path: 'a.ifc' } );
		draft.objects.a = { base: 'shown', except: [], colors: {} };

	} );
	const target = state.get();
	state.update( ( draft ) => {

		draft.project.models.push( { id: 'b', path: 'b.ifc' } );
		draft.objects.b = { base: 'hidden', except: [], colors: {} };
		draft.render.background = '#000000';

	} );
	const kept = keepModels( target, state.get() );
	assert.deepEqual( kept.project.models.map( ( model ) => model.id ), [ 'a', 'b' ] );
	assert.deepEqual( Object.keys( kept.objects ), [ 'a' ] );
	assert.equal( kept.render, target.render );
	assert.equal( kept.project.models[ 0 ], target.project.models[ 0 ] );

} );

test( 'a change costs the same when 100,000 elements are hidden', () => {

	const state = new State();
	const many = guids( 100_000 );
	state.update( ( draft ) => {

		setObjectsVisible( draft, new Map( [ [ 'a', many ] ] ), false );
		isolateObjects( draft, [ 'b' ], new Map( [ [ 'b', many ] ] ) );
		setObjectsColor( draft, new Map( [ [ 'a', many ] ] ), '#ff0000' );

	} );
	assert.equal( state.get().objects.a.except.length, 100_000 );
	const before = state.get();

	// 200 changes of another part: with a copy of the whole state for each,
	// this takes seconds.
	const start = performance.now();
	for ( let index = 0; index < 200; index ++ ) state.update( ( draft ) => { draft.render.background = `#0000${ String( index % 100 ).padStart( 2, '0' ) }`; } );
	const elapsed = performance.now() - start;
	assert.equal( state.get().objects, before.objects, 'the hidden elements are not copied' );
	assert.ok( elapsed < 200, `200 changes took ${ elapsed.toFixed( 0 ) }ms` );

	// A change of one model leaves the other model's list as it is.
	state.update( ( draft ) => setObjectsVisible( draft, new Map( [ [ 'a', [ 'guid-000001' ] ] ] ), true ) );
	assert.equal( state.get().objects.b, before.objects.b );
	assert.equal( state.get().objects.a.except.length, 99_999 );

} );
