// This file was generated with the assistance of an AI coding tool.
//
// Moving a part of a stretchy thing by hand: each built item knows its recipe
// part, a move is kept in the recipe as an offset, and the sliders rebuild
// the part where the hand put it.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { LibraryDocument } from '../library/core/index.js';

const WHEEL = { parameters: { r: { type: 'length', default: 0.5 } }, items: [ { kind: 'cylinder', radius: '=r', height: 0.2 } ] };

// A cart: a loose box, a jib turned 90° about z (two beams and a hook part
// of its own), and a wheel component with an item of its own.
const CART = {
	parameters: { length: { type: 'length', default: 2, min: 1, max: 6 } },
	items: [ { kind: 'box', size: '=[length, 1, 0.5]' } ],
	parts: [
		{ name: 'jib', placement: [ { translate: [ 0, 0, 1 ] }, { rotate: { axis: [ 0, 0, 1 ], angle: 90 } } ], items: [
			{ kind: 'box', size: '=[length, 0.2, 0.2]' },
			{ kind: 'box', min: [ 0, 0, 0.4 ], size: '=[length, 0.2, 0.2]' },
		], parts: [ { name: 'hook', items: [ { kind: 'block', at: '=[length, 0, -0.5]', size: [ 0.1, 0.1, 0.3 ] } ] } ] },
		{ name: 'wheel', component: WHEEL, with: { r: 0.3 } },
	],
};

const origin = ( item ) => item.position.origin;
const near = ( a, b ) => a.length === b.length && a.every( ( v, i ) => Math.abs( v - b[ i ] ) < 1e-6 );
const plus = ( p, axis, d ) => p.map( ( v, i ) => i === axis ? v + d : v );

async function cart() {

	const doc = await LibraryDocument.create( { name: 'Test library' } );
	const type = await doc.run( 'type.create', { ifcClass: 'IfcBuildingElementProxyType', name: 'Cart' } );
	await doc.run( 'parametric.set', { type: type.id, definition: CART } );
	const items = async () => ( await doc.run( 'geometry.describe', { type: type.id } ) )[ 0 ].items;
	const definition = async () => ( await doc.run( 'parametric.get', { type: type.id } ) ).definition;
	return { doc, type, items, definition };

}

test( 'each built item knows the recipe part a hand moves it with', async () => {

	const { doc, type, items } = await cart();
	const parts = await doc.run( 'parametric.parts', { type: type.id } );
	assert.deepEqual( parts.map( ( p ) => p.item ), ( await items() ).map( ( i ) => i.id ) );
	assert.deepEqual( parts.map( ( p ) => p.part ), [ 'definition.items[0]', 'definition.parts[0]', 'definition.parts[0]', 'definition.parts[0].parts[0]', 'definition.parts[1]' ] );
	assert.deepEqual( parts.map( ( p ) => p.name ), [ null, 'jib', 'jib', 'hook', 'wheel' ], 'items inside a component move with the component' );

} );

test( 'a moved part keeps its move through the sliders', async () => {

	const { doc, type, items, definition } = await cart();
	const before = await items();
	// One metre along the thing's own x: the jib, its beams and its hook.
	await doc.run( 'parametric.move', { type: type.id, part: 'definition.parts[0]', translate: [ 1, 0, 0 ] } );
	const moved = await items();
	assert.ok( near( origin( moved[ 0 ] ), origin( before[ 0 ] ) ), 'the box stays' );
	for ( const i of [ 1, 2, 3 ] ) assert.ok( near( origin( moved[ i ] ), plus( origin( before[ i ] ), 0, 1 ) ), `item ${ i } moved` );
	assert.deepEqual( ( await definition() ).parts[ 0 ].offset, [ 1, 0, 0 ] );

	// A slider rebuilds the jib longer (along the thing's y), still a metre over.
	await doc.run( 'parametric.regenerate', { type: type.id, values: { length: 4 } } );
	const longer = await items();
	assert.ok( near( origin( longer[ 1 ] ), plus( origin( moved[ 1 ] ), 1, 1 ) ), 'the longer jib grows from where it was put' );

	// The hook sits in the turned jib: a metre along the thing's x is along the jib's -y.
	const hook = origin( longer[ 3 ] );
	await doc.run( 'parametric.move', { type: type.id, part: 'definition.parts[0].parts[0]', translate: [ 1, 0, 0 ] } );
	assert.ok( near( origin( ( await items() )[ 3 ] ), plus( hook, 0, 1 ) ) );
	assert.ok( near( ( await definition() ).parts[ 0 ].parts[ 0 ].offset, [ 0, - 1, 0 ] ), 'kept in the parent axes of the hook' );

	// Moving back removes the offset: the part is as the recipe made it.
	await doc.run( 'parametric.move', { type: type.id, part: 'definition.parts[0]', translate: [ - 1, 0, 0 ] } );
	assert.equal( ( await definition() ).parts[ 0 ].offset, undefined );

} );

