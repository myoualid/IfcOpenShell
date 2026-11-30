// This file was generated with the assistance of an AI coding tool.

// A whole session in Node, with a fake viewer: what each instance owns, the
// document, undo, and save and open.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai, readProject } = await import( '../src/index.js' );

const FIXTURE = new URL( '../app/files/ifc/window_wall.ifc', import.meta.url );

async function session( options = {} ) {

	const viewer = fakeViewer();
	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: viewer, ...options } );
	await bonsai.start();
	return { bonsai, viewer };

}

// A model loaded through the session; the fake viewer fills its element table.
async function load( { bonsai, viewer }, name, guids ) {

	viewer.onAdd = ( file, sourceId ) => queueMicrotask( () => viewer.arrive( sourceId, guids ) );
	const sourceId = await bonsai.loader.addFile( new File( [ new Uint8Array( [ 1 ] ) ], name ) );
	viewer.onAdd = null;
	await new Promise( ( resolve ) => setTimeout( resolve ) );
	return sourceId;

}

const entries = ( files ) => files.map( ( { name, data } ) => ( { path: name, bytes: data } ) );
const text = ( data ) => new TextDecoder().decode( data );

test( 'two sessions share nothing', async () => {

	const a = await session();
	const b = await session();
	await load( a, 'a.ifcview', [ 'g1' ] );
	assert.equal( a.bonsai.models.list().length, 1 );
	assert.equal( b.bonsai.models.list().length, 0 );
	assert.equal( b.bonsai.state.get().doc.project.models.length, 0 );
	assert.notEqual( a.bonsai.commands, b.bonsai.commands );
	a.bonsai.destroy();
	b.bonsai.destroy();

} );

test( 'arguments are named, and a wrong one cancels with a reason', async () => {

	const { bonsai } = await session();
	const unknown = bonsai.run( 'viewer.setStandardView', { side: 'TOP' } );
	assert.equal( unknown.status, 'CANCELLED' );
	assert.match( unknown.message, /unknown argument: side/ );
	const positional = bonsai.run( 'viewer.setStandardView', [ 'TOP' ] );
	assert.equal( positional.status, 'CANCELLED' );
	assert.equal( bonsai.run( 'viewer.setStandardView', { view: 'TOP' } ).status, 'FINISHED' );
	assert.equal( bonsai.run( 'viewer_setStandardView', { view: 'TOP' } ).status, 'FINISHED' );
	bonsai.destroy();

} );

test( 'hiding goes into the document by GlobalId, the viewer follows, undo puts it back', async () => {

	const s = await session();
	const { bonsai, viewer } = s;
	const sourceId = await load( s, 'house.ifcview', [ 'wall', 'door', 'roof' ] );
	const modelId = bonsai.models.modelIdOf( sourceId );
	assert.ok( modelId, 'the model has a document entry' );

	viewer.setSelection( [ 2 ] );
	const result = await bonsai.run( 'viewer.setVisible', { on: false } );
	assert.equal( result.status, 'FINISHED' );
	assert.deepEqual( bonsai.state.get().doc.objects[ modelId ], { base: 'shown', except: [ 'door' ], colors: {} } );
	assert.deepEqual( viewer.state().hidden, [ 2 ] );

	await bonsai.run( 'viewer.isolate', { ids: [ 'roof' ] } );
	assert.deepEqual( viewer.state().hidden, [ 1, 2 ] );

	bonsai.undo();
	await bonsai.viewer.settled();
	assert.deepEqual( viewer.state().hidden, [ 2 ] );
	bonsai.undo();
	await bonsai.viewer.settled();
	assert.deepEqual( viewer.state().hidden, [] );
	bonsai.redo();
	await bonsai.viewer.settled();
	assert.deepEqual( viewer.state().hidden, [ 2 ] );
	bonsai.destroy();

} );

test( 'undo keeps a model that was loaded after the step', async () => {

	const s = await session();
	const { bonsai } = s;
	await load( s, 'a.ifcview', [ 'a1' ] );
	await bonsai.run( 'scene.setBackground', { color: '#112233' } );
	await load( s, 'b.ifcview', [ 'b1' ] );
	bonsai.undo();
	assert.equal( bonsai.state.get().doc.project.models.length, 2 );
	assert.equal( bonsai.state.get().doc.render.background, null );
	bonsai.destroy();

} );

