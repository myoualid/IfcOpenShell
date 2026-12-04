// This file was generated with the assistance of an AI coding tool.
//
// The model domain: load a model or a project into a project, list, place,
// hide, group, export and remove models, and start again.

import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { createEngine, markFileEdited, whenSettled } from '../../src/engine/index.js';
import { engineModel } from '../../src/engine/engine.js';
import { writeProjectFiles } from '../../src/project/files/project-files.js';
import { writeStoredZip } from '../../src/project/files/zip.js';
import { addGroup, clearProject, describeProject, exportModel, listModels, loadModel, newModel, openProject, removeGroup, removeModel, renameModel, setGroupHidden, setModelGroup, setModelHidden, setModelTransform } from '../../src/model/index.js';
import { addModel, loadIfc } from '../../src/model/load.js';
import { createProject, isBonsaiError, isDirty, on } from '../../src/project/index.js';
import type { Project } from '../../src/project/index.js';
import { addTestModel, fakeViewer } from '../../src/testing/index.js';
import { run } from '../../src/catalog/index.js';
import { attachUndo, undo } from '../../src/undo/index.js';
import { inlineWorker } from '../helpers/inline-worker.js';

const WINDOW_WALL = new URL( '../../app/files/ifc/window_wall.ifc', import.meta.url );
const windowWall = async (): Promise<File> => new File( [ await readFile( WINDOW_WALL ) ], 'window_wall.ifc' );
const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

async function headless() {

	const engine = await createEngine( null );
	return { engine, project: createProject( engine ) };

}

async function drawn() {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer, createWorker: inlineWorker } );
	return { viewer, engine, project: createProject( engine ) };

}

// The project as the files of a save: [ { path, bytes } ].
async function filesOf( project: Project ) {

	const payload = new Map( project.current.models.map( ( model ) => {

		const held = engineModel( project.engine!, model.id )!;
		return [ model.id, { ifc: held.ifc, view: held.view } ];

	} ) );
	return writeProjectFiles( project.saved, payload ).files;

}

describe( 'loading an .ifc', () => {

	it( 'opens it as a live file with no viewer, and adds it to the project', async () => {

		const { engine, project } = await headless();
		const ready = vi.fn();
		on( project, 'liveIfcReady', ready );
		const loaded = await loadIfc( engine, await windowWall() );
		expect( loaded ).toMatchObject( { name: 'window_wall.ifc', sourceId: null } );
		expect( loaded.file ).not.toBe( null );
		const modelId = addModel( project, loaded );
		expect( project.saved.federation.models ).toMatchObject( [ { id: modelId, path: 'window_wall.ifc', displayName: 'window_wall.ifc' } ] );
		expect( project.current.models ).toMatchObject( [ { id: modelId, name: 'window_wall.ifc', live: true } ] );
		expect( ready ).toHaveBeenCalledWith( { modelId, name: 'window_wall.ifc' } );
		expect( listModels( project ) ).toEqual( [ { modelId, name: 'window_wall.ifc', visible: true, live: true, edited: false } ] );

	} );

	it( 'streams its geometry into the viewer, and keeps the .ifcview the viewer writes', async () => {

		const { viewer, engine, project } = await drawn();
		const opened = await loadModel( project, await windowWall() );
		const [ modelId ] = opened.modelIds;
		expect( opened ).toMatchObject( { name: 'window_wall.ifc', warnings: [] } );
		expect( viewer.objects.length ).toBeGreaterThan( 0 );
		expect( viewer.objects.every( ( row ) => row.guid ) ).toBe( true );
		expect( project.current.models ).toMatchObject( [ { id: modelId, drawn: true, live: true } ] );
		await vi.waitFor( () => expect( engineModel( engine, modelId! )?.view?.name ).toBe( 'window_wall.ifcview' ) );
		expect( ( await exportModel( project, modelId!, 'view' ) ).name ).toBe( 'window_wall.ifcview' );
		expect( ( await exportModel( project, modelId!, 'zip' ) ).name ).toBe( 'window_wall.zip' );

	} );

	it( 'opens a model zip (an .ifc and its .ifcview, no .ifcfed) as one more model', async () => {

		const { engine, project } = await drawn();
		const [ first ] = ( await loadModel( project, await windowWall() ) ).modelIds;
		await vi.waitFor( () => expect( engineModel( engine, first! )?.view ).toBeTruthy() );
		const zip = await exportModel( project, first!, 'zip' );
		const opened = await loadModel( project, zip );
		expect( opened ).toMatchObject( { name: 'window_wall.zip', warnings: [] } );
		expect( opened.modelIds ).toHaveLength( 1 );
		expect( project.current.models.map( ( model ) => model.id ) ).toEqual( [ first, opened.modelIds[ 0 ] ] );
		expect( project.current.models[ 1 ] ).toMatchObject( { name: 'window_wall.ifc', live: true } );
		expect( await code( loadModel( project, new File( [ writeStoredZip( [ { name: 'notes.txt', data: new Uint8Array( 1 ) } ] ) as BlobPart ], 'notes.zip' ) ) ) ).toBe( 'INVALID_ARGUMENT' );

	} );

	it( 'refuses a file that is no model and no project', async () => {

		const { project } = await drawn();
		expect( await code( loadModel( project, new File( [ 'x' ], 'notes.txt' ) ) ) ).toBe( 'INVALID_ARGUMENT' );

	} );

} );