test( 'a loose item and a component move too, and undo puts them back', async () => {

	const { doc, type, items } = await cart();
	const before = await items();
	await doc.run( 'parametric.move', { type: type.id, part: 'definition.items[0]', translate: [ 0, 0, 2 ] } );
	await doc.run( 'parametric.move', { type: type.id, part: 'definition.parts[1]', translate: [ 0.5, 0, 0 ] } );
	const moved = await items();
	assert.ok( near( origin( moved[ 0 ] ), plus( origin( before[ 0 ] ), 2, 2 ) ) );
	assert.ok( near( origin( moved[ 4 ] ), plus( origin( before[ 4 ] ), 0, 0.5 ) ) );
	await doc.undo();
	await doc.undo();
	assert.deepEqual( ( await items() ).map( origin ), before.map( origin ) );
	await assert.rejects( doc.run( 'parametric.move', { type: type.id, part: 'definition.parts[7]', translate: [ 1, 0, 0 ] } ), /not a part/ );

} );

test( 'stretching a part finds the slider that grows it, and lands where the hand let go', async () => {

	const { doc, type, definition } = await cart();
	// The jib is turned 90°: its length runs along the thing's y. Pull its far end a metre.
	const result = await doc.run( 'parametric.stretch', { type: type.id, part: 'definition.parts[0]', axis: 1, side: 1, delta: 1 } );
	assert.equal( result.parameter, 'length' );
	assert.ok( Math.abs( result.value - 3 ) < 1e-6, `length ${ result.value }` );
	assert.equal( ( await doc.run( 'parametric.get', { type: type.id } ) ).values.length, result.value );
	assert.deepEqual( await definition(), CART, 'the recipe is unchanged: only the slider moved' );

	// Past the slider's end, it stops at the end.
	const far = await doc.run( 'parametric.stretch', { type: type.id, part: 'definition.parts[0]', axis: 1, side: 1, delta: 50 } );
	assert.equal( far.value, 6 );
	// Nothing makes the jib wider.
	await assert.rejects( doc.run( 'parametric.stretch', { type: type.id, part: 'definition.parts[0]', axis: 0, side: 1, delta: 1 } ), /does not stretch/ );

} );

test( 'a hand-made box stretches one face, the other stays', async () => {

	const doc = await LibraryDocument.create( { name: 'Test library' } );
	const type = await doc.run( 'type.create', { ifcClass: 'IfcBuildingElementProxyType', name: 'Box' } );
	const box = await doc.run( 'item.add', { type: type.id, kind: 'box', size: [ 2, 1, 1 ] } );
	const read = async () => ( await doc.run( 'geometry.describe', { type: type.id } ) )[ 0 ].items[ 0 ];
	const before = await read();
	const xdim = async () => ( await doc.run( 'profile.describe', { profile: ( await read() ).profile.id } ) ).parameters.XDim;
	// Pull the left face 0.5 further left: 0.5 wider, centre 0.25 to the left.
	await doc.run( 'item.stretch', { item: box.id, axis: 0, side: - 1, delta: - 0.5 } );
	assert.equal( await xdim(), 2.5 );
	assert.ok( near( origin( await read() ), plus( origin( before ), 0, - 0.25 ) ) );
	// Push the bottom up 0.25: the top stays at 1.
	await doc.run( 'item.stretch', { item: box.id, axis: 2, side: - 1, delta: 0.25 } );
	const after = await read();
	assert.equal( after.depth, 0.75 );
	assert.ok( Math.abs( origin( after )[ 2 ] + after.depth - 1 ) < 1e-9 );
	await assert.rejects( doc.run( 'item.stretch', { item: box.id, axis: 2, side: 1, delta: - 5 } ), /smaller/ );

} );