test( 'a save holds visibility, colours, views and render settings, and opens again', async () => {

	const s = await session();
	const { bonsai } = s;
	const sourceId = await load( s, 'house.ifcview', [ 'wall', 'door' ] );
	await bonsai.run( 'viewer.setVisible', { ids: [ 'door' ], on: false } );
	await bonsai.run( 'viewer.setColor', { ids: [ 'wall' ], color: '#ff0000' } );
	await bonsai.run( 'scene.setBackground', { color: '#eeeeee' } );
	await bonsai.run( 'viewer.setRenderMode', { mode: 'clay' } );
	await bonsai.run( 'scene.setModelTransform', { sourceId, transform: { aFrame: 'global', a: [ 0, 0, 0 ], b: [ 10, 0, 0 ], rotationDeg: [ 0, 0, 90 ], pivot: [ 0, 0, 0 ] } } );
	bonsai.run( 'view.save', { name: 'Entrance' } );
	assert.equal( bonsai.project.dirty, true );

	const { files, warnings } = await bonsai.project.save();
	assert.equal( bonsai.project.dirty, false );
	assert.deepEqual( warnings, [] );
	const names = files.map( ( file ) => file.name );
	assert.deepEqual( names, [ 'project.ifcfed', 'project.bonsaiweb.json', 'house.ifcview' ] );
	const fed = JSON.parse( text( files.find( ( file ) => file.name === 'project.ifcfed' ).data ) );
	assert.equal( fed.schema, 'ifcfed/1' );
	assert.deepEqual( fed.models[ 0 ].model_transformation.b, [ 10, 0, 0 ] );
	assert.equal( fed.home_view.distance, 50 );

	const { doc, warnings: readWarnings } = readProject( entries( files ) );
	assert.deepEqual( readWarnings, [] );
	const modelId = doc.project.models[ 0 ].id;
	assert.deepEqual( doc.objects[ modelId ], { base: 'shown', except: [ 'door' ], colors: { '#ff0000': [ 'wall' ] } } );
	assert.equal( doc.render.background, '#eeeeee' );
	assert.equal( doc.render.mode, 'clay' );
	assert.equal( doc.views[ 0 ].name, 'Entrance' );
	bonsai.destroy();

} );

test( 'a save writes the live IFC once it was edited (P0)', async () => {

	const { bonsai } = await session();
	// Conversion needs the browser. With the .ifcview in the scene, the .ifc
	// only opens the live file beside it, the path a model zip takes.
	const bytes = new Uint8Array( await readFile( FIXTURE ) );
	const viewId = await bonsai.loader.addFile( new File( [ new Uint8Array( [ 1 ] ) ], 'window_wall.ifcview' ) );
	const sourceId = await bonsai.project.open( new File( [ bytes ], 'window_wall.ifc' ) );
	assert.equal( sourceId, viewId );
	const record = bonsai.models.bySource( sourceId );
	assert.ok( record.file, 'the live file is open' );

	let saved = await bonsai.project.save();
	assert.equal( text( saved.files.find( ( file ) => file.name.endsWith( '.ifc' ) ).data ), text( bytes ), 'unedited: the bytes as loaded' );

	bonsai.models.edit( sourceId, ( file ) => {

		file.byType( 'IfcProject' )[ 0 ].set( 'Name', 'Edited in Bonsai Web' );

	} );
	assert.equal( bonsai.project.dirty, true );
	saved = await bonsai.project.save();
	const ifc = text( saved.files.find( ( file ) => file.name.endsWith( '.ifc' ) ).data );
	assert.match( ifc, /Edited in Bonsai Web/ );
	assert.equal( bonsai.project.dirty, false );
	bonsai.destroy();

} );

test( 'opening a project replaces the scene and applies its document', async () => {

	const first = await session();
	await load( first, 'house.ifcview', [ 'wall', 'door' ] );
	await first.bonsai.run( 'viewer.setVisible', { ids: [ 'door' ], on: false } );
	await first.bonsai.run( 'scene.setFederationUnit', { unit: { name: 'METRE', prefix: 'MILLI' } } );
	const saved = await first.bonsai.project.save();
	first.bonsai.destroy();

	// The fake viewer reads no .ifcview: the objects arrive when it is added.
	const second = await session();
	const files = entries( saved.files );
	second.viewer.onAdd = ( file, sourceId ) => setTimeout( () => second.viewer.arrive( sourceId, [ 'wall', 'door' ] ) );

	const opened = await second.bonsai.project.open( files );
	assert.equal( opened.sourceIds.length, 1 );
	assert.equal( second.viewer.unit.prefix, 'MILLI' );
	assert.equal( second.bonsai.project.dirty, false );
	assert.deepEqual( second.bonsai.commands.undos, [] );
	await new Promise( ( resolve ) => setTimeout( resolve, 10 ) );
	await second.bonsai.viewer.settled();
	assert.deepEqual( second.viewer.state().hidden, [ 2 ], 'the hidden door is hidden again' );
	second.bonsai.destroy();

} );

test( 'destroy releases listeners and state', async () => {

	const { bonsai } = await session();
	let calls = 0;
	bonsai.on( 'modelLoaded', () => calls ++ );
	bonsai.destroy();
	bonsai.emit( 'modelLoaded', {} );
	assert.equal( calls, 0 );

} );
