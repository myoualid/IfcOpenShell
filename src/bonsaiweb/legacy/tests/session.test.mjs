// This file was generated with the assistance of an AI coding tool.

// A whole session in Node, with a fake viewer: what each instance owns, the
// document, undo, and save and open.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai } = await import( '../src/index.js' );
const { unpack } = await import( '../src/formats/project.js' );

const FIXTURE = new URL( '../../app/files/ifc/window_wall.ifc', import.meta.url );

async function session( options = {} ) {

	const viewer = fakeViewer();
	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: viewer, ...options } );
	await bonsai.start();
	return { bonsai, viewer };

}

// A model loaded through the session; the fake viewer fills its element table.
async function load( { bonsai, viewer }, name, guids ) {

	viewer.onAdd = ( file, sourceId ) => queueMicrotask( () => viewer.arrive( sourceId, guids ) );
	const { modelIds: [ modelId ] } = await bonsai.tool.Federation.open( new File( [ new Uint8Array( [ 1 ] ) ], name ) );
	viewer.onAdd = null;
	await new Promise( ( resolve ) => setTimeout( resolve ) );
	return modelId;

}

const entries = ( files ) => files.map( ( { name, data } ) => ( { path: name, bytes: data } ) );
const text = ( data ) => new TextDecoder().decode( data );

test( 'two sessions share nothing', async () => {

	const a = await session();
	const b = await session();
	await load( a, 'a.ifcview', [ 'g1' ] );
	assert.equal( a.bonsai.tool.Models.list().length, 1 );
	assert.equal( b.bonsai.tool.Models.list().length, 0 );
	assert.equal( b.bonsai.state.get().project.models.length, 0 );
	assert.notEqual( a.bonsai.ops, b.bonsai.ops );
	a.bonsai.destroy();
	b.bonsai.destroy();

} );

test( 'arguments are named, and a wrong one rejects with a reason', async () => {

	const { bonsai } = await session();
	await assert.rejects( bonsai.ops.run( 'view.look', { view: 'TOP' } ), { code: 'INVALID_ARGUMENT', message: /unknown argument: view/ } );
	await assert.rejects( bonsai.ops.run( 'view.look', [ 'TOP' ] ), { code: 'INVALID_ARGUMENT' } );
	await bonsai.ops.run( 'view.look', { side: 'TOP' } );
	await bonsai.ops.view.look( { side: 'TOP' } );
	// The agent tool name is for callTool only: run takes the id.
	await assert.rejects( bonsai.ops.run( 'view_look', { side: 'TOP' } ), { code: 'UNKNOWN_OPERATION' } );
	assert.equal( ( await bonsai.ops.callTool( 'view_look', { side: 'TOP' } ) ).ok, true );
	bonsai.destroy();

} );

test( 'hiding goes into the document by GlobalId, the viewer follows, undo puts it back', async () => {

	const s = await session();
	const { bonsai, viewer } = s;
	const modelId = await load( s, 'house.ifcview', [ 'wall', 'door', 'roof' ] );
	assert.ok( bonsai.state.get().project.models.some( ( model ) => model.id === modelId ), 'the model has a document entry' );

	viewer.setSelection( [ 2 ] );
	await bonsai.ops.run( 'object.setHidden', { hidden: true } );
	assert.deepEqual( bonsai.state.get().objects[ modelId ], { base: 'shown', except: [ 'door' ], colors: {} } );
	assert.deepEqual( viewer.state().hidden, [ 2 ] );

	await bonsai.ops.run( 'object.isolate', { ids: [ 'roof' ] } );
	assert.deepEqual( viewer.state().hidden, [ 1, 2 ] );

	await bonsai.ops.history.undo();
	await bonsai.tool.Viewer.settled();
	assert.deepEqual( viewer.state().hidden, [ 2 ] );
	await bonsai.ops.history.undo();
	await bonsai.tool.Viewer.settled();
	assert.deepEqual( viewer.state().hidden, [] );
	await bonsai.ops.history.redo();
	await bonsai.tool.Viewer.settled();
	assert.deepEqual( viewer.state().hidden, [ 2 ] );
	bonsai.destroy();

} );

test( 'undo takes one colour and the false origin back, and leaves the other colours', async () => {

	const s = await session();
	const { bonsai, viewer } = s;
	await load( s, 'house.ifcview', [ 'wall', 'door', 'roof' ] );

	await bonsai.ops.run( 'object.setColor', { ids: [ 'wall' ], color: '#ff0000' } );
	await bonsai.ops.run( 'object.setColor', { ids: [ 'door' ], color: '#00ff00' } );
	assert.deepEqual( viewer.state().colors, { 1: '#ff0000', 2: '#00ff00' } );
	await bonsai.ops.history.undo();
	await bonsai.tool.Viewer.settled();
	assert.deepEqual( viewer.state().colors, { 1: '#ff0000' } );

	await bonsai.ops.run( 'scene.setGeoreference', { origin: { xyz: [ 5, 0, 0 ] } } );
	assert.equal( viewer.getFalseOrigin().explicit, true );
	await bonsai.ops.history.undo();
	await bonsai.tool.Viewer.settled();
	assert.equal( viewer.getFalseOrigin().explicit, false, 'the viewer guesses the origin again' );
	bonsai.destroy();

} );