test( 'only the faces that stretch get a handle', async () => {

	const { doc, type } = await cart();
	// The turned jib grows along y only, by its length; the wheel's size is fixed by its component call.
	const jib = await doc.run( 'parametric.stretchable', { type: type.id, part: 'definition.parts[0]' } );
	assert.ok( jib.length > 0 && jib.every( ( f ) => f.axis === 1 && f.parameter === 'length' ), JSON.stringify( jib ) );
	assert.ok( jib.some( ( f ) => f.side === 1 ) );
	assert.deepEqual( await doc.run( 'parametric.stretchable', { type: type.id, part: 'definition.parts[1]' } ), [] );

	const box = await doc.run( 'item.add', { type: type.id, kind: 'box', size: [ 1, 1, 1 ] } );
	assert.equal( ( await doc.run( 'item.stretchable', { item: box.id } ) ).length, 6 );
	const drum = await doc.run( 'item.add', { type: type.id, kind: 'cylinder', radius: 0.5, height: 1 } );
	assert.deepEqual( await doc.run( 'item.stretchable', { item: drum.id } ), [] );

} );

test( 'reshaping one item never changes another that shared its profile', async () => {

	const doc = await LibraryDocument.create( { name: 'Test library' } );
	const type = await doc.run( 'type.create', { ifcClass: 'IfcBuildingElementProxyType', name: 'Pair' } );
	const a = await doc.run( 'item.add', { type: type.id, kind: 'box', size: [ 1, 1, 1 ] } );
	const b = await doc.run( 'item.copy', { type: type.id, item: a.id, offset: [ 2, 0, 0 ] } );
	const profileOf = async ( id ) => ( await doc.run( 'geometry.describe', { type: type.id } ) )[ 0 ].items.find( ( i ) => i.id === id ).profile.id;
	const describe = async ( id ) => doc.run( 'profile.describe', { profile: await profileOf( id ) } );
	const shared = await profileOf( a.id ) === await profileOf( b.id );

	// Sizes: a wider rectangle for a only.
	await doc.run( 'item.reshape', { item: a.id, values: { XDim: 3 } } );
	assert.equal( ( await describe( a.id ) ).parameters.XDim, 3 );
	assert.equal( ( await describe( b.id ) ).parameters.XDim, 1, `b kept its size (shared before: ${ shared })` );

	// Corners: a becomes a free shape (a triangle); b is still a rectangle.
	await doc.run( 'item.reshape', { item: a.id, points: [ [ 0, 0 ], [ 2, 0 ], [ 0, 1 ] ] } );
	const free = await describe( a.id );
	assert.equal( free.type, 'IfcArbitraryClosedProfileDef' );
	assert.equal( free.outline.outer.length >= 3, true );
	assert.equal( ( await describe( b.id ) ).type, 'IfcRectangleProfileDef' );
	// A free shape not shared is edited in place.
	await doc.run( 'item.reshape', { item: a.id, points: [ [ 0, 0 ], [ 3, 0 ], [ 3, 1 ], [ 0, 1 ] ] } );
	assert.equal( await profileOf( a.id ), free.id );

} );

test( 'a recipe corner moves by its numbers, or by the slider it is tied to', async () => {

	const doc = await LibraryDocument.create( { name: 'Test library' } );
	const type = await doc.run( 'type.create', { ifcClass: 'IfcBuildingElementProxyType', name: 'Sign' } );
	await doc.run( 'parametric.set', { type: type.id, definition: {
		parameters: { width: { type: 'length', default: 2, min: 0.5, max: 5 } },
		items: [
			{ kind: 'box', size: '=[width, 0.2, 1]' },
			{ kind: 'prism', points: [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ] ], height: 0.1, z: 1 },
		],
	} } );
	const [ board, flag ] = ( await doc.run( 'parametric.parts', { type: type.id } ) ).map( ( p ) => p.item );

	// The board's corners are tied to the width: dragging its right corner 1 further right makes it 3 wide.
	const tied = await doc.run( 'parametric.reshape', { type: type.id, item: board, corner: 1, to: [ 3, 0, 0 ] } );
	assert.ok( Math.abs( tied.parameters.width - 3 ) < 1e-6, JSON.stringify( tied ) );

	// The flag is drawn with plain numbers: the corner takes the new ones, the recipe keeps them.
	const [ , flagNow ] = ( await doc.run( 'parametric.parts', { type: type.id } ) ).map( ( p ) => p.item );
	assert.notEqual( flagNow, flag, 'a rebuild made new items' );
	const written = await doc.run( 'parametric.reshape', { type: type.id, item: flagNow, corner: 1, to: [ 2, 0, 1 ] } );
	assert.equal( written.written, true );
	const { definition, values } = await doc.run( 'parametric.get', { type: type.id } );
	assert.deepEqual( definition.items[ 1 ].points, [ [ 0, 0 ], [ 2, 0 ], [ 0, 1 ] ] );
	assert.equal( values.width, tied.parameters.width, 'the slider kept its value' );
	// A new corner goes in after the one dragged.
	const [ , flagAgain ] = ( await doc.run( 'parametric.parts', { type: type.id } ) ).map( ( p ) => p.item );
	await doc.run( 'parametric.reshape', { type: type.id, item: flagAgain, corner: 1, to: [ 1, 1, 1 ], insert: true } );
	assert.deepEqual( ( await doc.run( 'parametric.get', { type: type.id } ) ).definition.items[ 1 ].points, [ [ 0, 0 ], [ 2, 0 ], [ 1, 1 ], [ 0, 1 ] ] );

} );

