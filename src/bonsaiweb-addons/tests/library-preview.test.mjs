// This file was generated with the assistance of an AI coding tool.
//
// The library preview: which products an edit changed (core/changes.js), and
// that the viewer draws only those again after the first load.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addonSession } from './session.mjs';
import library from '../library/index.js';
import { LibraryDocument, changedProducts, openIfc } from '../library/core/index.js';
import { makeStarterLibrary } from '../library/core/starter.js';

// The starter library with one occurrence of each thing.
async function showroom() {

	const starter = await makeStarterLibrary( LibraryDocument );
	return new LibraryDocument( await openIfc( await starter.run( 'library.showroom' ), 'showroom.ifc' ), { name: 'showroom.ifc' } );

}

async function thing( doc, name ) {

	const type = ( await doc.run( 'types.list' ) ).find( ( t ) => t.name === name );
	const described = await doc.run( 'type.describe', { type: type.id } );
	return { id: type.id, occurrences: described.occurrences.map( ( o ) => o.id ), items: described.geometry.find( ( g ) => g.context === 'Body' ).items };

}

const sorted = ( ids ) => [ ...ids ].sort( ( a, b ) => a - b );

test( 'an edit of one type changes its occurrences only', async () => {

	const doc = await showroom();
	const table = await thing( doc, 'Table' );
	assert.ok( table.occurrences.length );
	let before = doc.toString();
	await doc.run( 'item.transform', { item: table.items[ 0 ].id, translate: [ 0, 0, 0.1 ] } );
	assert.deepEqual( changedProducts( doc.file, before ), { products: table.occurrences, removed: [] } );

	before = doc.toString();
	await doc.run( 'parametric.regenerate', { type: table.id, values: { width: 1.8 } } );
	assert.deepEqual( sorted( changedProducts( doc.file, before ).products ), sorted( table.occurrences ), 'items made again' );

	before = doc.toString();
	await doc.run( 'pset.set', { entity: table.id, name: 'Pset_Test', properties: { Note: 'no geometry' } } );
	assert.deepEqual( changedProducts( doc.file, before ), { products: [], removed: [] }, 'a property set draws nothing' );
	assert.deepEqual( changedProducts( doc.file, doc.toString() ), { products: [], removed: [] }, 'no edit' );

} );

test( 'undo, a removed type and an edit of the project', async () => {

	const doc = await showroom();
	const table = await thing( doc, 'Table' );
	const before = doc.toString();
	await doc.run( 'item.transform', { item: table.items[ 0 ].id, translate: [ 0, 0, 0.1 ] } );
	const edited = doc.toString();
	await doc.undo();
	assert.deepEqual( changedProducts( doc.file, edited ).products, table.occurrences, 'the undo changes the same products back' );
	assert.equal( doc.toString(), before );

	const guid = doc.file.byId( table.occurrences[ 0 ] ).GlobalId;
	await doc.run( 'type.remove', { type: table.id, removeOccurrences: true } );
	const change = changedProducts( doc.file, before );
	assert.ok( change.removed.includes( guid ), 'the occurrence that went is reported by GlobalId' );
	assert.deepEqual( change.products, [] );

	const again = await showroom();
	const all = [ ...again.file.byType( 'IfcProduct' ) ].filter( ( p ) => p.Representation ).length;
	const text = again.toString();
	const project = again.file.byType( 'IfcProject' )[ 0 ];
	project.Name = 'Renamed';
	assert.equal( changedProducts( again.file, text ), null, 'the project changed: everything may differ' );
	assert.ok( all > 1 );

} );

test( 'the preview loads a document once, then draws only what an edit changed', async () => {

	const bonsai = addonSession( [ library ] );
	await bonsai.start();
	const viewer = bonsai.tool.Viewer.api();
	const lib = bonsai.tool.Library.library();
	const doc = await showroom();
	const guidsOf = ( ids ) => ids.map( ( id ) => doc.file.byId( id ).GlobalId );
	const drawn = () => [ ...doc.file.byType( 'IfcProduct' ) ].filter( ( p ) => p.Representation ).map( ( p ) => p.GlobalId );

	// The geometry stream needs the browser: here each product streams as its
	// GlobalId, and the fake viewer makes an object of it.
	const asShapes = ( guids ) => guids.map( ( guid ) => ( { guid } ) );
	bonsai.tool.Geometry.stream = async ( bytes, name, { onShapes } ) => {

		const shapes = asShapes( drawn() );
		onShapes( shapes );
		return { georef: null, shapeCount: shapes.length };

	};

	const redrawn = [];
	bonsai.tool.Geometry.streamProducts = async ( file, ids, onShapes ) => {

		redrawn.push( ids );
		const shapes = asShapes( guidsOf( ids ) );
		if ( shapes.length ) onShapes( shapes );
		return { georef: null, shapeCount: shapes.length };

	};

	// A load begins a named stream; a redraw adds to the source it names.
	const loads = () => viewer.calls.filter( ( call ) => call[ 0 ] === 'streamBegin' && typeof call[ 1 ] === 'string' ).length;

	lib._adopt( doc );
	await lib.preview();
	assert.equal( loads(), 1 );
	const modelId = bonsai.tool.Models.list()[ 0 ].modelId;
	const first = await bonsai.tool.Viewer.objects();
	assert.equal( first.length, drawn().length );

	const table = await thing( doc, 'Table' );
	await lib.run( 'item.transform', { item: table.items[ 0 ].id, translate: [ 0, 0, 0.1 ] } );
	await lib.preview();
	assert.equal( loads(), 1, 'no second load' );
	assert.deepEqual( redrawn, [ table.occurrences ], 'only the table is meshed' );
	assert.equal( bonsai.tool.Models.list()[ 0 ].modelId, modelId, 'the model in the scene is the same one' );
	assert.match( bonsai.tool.Ifc.get( modelId ).toString(), /0\.1/, 'its live file is the edited library' );
	const second = await bonsai.tool.Viewer.objects();
	assert.equal( second.length, first.length );
	const kept = second.filter( ( row ) => first.some( ( old ) => old.objectId === row.objectId ) );
	assert.equal( kept.length, first.length - table.occurrences.length, 'the other objects are the ones drawn before' );

	// An edit with no geometry meshes nothing; undo draws the table again.
	await lib.run( 'pset.set', { entity: table.id, name: 'Pset_Test', properties: { Note: 'x' } } );
	await lib.preview();
	assert.equal( redrawn.length, 1 );
	await doc.undo();
	await doc.undo();
	await lib.preview();
	assert.deepEqual( redrawn.at( - 1 ), table.occurrences );
	assert.equal( loads(), 1 );

	// "Rebuild" loads the whole document again.
	await bonsai.ops.run( 'library.preview' );
	assert.equal( loads(), 2 );
	assert.equal( ( await bonsai.tool.Viewer.objects() ).length, first.length );
	lib.dispose();
	bonsai.destroy();

} );