describe( 'a new model', () => {

	it( 'is a blank IFC4 file with a name of its own', async () => {

		const { project } = await drawn();
		expect( await newModel( project ) ).toMatchObject( { name: 'Project.ifc' } );
		expect( await newModel( project ) ).toMatchObject( { name: 'Project 2.ifc' } );
		expect( listModels( project ).map( ( model ) => [ model.name, model.live ] ) ).toEqual( [[ 'Project.ifc', true ], [ 'Project 2.ifc', true ]] );

	} );

} );

describe( 'exporting', () => {

	it( 'gives the bytes as loaded until an edit, then the live file written out', async () => {

		const { engine, project } = await headless();
		const source = await windowWall();
		const modelId = addModel( project, await loadIfc( engine, source ) );
		const ifc = await exportModel( project, modelId, 'ifc' );
		expect( ifc.name ).toBe( 'window_wall.ifc' );
		expect( ifc.size ).toBe( source.size );
		markFileEdited( project, modelId );
		expect( listModels( project )[ 0 ]!.edited ).toBe( true );
		expect( ( await ( await exportModel( project, modelId, 'ifc' ) ).text() ).startsWith( 'ISO-10303-21;' ) ).toBe( true );
		expect( await code( exportModel( project, modelId, 'view' ) ) ).toBe( 'NOT_FOUND' );
		expect( await code( exportModel( project, 'nope', 'ifc' ) ) ).toBe( 'NOT_FOUND' );

	} );

} );