test( 'undo keeps a model that was loaded after the step', async () => {

	const s = await session();
	const { bonsai } = s;
	await load( s, 'a.ifcview', [ 'a1' ] );
	await bonsai.ops.run( 'scene.setWorld', { background: '#112233' } );
	await load( s, 'b.ifcview', [ 'b1' ] );
	await bonsai.ops.history.undo();
	assert.equal( bonsai.state.get().project.models.length, 2 );
	assert.equal( bonsai.state.get().render.background, null );
	bonsai.destroy();

} );

test( 'a save holds visibility, colours, views and render settings, and opens again', async () => {

	const s = await session();
	const { bonsai } = s;
	const modelId = await load( s, 'house.ifcview', [ 'wall', 'door' ] );
	await bonsai.ops.run( 'object.setHidden', { ids: [ 'door' ], hidden: true } );
	await bonsai.ops.run( 'object.setColor', { ids: [ 'wall' ], color: '#ff0000' } );
	await bonsai.ops.run( 'scene.setWorld', { background: '#eeeeee' } );
	await bonsai.ops.run( 'view.setShading', { mode: 'clay' } );
	await bonsai.ops.run( 'model.setTransform', { modelId, transform: { aFrame: 'global', a: [ 0, 0, 0 ], b: [ 10, 0, 0 ], rotationDeg: [ 0, 0, 90 ], pivot: [ 0, 0, 0 ] } } );
	bonsai.ops.run( 'viewpoint.new', { name: 'Entrance' } );
	assert.equal( bonsai.tool.Federation.dirty(), true );

	const { files, warnings } = await bonsai.tool.Federation.save();
	assert.equal( bonsai.tool.Federation.dirty(), false );
	assert.deepEqual( warnings, [] );
	const names = files.map( ( file ) => file.name );
	assert.deepEqual( names, [ 'project.ifcfed', 'project.bonsaiweb.json', 'house.ifcview' ] );
	const fed = JSON.parse( text( files.find( ( file ) => file.name === 'project.ifcfed' ).data ) );
	assert.equal( fed.schema, 'ifcfed/1' );
	assert.deepEqual( fed.models[ 0 ].model_transformation.b, [ 10, 0, 0 ] );
	assert.equal( fed.home_view.distance, 50 );

	const { state: doc, warnings: readWarnings } = unpack( entries( files ) );
	assert.deepEqual( readWarnings, [] );
	const savedId = doc.project.models[ 0 ].id;
	assert.deepEqual( doc.objects[ savedId ], { base: 'shown', except: [ 'door' ], colors: { '#ff0000': [ 'wall' ] } } );
	assert.equal( doc.render.background, '#eeeeee' );
	assert.equal( doc.render.mode, 'clay' );
	assert.equal( doc.views[ 0 ].name, 'Entrance' );
	bonsai.destroy();

} );

test( 'a save writes the live IFC once it was edited (P0)', async () => {

	const { bonsai } = await session();
	// Conversion needs the browser, so the model comes as a project with the
	// .ifc and its .ifcview: the .ifcview is drawn, the .ifc is the live file.
	const bytes = new Uint8Array( await readFile( FIXTURE ) );
	await bonsai.tool.Federation.open( new File( [ new Uint8Array( [ 1 ] ) ], 'window_wall.ifcview' ) );
	const project = ( await bonsai.tool.Federation.save() ).files.find( ( file ) => file.name.endsWith( '.ifcfed' ) );
	const ifcfed = JSON.parse( text( project.data ) );
	ifcfed.models[ 0 ].source.path = 'window_wall.ifc';
	const { modelIds: [ viewId ] } = await bonsai.tool.Federation.open( [
		{ path: project.name, bytes: new TextEncoder().encode( JSON.stringify( ifcfed ) ) },
		{ path: 'window_wall.ifc', bytes },
		{ path: 'window_wall.ifcview', bytes: new Uint8Array( [ 1 ] ) },
	] );
	const file = bonsai.tool.Ifc.get( viewId );
	assert.ok( file, 'the live file is open' );

	let saved = await bonsai.tool.Federation.save();
	assert.equal( text( saved.files.find( ( file ) => file.name.endsWith( '.ifc' ) ).data ), text( bytes ), 'unedited: the bytes as loaded' );

	file.byType( 'IfcProject' )[ 0 ].set( 'Name', 'Edited in Bonsai Web' );
	bonsai.tool.Ifc.changed( viewId );
	assert.equal( bonsai.tool.Federation.dirty(), true );
	saved = await bonsai.tool.Federation.save();
	const ifc = text( saved.files.find( ( file ) => file.name.endsWith( '.ifc' ) ).data );
	assert.match( ifc, /Edited in Bonsai Web/ );
	assert.equal( bonsai.tool.Federation.dirty(), false );
	bonsai.destroy();

} );

