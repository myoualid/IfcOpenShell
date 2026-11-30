// This file was generated with the assistance of an AI coding tool.

// The query commands an agent calls first: project.describe and
// element.summarize. Counts and names only, no property values. And loads
// asked for before start() wait for the viewer.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai } = await import( '../src/index.js' );

function entity( type, attrs, inverses = {} ) {

	return { isA: () => type, id: () => 12, get: ( name ) => attrs[ name ], ...inverses };

}

function fileFor( wall ) {

	return {
		schema: () => 'IFC4',
		byType: ( name ) => ( name === 'IfcProject' ? [ { get: () => 'House' } ] : name === 'IfcProduct' || name === 'IfcWall' ? [ wall, wall ] : [] ),
		byGuid: ( guid ) => ( guid === 'WALL' ? wall : null ),
	};

}

function session() {

	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer() } );

}

test( 'project.describe gives counts and names', () => {

	const bonsai = session();
	const wall = entity( 'IfcWall', { Name: 'W1' } );
	bonsai.models.set( 0, { name: 'house.ifc', file: fileFor( wall ), modelId: 'm1' } );
	bonsai.state.setSession( { active: { guid: 'WALL', type: 'IfcWall', name: 'W1' } } );

	const { status, result } = bonsai.run( 'project.describe' );
	assert.equal( status, 'FINISHED' );
	assert.deepEqual( result.models, [ { sourceId: 0, modelId: 'm1', name: 'house.ifc', schema: 'IFC4', project: 'House', products: 2, types: { IfcWall: 2 } } ] );
	assert.equal( result.selected, 0 );
	assert.deepEqual( result.active, { guid: 'WALL', type: 'IfcWall', name: 'W1' } );
	bonsai.destroy();

} );

test( 'element.summarize keeps attributes and property-set names only', () => {

	const bonsai = session();
	const wall = entity( 'IfcWall', { Name: 'W1', Tag: 'A' }, {
		IsDefinedBy: [
			{ RelatingPropertyDefinition: { Name: 'Pset_WallCommon' } },
			{ RelatingPropertyDefinition: { Name: 'Other', HasProperties: [ { Name: 'FireRating', NominalValue: 'long value' } ] } },
		],
	} );
	bonsai.models.set( 0, { name: 'house.ifc', file: fileFor( wall ) } );

	const { result } = bonsai.run( 'element.summarize', { guid: 'WALL' } );
	assert.equal( result.class, 'IfcWall' );
	assert.equal( result.model, 'house.ifc' );
	assert.deepEqual( result.attrs, { Name: 'W1', Tag: 'A' } );
	assert.deepEqual( result.psets, [ 'Pset_WallCommon', 'Other' ] );
	assert.equal( JSON.stringify( result ).includes( 'FireRating' ), false );

	const missing = bonsai.run( 'element.summarize', { guid: 'missing' } );
	assert.equal( missing.status, 'CANCELLED' );
	assert.match( missing.message, /not in a live IFC file/ );
	bonsai.destroy();

} );

test( 'viewer.selectByClass needs a class and a viewer', () => {

	const bonsai = session();
	assert.equal( bonsai.ifc.className( 'window' ), 'IfcWindow' );
	assert.equal( bonsai.ifc.className( 'IfcDoor' ), 'IfcDoor' );
	assert.equal( bonsai.run( 'viewer.selectByClass', { ifcClass: 'IfcWall' } ).message, 'the viewer is not ready' );
	bonsai.destroy();

} );

test( 'a load asked for before start() waits for the viewer', async () => {

	const viewer = fakeViewer();
	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: viewer } );
	let settled = false;
	const load = bonsai.run( 'project.load', { source: new File( [ new Uint8Array( [ 1 ] ) ], 'early.ifcview' ) } );
	load.then( () => ( settled = true ) );
	await new Promise( ( resolve ) => setTimeout( resolve, 20 ) );
	assert.equal( settled, false, 'still waiting for the viewer' );
	assert.deepEqual( viewer.calls, [], 'nothing reached the viewer' );

	await bonsai.start();
	assert.equal( ( await load ).status, 'FINISHED' );
	assert.equal( viewer.calls[ 0 ][ 1 ], 'early.ifcview' );
	bonsai.destroy();

} );