describe( 'placing and showing models', () => {

	it( 'hides a model, moves it, renames it and removes it', async () => {

		const viewer = fakeViewer();
		const project = createProject( await createEngine( null, { viewerApi: viewer } ) );
		const { modelId, sourceId } = await addTestModel( project, viewer, 'a.ifcview', [ 'a1', 'a2' ] );
		await addTestModel( project, viewer, 'b.ifcview', [ 'b1' ] );
		await setModelHidden( project, modelId );
		expect( viewer.state().hidden ).toEqual( [ 1, 2 ] );
		await setModelHidden( project, modelId, false );
		expect( viewer.state().hidden ).toEqual( [] );
		await setModelTransform( project, modelId, { aFrame: 'global', a: [ 0, 0, 0 ], b: [ 5, 0, 0 ], rotationDeg: [ 0, 0, 0 ], pivot: [ 0, 0, 0 ] } );
		expect( project.saved.federation.models[ 0 ]!.transform ).toMatchObject( { b: [ 5, 0, 0 ] } );
		expect( viewer.transforms.get( sourceId ) ).toMatchObject( { b: [ 5, 0, 0 ] } );
		renameModel( project, modelId, 'Architecture' );
		expect( listModels( project )[ 0 ]!.name ).toBe( 'Architecture' );
		await removeModel( project, modelId );
		expect( viewer.objects.map( ( row ) => row.guid ) ).toEqual( [ 'b1' ] );
		expect( listModels( project ).map( ( model ) => model.name ) ).toEqual( [ 'b.ifcview' ] );
		expect( project.saved.federation.models ).toHaveLength( 1 );
		expect( await code( setModelHidden( project, modelId ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'renames a model by name with undo, and removes it for good', async () => {

		const viewer = fakeViewer();
		const project = createProject( await createEngine( null, { viewerApi: viewer } ) );
		attachUndo( project );
		const { modelId } = await addTestModel( project, viewer, 'a.ifcview', [ 'a1' ] );
		await run( project, 'model.rename', { modelId, name: 'Architecture' } );
		expect( listModels( project )[ 0 ]!.name ).toBe( 'Architecture' );
		undo( project );
		expect( listModels( project )[ 0 ]!.name ).toBe( 'a.ifcview' );
		await run( project, 'model.remove', { modelId } );
		expect( project.saved.federation.models ).toEqual( [] );
		expect( project.current.undo.undo ).toBe( 0 );

	} );

	it( 'groups models: a hidden group hides its models, a removed group lets them go', async () => {

		const viewer = fakeViewer();
		const project = createProject( await createEngine( null, { viewerApi: viewer } ) );
		const { modelId } = await addTestModel( project, viewer, 'a.ifcview', [ 'a1' ] );
		const site = addGroup( project, 'Site' );
		const block = addGroup( project, 'Block A', site );
		setModelGroup( project, modelId, block );
		await setGroupHidden( project, site );
		expect( viewer.state().hidden ).toEqual( [ 1 ] );
		await setGroupHidden( project, site, false );
		expect( viewer.state().hidden ).toEqual( [] );
		removeGroup( project, site );
		expect( project.saved.federation.groups ).toEqual( [] );
		expect( project.saved.federation.models[ 0 ]!.groupId ).toBe( '' );

	} );

} );

describe( 'projects', () => {

	it( 'opens the files of a saved project, and is not dirty', async () => {

		const first = await headless();
		addModel( first.project, await loadIfc( first.engine, await windowWall() ) );
		const files = await filesOf( first.project );
		const { engine, project } = await headless();
		const opened = vi.fn();
		on( project, 'projectOpened', opened );
		const result = await openProject( project, files.map( ( file ) => ( { path: file.name, bytes: file.data } ) ), { label: 'house' } );
		expect( result.modelIds ).toEqual( first.project.saved.federation.models.map( ( model ) => model.id ) );
		expect( result.warnings ).toEqual( [] );
		expect( engineModel( engine, result.modelIds[ 0 ]! )?.file ).not.toBe( null );
		expect( isDirty( project ) ).toBe( false );
		expect( opened ).toHaveBeenCalledWith( { name: result.name, warnings: [] } );

	} );

	it( 'opens a project zip as a model would load, and says which models are missing', async () => {

		const first = await headless();
		addModel( first.project, await loadIfc( first.engine, await windowWall() ) );
		const files = ( await filesOf( first.project ) ).filter( ( file ) => ! file.name.endsWith( '.ifc' ) );
		const { project } = await headless();
		const result = await loadModel( project, new File( [ writeStoredZip( files ) as BlobPart ], 'house.zip' ) );
		expect( result.modelIds ).toEqual( [] );
		expect( result.warnings ).toEqual( [ 'window_wall.ifc: missing window_wall.ifc.' ] );

	} );

	it( 'describes the project in names and counts', async () => {

		const { engine, project } = await headless();
		const modelId = addModel( project, await loadIfc( engine, await windowWall() ) );
		const description = await describeProject( project );
		expect( description ).toMatchObject( { project: 'project', dirty: true, views: [], selected: 0, active: null } );
		expect( description.models[ 0 ] ).toMatchObject( { modelId, name: 'window_wall.ifc', schema: 'IFC4' } );

	} );

	it( 'clears everything and starts an empty project', async () => {

		const { viewer, engine, project } = await drawn();
		await loadModel( project, await windowWall() );
		clearProject( project );
		await whenSettled( engine );
		expect( project.current.models ).toEqual( [] );
		expect( project.saved.federation.models ).toEqual( [] );
		expect( engine.models.size ).toBe( 0 );
		expect( viewer.objects ).toEqual( [] );
		expect( isDirty( project ) ).toBe( false );

	} );

} );