test( 'redraw draws some elements again and removes the old objects', async () => {

	const { bonsai, viewer } = await session();
	const modelId = await load( { bonsai, viewer }, 'house.ifcview', [ 'wall', 'door', 'roof' ] );
	// A live file whose entities 1, 2 and 3 are the wall, the door and the roof.
	const guidOf = { 1: 'wall', 2: 'door', 3: 'roof' };
	bonsai.tool.Models.set( modelId, { file: { byId: ( id ) => ( { GlobalId: guidOf[ id ] } ), beginTransaction() {} } } );
	const before = await bonsai.tool.Viewer.objects();
	const id = ( guid, rows ) => rows.find( ( row ) => row.guid === guid ).objectId;
	await bonsai.ops.run( 'object.setColor', { ids: [ 'door' ], color: '#ff0000' } );
	viewer.setSelection( [ id( 'door', before ) ] );

	// The products stream again from the live file, here as their guids.
	const redrawn = ( guids ) => {

		bonsai.tool.Geometry.streamProducts = async ( file, ids, onShapes ) => {

			const shapes = guids.map( ( guid ) => ( { guid } ) );
			if ( shapes.length ) onShapes( shapes );
			return { georef: null, shapeCount: shapes.length };

		};

	};

	redrawn( [ 'wall', 'door' ] );
	await bonsai.tool.Viewer.redraw( modelId, [ 1, 2 ] );
	const removed = viewer.calls.filter( ( call ) => call[ 0 ] === 'removeObjects' );
	assert.deepEqual( removed, [ [ 'removeObjects', [ id( 'wall', before ), id( 'door', before ) ] ] ], 'the viewer removes the old objects' );
	const after = await bonsai.tool.Viewer.objects();
	assert.deepEqual( after.map( ( row ) => row.guid ).sort(), [ 'door', 'roof', 'wall' ], 'one object per element' );
	assert.equal( id( 'roof', after ), id( 'roof', before ), 'the roof is the object it was' );
	assert.notEqual( id( 'wall', after ), id( 'wall', before ) );
	assert.deepEqual( viewer.state().hidden, [], 'nothing is hidden' );
	assert.deepEqual( viewer.getSelection(), [ id( 'door', after ) ], 'the selection follows the element' );
	assert.equal( viewer.colors.get( id( 'door', after ) ), '#ff0000', 'the document is applied to the new object' );

	// An element that is no longer drawn: nothing streams, the object goes,
	// and it leaves the selection.
	viewer.setSelection( [ id( 'roof', after ) ] );
	assert.deepEqual( bonsai.context.get().selection, [ id( 'roof', after ) ] );
	redrawn( [] );
	await bonsai.tool.Viewer.redraw( modelId, [], [ 'roof' ] );
	assert.deepEqual( ( await bonsai.tool.Viewer.objects() ).map( ( row ) => row.guid ).sort(), [ 'door', 'wall' ] );
	assert.deepEqual( bonsai.context.get().selection, [], 'the session selection follows' );
	bonsai.destroy();

} );

test( 'opening a project replaces the scene and applies its document', async () => {

	const first = await session();
	await load( first, 'house.ifcview', [ 'wall', 'door' ] );
	await first.bonsai.ops.run( 'object.setHidden', { ids: [ 'door' ], hidden: true } );
	await first.bonsai.ops.run( 'scene.setUnits', { length: { name: 'METRE', prefix: 'MILLI' } } );
	const saved = await first.bonsai.tool.Federation.save();
	first.bonsai.destroy();

	// The fake viewer reads no .ifcview: the objects arrive when it is added.
	const second = await session();
	const files = entries( saved.files );
	second.viewer.onAdd = ( file, sourceId ) => setTimeout( () => second.viewer.arrive( sourceId, [ 'wall', 'door' ] ) );

	const opened = await second.bonsai.tool.Federation.open( files );
	assert.equal( opened.modelIds.length, 1 );
	assert.equal( second.viewer.unit.prefix, 'MILLI' );
	assert.equal( second.bonsai.tool.Federation.dirty(), false );
	assert.deepEqual( second.bonsai.context.get().history, { undo: 0, redo: 0 } );
	await new Promise( ( resolve ) => setTimeout( resolve, 10 ) );
	await second.bonsai.tool.Viewer.settled();
	assert.deepEqual( second.viewer.state().hidden, [ 2 ], 'the hidden door is hidden again' );
	second.bonsai.destroy();

} );

test( 'destroy ends the viewer', async () => {

	const { bonsai, viewer } = await session();
	bonsai.destroy();
	assert.deepEqual( viewer.calls.filter( ( [ name ] ) => name === 'destroy' ), [[ 'destroy' ]] );
	assert.equal( bonsai.tool.Viewer.api(), null );

} );

test( 'destroy releases listeners and state', async () => {

	const { bonsai } = await session();
	let calls = 0;
	bonsai.signals.on( 'modelLoaded', () => calls ++ );
	bonsai.destroy();
	bonsai.signals.emit( 'modelLoaded', {} );
	assert.equal( calls, 0 );

} );
