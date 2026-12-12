// This file was generated with the assistance of an AI coding tool.
//
// The model domain: load a model or a context into a context, list, place,
// hide, group, export and remove models, and start again.

import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { createEngine, whenSettled } from '../../src/engine/index.js';
import { engineModel } from '../../src/engine/engine.js';
import { writeContextFiles } from '../../src/context/files/context-files.js';
import { writeStoredZip } from '../../src/context/files/zip.js';
import { addGroup, clearContext, closeLiveFile, describeContext, exportModel, listModels, loadModel, newModel, openContext, openLiveFile, readContextData, removeGroup, removeModel, renameModel, setGroupHidden, setModelGroup, setModelHidden, setModelTransform } from '../../src/model/index.js';
import { addLocalModel, addModel, loadIfc } from '../../src/model/load.js';
import { createContext, isBonsaiError, isDirty, on, update } from '../../src/context/index.js';
import type { Context } from '../../src/context/index.js';
import { fakeViewer } from '../helpers/fake-viewer.js';
import { addFakeModel } from '../helpers/scene.js';
import { attachUndo, step, undo } from '../../src/undo/index.js';
import { inlineWorker } from '../helpers/inline-worker.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );
const windowWall = async (): Promise<File> => new File( [ await readFile( WINDOW_WALL ) ], 'window_wall.ifc' );
const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

async function headless() {

	const engine = await createEngine( null );
	return { engine, context: createContext( engine ) };

}

async function drawn() {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer, createWorker: inlineWorker } );
	return { viewer, engine, context: createContext( engine ) };

}

// The context as the files of a save: [ { path, bytes } ].
async function filesOf( context: Context ) {

	const payload = new Map( context.models.map( ( model ) => {

		const held = engineModel( context.engine!, model.id )!;
		return [ model.id, { ifc: held.ifc, view: held.view } ];

	} ) );
	return writeContextFiles( context, payload ).files;

}

