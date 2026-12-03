// This file was generated with the assistance of an AI coding tool.

// The query operations an agent calls first: file.describe and
// object.summarize. Counts and names only, no property values. And loads
// asked for before start() wait for the viewer.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai } = await import( '../src/index.js' );

const ifcopenshell = await import( 'ifcopenshell' );
const { initIfcOpenShell } = await import( '../src/runtime.js' );
const { Pset } = await import( '../src/tools/pure.js' );
const runtime = await initIfcOpenShell();
if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) await runtime.loadPlugin( 'schema', 'ifc4' );

// A real IFC4 file: project House, walls W1 (tag A, two property sets) and W2.
function house() {

	const file = new ifcopenshell.File( 'IFC4' );
	file.create( 'IfcProject', { GlobalId: ifcopenshell.guid.new(), Name: 'House' } );
	const wall = file.create( 'IfcWall', { GlobalId: '0WALL00000000000000000', Name: 'W1', Tag: 'A' } );
	file.create( 'IfcWall', { GlobalId: ifcopenshell.guid.new(), Name: 'W2' } );
	Pset.edit( file, wall, 'Pset_WallCommon', { IsExternal: true } );
	Pset.edit( file, wall, 'Other', { FireRating: 'long value' } );
	return { file, wall };

}

function session() {

	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer() } );

}

test( 'file.describe gives counts and names', async () => {

	const bonsai = session();
	const { file, wall } = house();
	const { modelId } = bonsai.tool.Models.add( { name: 'house.ifc', file } );
	bonsai.state.setSession( { active: { guid: wall.GlobalId, type: 'IfcWall', name: 'W1' } } );

	const result = await bonsai.ops.run( 'file.describe' );
	assert.deepEqual( result.models, [ { modelId, name: 'house.ifc', schema: 'IFC4', project: 'House', products: 2, types: { IfcWall: 2 } } ] );
	assert.equal( result.selected, 0 );
	assert.deepEqual( result.active, { guid: wall.GlobalId, type: 'IfcWall', name: 'W1' } );
	bonsai.destroy();

} );

test( 'object.summarize keeps attributes and property-set names only', async () => {

	const bonsai = session();
	const { file, wall } = house();
	bonsai.tool.Models.add( { name: 'house.ifc', file } );

	const result = await bonsai.ops.run( 'object.summarize', { guid: wall.GlobalId } );
	assert.equal( result.class, 'IfcWall' );
	assert.equal( result.model, 'house.ifc' );
	assert.deepEqual( result.attrs, { Name: 'W1', Tag: 'A' } );
	assert.deepEqual( result.psets.sort(), [ 'Other', 'Pset_WallCommon' ] );
	assert.equal( JSON.stringify( result ).includes( 'FireRating' ), false );

	await assert.rejects( bonsai.ops.run( 'object.summarize', { guid: 'missing' } ), { code: 'NOT_FOUND', message: /not in a live IFC file/ } );
	bonsai.destroy();

} );

test( 'the properties panel reads an element through bonsai.tool.Ifc.describe', () => {

	const bonsai = session();
	const { file, wall } = house();
	const { modelId } = bonsai.tool.Models.add( { name: 'house.ifc', file } );
	const state = bonsai.tool.Ifc.describe( { guid: wall.GlobalId, modelId } );
	assert.equal( state.entity.entity_class, 'IfcWall' );
	assert.deepEqual( state.attributes.find( ( row ) => row.key === 'Name' ), { key: 'Name', value: 'W1' } );
	assert.deepEqual( state.property_sets.map( ( set ) => set.title ).sort(), [ 'Other', 'Pset_WallCommon' ] );
	assert.deepEqual( state.property_sets.find( ( set ) => set.title === 'Other' ).rows, [ { key: 'FireRating', value: 'long value' } ] );
	bonsai.destroy();

} );

test( 'object.selectByClass needs a class and a viewer', async () => {

	const bonsai = session();
	assert.equal( bonsai.tool.Ifc.className( 'window' ), 'IfcWindow' );
	assert.equal( bonsai.tool.Ifc.className( 'IfcDoor' ), 'IfcDoor' );
	await assert.rejects( bonsai.ops.run( 'object.selectByClass', { ifcClass: 'IfcWall' } ), { code: 'NOT_ALLOWED', message: 'the viewer is not ready' } );
	bonsai.destroy();

} );

test( 'a load asked for before start() waits for the viewer', async () => {

	const viewer = fakeViewer();
	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: viewer } );
	let settled = false;
	const load = bonsai.ops.run( 'model.load', { source: new File( [ new Uint8Array( [ 1 ] ) ], 'early.ifcview' ) } );
	load.then( () => ( settled = true ) );
	await new Promise( ( resolve ) => setTimeout( resolve, 20 ) );
	assert.equal( settled, false, 'still waiting for the viewer' );
	assert.deepEqual( viewer.calls, [], 'nothing reached the viewer' );

	await bonsai.start();
	await load;
	assert.equal( viewer.calls[ 0 ][ 1 ], 'early.ifcview' );
	bonsai.destroy();

} );