test( 'what holds a part: its formulas, the sliders behind them, the parts that follow the same', async () => {

	const { doc, type } = await cart();
	const jib = await doc.run( 'parametric.constraints', { type: type.id, part: 'definition.parts[0]' } );
	assert.equal( jib.name, 'jib' );
	assert.deepEqual( jib.sliders, [ 'length' ] );
	const size = jib.formulas.find( ( f ) => f.field === 'items[0].size' );
	assert.deepEqual( size, { field: 'items[0].size', kind: 'size', expression: '=[length, 0.2, 0.2]', reads: [ 'length' ], sliders: [ 'length' ] } );
	// The loose box and the hook follow the length too; the wheel does not.
	assert.deepEqual( jib.related.map( ( r ) => [ r.part, r.shared ] ), [ [ 'definition.items[0]', [ 'length' ] ], [ 'definition.parts[0].parts[0]', [ 'length' ] ] ] );
	const hook = await doc.run( 'parametric.constraints', { type: type.id, part: 'definition.parts[0].parts[0]' } );
	assert.equal( hook.formulas[ 0 ].kind, 'where', 'the hook sits where the length says' );
	assert.deepEqual( ( await doc.run( 'parametric.constraints', { type: type.id, part: 'definition.parts[1]' } ) ).sliders, [] );

} );

test( 'a slider can follow others, and be free again', async () => {

	const doc = await LibraryDocument.create( { name: 'Test library' } );
	const type = await doc.run( 'type.create', { ifcClass: 'IfcBuildingElementProxyType', name: 'Slab' } );
	await doc.run( 'parametric.set', { type: type.id, definition: {
		parameters: { width: { type: 'length', default: 2, min: 0.5, max: 5 }, depth: { type: 'length', default: 1, min: 0.2, max: 5 } },
		derived: { half: '=depth / 2' },
		items: [ { kind: 'box', size: '=[width, depth, 0.2]' } ],
	} } );
	const size = async () => ( await doc.run( 'geometry.describe', { type: type.id } ) )[ 0 ].items[ 0 ];

	// Depth follows width / 2: it is no longer a slider, and the box follows.
	await doc.run( 'parametric.link', { type: type.id, parameter: 'depth', formula: 'width / 2' } );
	let { definition } = await doc.run( 'parametric.get', { type: type.id } );
	assert.equal( definition.parameters.depth, undefined );
	assert.deepEqual( Object.keys( definition.derived ), [ 'depth', 'half' ], 'before the values that read it' );
	await doc.run( 'parametric.regenerate', { type: type.id, values: { width: 4 } } );
	const profile = await doc.run( 'profile.describe', { profile: ( await size() ).profile.id } );
	assert.equal( profile.parameters.YDim, 2 );
	const held = await doc.run( 'parametric.constraints', { type: type.id, part: 'definition.items[0]' } );
	assert.deepEqual( held.sliders, [ 'width' ], 'the box now follows the width only' );
	assert.deepEqual( held.links, [ 'depth' ] );

	// A slider cannot follow itself, nor a value made from it.
	await assert.rejects( doc.run( 'parametric.link', { type: type.id, parameter: 'width', formula: 'half * 2' } ), /depend on each other/ );

	// Free again, at the value the formula gave.
	const free = await doc.run( 'parametric.unlink', { type: type.id, parameter: 'depth' } );
	assert.equal( free.value, 2 );
	( { definition } = await doc.run( 'parametric.get', { type: type.id } ) );
	assert.ok( definition.parameters.depth );
	assert.equal( definition.linked, undefined );

} );