describe( 'loading an .ifc', () => {

	it( 'opens it as a live file with no viewer, and adds it to the context', async () => {

		const { engine, context } = await headless();
		const ready = vi.fn();
		on( context, 'liveIfcReady', ready );
		const loaded = await loadIfc( engine, await windowWall() );
		expect( loaded ).toMatchObject( { name: 'window_wall.ifc', sourceId: null } );
		expect( loaded.file ).not.toBe( null );
		const modelId = addModel( context, loaded );
		expect( context.federation.models ).toMatchObject( [ { id: modelId, path: 'window_wall.ifc', displayName: 'window_wall.ifc' } ] );
		expect( context.models ).toMatchObject( [ { id: modelId, name: 'window_wall.ifc', live: true } ] );
		expect( ready ).toHaveBeenCalledWith( { modelId, name: 'window_wall.ifc' } );
		expect( listModels( context ) ).toEqual( [ { modelId, name: 'window_wall.ifc', visible: true, live: true, ifc: true, edited: false } ] );

	} );

	it( 'streams its geometry into the viewer, and keeps the .ifcview the viewer writes', async () => {

		const { viewer, engine, context } = await drawn();
		const opened = await loadModel( context, await windowWall() );
		const [ modelId ] = opened.modelIds;
		expect( opened ).toMatchObject( { name: 'window_wall.ifc', warnings: [] } );
		expect( viewer.objects.length ).toBeGreaterThan( 0 );
		expect( viewer.objects.every( ( row ) => row.guid ) ).toBe( true );
		expect( context.models ).toMatchObject( [ { id: modelId, drawn: true, live: false } ] );
		// the export waits for the .ifcview that the viewer writes after the draw
		expect( ( await exportModel( context, modelId!, 'view' ) ).name ).toBe( 'window_wall.ifcview' );
		expect( engineModel( engine, modelId! )?.view?.name ).toBe( 'window_wall.ifcview' );
		expect( ( await exportModel( context, modelId!, 'zip' ) ).name ).toBe( 'window_wall.zip' );

	} );

	it( 'opens a model zip (an .ifc and its .ifcview, no .ifcfed) as one more model', async () => {

		const { engine, context } = await drawn();
		const [ first ] = ( await loadModel( context, await windowWall() ) ).modelIds;
		await vi.waitFor( () => expect( engineModel( engine, first! )?.view ).toBeTruthy() );
		const zip = await exportModel( context, first!, 'zip' );
		const opened = await loadModel( context, zip );
		expect( opened ).toMatchObject( { name: 'window_wall.zip', warnings: [] } );
		expect( opened.modelIds ).toHaveLength( 1 );
		expect( context.models.map( ( model ) => model.id ) ).toEqual( [ first, opened.modelIds[ 0 ] ] );
		expect( context.models[ 1 ] ).toMatchObject( { name: 'window_wall.ifc', live: false } );
		expect( await code( loadModel( context, new File( [ writeStoredZip( [ { name: 'notes.txt', data: new Uint8Array( 1 ) } ] ) as BlobPart ], 'notes.zip' ) ) ) ).toBe( 'INVALID_ARGUMENT' );

	} );

	it( 'opens and closes the live file of a drawn model, and keeps its edits on close', async () => {

		const { engine, context } = await drawn();
		const [ modelId ] = ( await loadModel( context, await windowWall() ) ).modelIds;
		const ready = vi.fn();
		on( context, 'liveIfcReady', ready );
		expect( await openLiveFile( context, modelId! ) ).toBe( true );
		expect( context.models[ 0 ] ).toMatchObject( { live: true } );
		expect( ready ).toHaveBeenCalledWith( { modelId, name: 'window_wall.ifc' } );
		await step( context, 'Rename', () => engineModel( engine, modelId! )!.file!.byType( 'IfcWall' )[ 0 ]!.set( 'Name', 'Edited wall' ) );
		closeLiveFile( context, modelId! );
		expect( context.models[ 0 ] ).toMatchObject( { live: false } );
		expect( engineModel( engine, modelId! )!.file ).toBe( null );
		expect( await ( await exportModel( context, modelId!, 'ifc' ) ).text() ).toContain( 'Edited wall' );
		expect( await openLiveFile( context, modelId! ) ).toBe( true );
		expect( engineModel( engine, modelId! )!.file!.byType( 'IfcWall' )[ 0 ]!.get( 'Name' ) ).toBe( 'Edited wall' );
		expect( await code( openLiveFile( context, 'nope' ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'refuses a file that is no model and no context', async () => {

		const { context } = await drawn();
		expect( await code( loadModel( context, new File( [ 'x' ], 'notes.txt' ) ) ) ).toBe( 'INVALID_ARGUMENT' );

	} );

} );

describe( 'a new model', () => {

	it( 'adds a local model once, and an .ifc takes over the path of its .ifcview', () => {

		const context = createContext();
		let id = '';
		update( context, ( draft ) => { id = addLocalModel( draft, 'dir\\House.ifcview' ); } );
		const [ model ] = context.federation.models;
		expect( model ).toMatchObject( { id, displayName: 'House.ifcview', path: 'dir/House.ifcview', connector: 'local', visible: true, groupId: '' } );
		update( context, ( draft ) => { expect( addLocalModel( draft, 'dir/House.ifc', id ) ).toBe( id ); } );
		expect( context.federation.models ).toHaveLength( 1 );
		expect( context.federation.models[ 0 ] ).toMatchObject( { path: 'dir/House.ifc', displayName: 'House.ifc' } );

	} );

	it( 'is a blank IFC4 file with a name of its own', async () => {

		const { context } = await drawn();
		expect( await newModel( context ) ).toMatchObject( { name: 'Project.ifc' } );
		expect( await newModel( context ) ).toMatchObject( { name: 'Project 2.ifc' } );
		expect( listModels( context ).map( ( model ) => [ model.name, model.live ] ) ).toEqual( [[ 'Project.ifc', true ], [ 'Project 2.ifc', true ]] );

	} );

} );

describe( 'exporting', () => {

	it( 'gives the bytes as loaded until an edit, then the live file written out', async () => {

		const { engine, context } = await headless();
		const source = await windowWall();
		const modelId = addModel( context, await loadIfc( engine, source ) );
		const ifc = await exportModel( context, modelId, 'ifc' );
		expect( ifc.name ).toBe( 'window_wall.ifc' );
		expect( ifc.size ).toBe( source.size );
		// a step with no undo attached marks the file it changed
		await step( context, 'Rename', () => engineModel( engine, modelId )!.file!.byType( 'IfcWall' )[ 0 ]!.set( 'Name', 'Edited wall' ) );
		expect( listModels( context )[ 0 ]!.edited ).toBe( true );
		expect( ( await ( await exportModel( context, modelId, 'ifc' ) ).text() ).startsWith( 'ISO-10303-21;' ) ).toBe( true );
		expect( await code( exportModel( context, modelId, 'view' ) ) ).toBe( 'NOT_FOUND' );
		expect( await code( exportModel( context, 'nope', 'ifc' ) ) ).toBe( 'NOT_FOUND' );

	} );

} );

describe( 'placing and showing models', () => {

	it( 'hides a model, moves it, renames it and removes it', async () => {

		const viewer = fakeViewer();
		const context = createContext( await createEngine( null, { viewerApi: viewer } ) );
		const { modelId, sourceId } = await addFakeModel( context, viewer, 'a.ifcview', [ 'a1', 'a2' ] );
		await addFakeModel( context, viewer, 'b.ifcview', [ 'b1' ] );
		await setModelHidden( context, modelId );
		expect( viewer.state().hidden ).toEqual( [ 1, 2 ] );
		await setModelHidden( context, modelId, false );
		expect( viewer.state().hidden ).toEqual( [] );
		await setModelTransform( context, modelId, { aFrame: 'global', a: [ 0, 0, 0 ], b: [ 5, 0, 0 ], rotationDeg: [ 0, 0, 0 ], pivot: [ 0, 0, 0 ] } );
		expect( context.federation.models[ 0 ]!.transform ).toMatchObject( { b: [ 5, 0, 0 ] } );
		expect( viewer.transforms.get( sourceId ) ).toMatchObject( { b: [ 5, 0, 0 ] } );
		renameModel( context, modelId, 'Architecture' );
		expect( listModels( context )[ 0 ]!.name ).toBe( 'Architecture' );
		await removeModel( context, modelId );
		expect( viewer.objects.map( ( row ) => row.guid ) ).toEqual( [ 'b1' ] );
		expect( listModels( context ).map( ( model ) => model.name ) ).toEqual( [ 'b.ifcview' ] );
		expect( context.federation.models ).toHaveLength( 1 );
		expect( await code( setModelHidden( context, modelId ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'renames a model with undo, and removes it for good', async () => {

		const viewer = fakeViewer();
		const context = createContext( await createEngine( null, { viewerApi: viewer } ) );
		attachUndo( context );
		const { modelId } = await addFakeModel( context, viewer, 'a.ifcview', [ 'a1' ] );
		renameModel( context, modelId, 'Architecture' );
		expect( listModels( context )[ 0 ]!.name ).toBe( 'Architecture' );
		undo( context );
		expect( listModels( context )[ 0 ]!.name ).toBe( 'a.ifcview' );
		await removeModel( context, modelId );
		expect( context.federation.models ).toEqual( [] );
		expect( context.undo.undo ).toBe( 0 );

	} );

	it( 'groups models: a hidden group hides its models, a removed group lets them go', async () => {

		const viewer = fakeViewer();
		const context = createContext( await createEngine( null, { viewerApi: viewer } ) );
		const { modelId } = await addFakeModel( context, viewer, 'a.ifcview', [ 'a1' ] );
		const site = addGroup( context, 'Site' );
		const block = addGroup( context, 'Block A', site );
		setModelGroup( context, modelId, block );
		await setGroupHidden( context, site );
		expect( viewer.state().hidden ).toEqual( [ 1 ] );
		await setGroupHidden( context, site, false );
		expect( viewer.state().hidden ).toEqual( [] );
		removeGroup( context, site );
		expect( context.federation.groups ).toEqual( [] );
		expect( context.federation.models[ 0 ]!.groupId ).toBe( '' );

	} );

} );

describe( 'contexts', () => {

	it( 'opens the files of a saved context, and is not dirty', async () => {

		const first = await headless();
		addModel( first.context, await loadIfc( first.engine, await windowWall() ) );
		const files = await filesOf( first.context );
		const { engine, context } = await headless();
		const opened = vi.fn();
		on( context, 'contextOpened', opened );
		const result = await openContext( context, files.map( ( file ) => ( { path: file.name, bytes: file.data } ) ), { label: 'house' } );
		expect( result.modelIds ).toEqual( first.context.federation.models.map( ( model ) => model.id ) );
		expect( result.warnings ).toEqual( [] );
		expect( engineModel( engine, result.modelIds[ 0 ]! )?.file ).not.toBe( null );
		expect( isDirty( context ) ).toBe( false );
		expect( opened ).toHaveBeenCalledWith( { name: result.name, warnings: [] } );

	} );

	it( 'opens a context zip as a model would load, and says which models are missing', async () => {

		const first = await headless();
		addModel( first.context, await loadIfc( first.engine, await windowWall() ) );
		const files = ( await filesOf( first.context ) ).filter( ( file ) => ! file.name.endsWith( '.ifc' ) );
		const { context } = await headless();
		const result = await loadModel( context, new File( [ writeStoredZip( files ) as BlobPart ], 'house.zip' ) );
		expect( result.modelIds ).toEqual( [] );
		expect( result.warnings ).toEqual( [ 'window_wall.ifc: missing window_wall.ifc.' ] );

	} );

	it( 'reads the data of a saved context zip and opens no model', async () => {

		const first = await headless();
		addModel( first.context, await loadIfc( first.engine, await windowWall() ) );
		update( first.context, ( draft ) => {

			draft.plugins.notes = { version: 1, data: { text: 'Check the stair' } };

		} );
		const zip = new File( [ writeStoredZip( await filesOf( first.context ) ) as BlobPart ], 'house.zip' );
		const { engine, context } = await headless();
		const data = await readContextData( zip );
		expect( data.plugins ).toEqual( { notes: { version: 1, data: { text: 'Check the stair' } } } );
		expect( data.federation.models ).toHaveLength( 1 );
		expect( engine.models.size ).toBe( 0 );
		expect( context.models ).toEqual( [] );

	} );

	it( 'describes the context in names and counts', async () => {

		const { engine, context } = await headless();
		const modelId = addModel( context, await loadIfc( engine, await windowWall() ) );
		const description = await describeContext( context );
		expect( description ).toMatchObject( { name: 'federation', dirty: true, views: [], selected: 0, active: null } );
		expect( description.models[ 0 ] ).toMatchObject( { modelId, name: 'window_wall.ifc', schema: 'IFC4' } );

	} );

	it( 'clears everything and starts an empty context', async () => {

		const { viewer, engine, context } = await drawn();
		await loadModel( context, await windowWall() );
		clearContext( context );
		await whenSettled( engine );
		expect( context.models ).toEqual( [] );
		expect( context.federation.models ).toEqual( [] );
		expect( engine.models.size ).toBe( 0 );
		expect( viewer.objects ).toEqual( [] );
		expect( isDirty( context ) ).toBe( false );

	} );

} );
