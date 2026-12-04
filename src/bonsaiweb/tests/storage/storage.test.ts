// This file was generated with the assistance of an AI coding tool.
//
// Storage: a project as files, saved and opened again; where the files go;
// autosave; and the .ifcview cache that loadIfc uses.

import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEngine, markFileEdited, whenSettled } from '../../src/engine/index.js';
import { engineModel } from '../../src/engine/engine.js';
import type { NamedBytes } from '../../src/engine/index.js';
import type { ViewCache } from '../../src/engine/types.js';
import { loadModel, openProject } from '../../src/model/index.js';
import { addModel, loadIfc } from '../../src/model/load.js';
import { setColor, setHidden } from '../../src/object/index.js';
import { createProject, isDirty, on, update } from '../../src/project/index.js';
import { autosave, opfsStorage, opfsViewCache, saveProjectZip, writeProject } from '../../src/storage/index.js';
import { projectFiles, saveProject } from '../../src/storage/save.js';
import type { Storage } from '../../src/storage/index.js';
import { saveViewpoint } from '../../src/view/index.js';
import { fakeViewer } from '../../src/testing/fake-viewer.js';
import { inlineWorker } from '../helpers/inline-worker.js';
import { scene } from '../helpers/scene.js';

const WINDOW_WALL = new URL( '../../app/files/ifc/window_wall.ifc', import.meta.url );
const windowWall = async (): Promise<File> => new File( [ await readFile( WINDOW_WALL ) ], 'window_wall.ifc' );
const entries = ( files: Array<{ name: string, data: Uint8Array }> ) => files.map( ( file ) => ( { path: file.name, bytes: file.data } ) );

// A storage that keeps what it is given.
function memoryStorage(): Storage & { written: Array<{ filename: string, blob: Blob }> } {

	const written: Array<{ filename: string, blob: Blob }> = [];
	return {
		name: 'memory',
		written,
		async write( file ) {

			written.push( file );
			return true;

		},
		read: async () => null,
	};

}

afterEach( () => {

	vi.useRealTimers();

} );

describe( 'saving a project', () => {

	it( 'holds visibility, colours, views, the camera and render settings, and opens again', async () => {

		const { project, viewer, modelId } = await scene();
		await setHidden( project, [ 'a' ] );
		await setColor( project, [ 'b' ], '#00ff00' );
		saveViewpoint( project, 'Entrance' );
		update( project, ( draft ) => {

			draft.saved.render.background = '#101010';

		} );
		viewer.setCamera( { distance: 12 } );
		const saved = vi.fn();
		on( project, 'projectSaved', saved );
		// a model with no bytes is written with a warning
		const { name, files, warnings } = await saveProject( project );
		expect( name ).toBe( 'project' );
		expect( warnings.length ).toBe( 1 );
		expect( isDirty( project ) ).toBe( false );
		expect( saved ).toHaveBeenCalledWith( { name: 'project', warnings } );
		const reopened = createProject( await createEngine( null, { viewerApi: fakeViewer() } ) );
		await openProject( reopened, entries( files ) );
		expect( reopened.saved.objects[ modelId ] ).toEqual( project.saved.objects[ modelId ] );
		expect( reopened.saved.views.map( ( view ) => view.name ) ).toEqual( [ 'Entrance' ] );
		expect( reopened.saved.render.background ).toBe( '#101010' );
		expect( reopened.saved.federation.homeView ).toMatchObject( { distance: 12 } );

	} );

	it( 'writes the live IFC once it was edited, and the bytes as loaded before', async () => {

		const engine = await createEngine( null );
		const project = createProject( engine );
		const source = await windowWall();
		const modelId = addModel( project, await loadIfc( engine, source ) );
		const ifcOf = ( files: Array<{ name: string, data: Uint8Array }> ) => files.find( ( file ) => file.name.endsWith( '.ifc' ) )!;
		expect( ifcOf( projectFiles( project ).files ).data.byteLength ).toBe( source.size );
		const wall = engineModel( engine, modelId )!.file!.byType( 'IfcWall' )[ 0 ]!;
		wall.set( 'Name', 'Edited wall' );
		markFileEdited( project, modelId );
		expect( isDirty( project ) ).toBe( true );
		const { files } = await saveProject( project );
		expect( new TextDecoder().decode( ifcOf( files ).data ) ).toContain( 'Edited wall' );
		expect( isDirty( project ) ).toBe( false );

	} );

	it( 'gives one zip, and writes it to a storage', async () => {

		const engine = await createEngine( null );
		const project = createProject( engine );
		addModel( project, await loadIfc( engine, await windowWall() ) );
		const { file } = await saveProjectZip( project );
		expect( file.name ).toBe( 'project.zip' );
		const storage = memoryStorage();
		expect( await writeProject( project, storage ) ).toEqual( { filename: 'project.zip', warnings: [] } );
		expect( storage.written[ 0 ]!.filename ).toBe( 'project.zip' );
		const other = createProject( await createEngine( null ) );
		const opened = await loadModel( other, new File( [ storage.written[ 0 ]!.blob ], 'project.zip' ) );
		expect( opened.modelIds ).toHaveLength( 1 );

	} );

} );

describe( 'autosave', () => {

	it( 'writes a copy a while after a change, while the project is dirty, and stops', async () => {

		vi.useFakeTimers();
		const engine = await createEngine( null );
		const project = createProject( engine );
		addModel( project, await loadIfc( engine, await windowWall() ) );
		const storage = memoryStorage();
		const stop = autosave( project, storage, { delay: 1000 } );
		update( project, ( draft ) => {

			draft.saved.render.background = '#000001';

		} );
		await vi.advanceTimersByTimeAsync( 1000 );
		expect( storage.written.map( ( file ) => file.filename ) ).toEqual( [ 'project.zip' ] );
		// a copy marks nothing saved
		expect( isDirty( project ) ).toBe( true );
		stop();
		update( project, ( draft ) => {

			draft.saved.render.background = '#000002';

		} );
		await vi.advanceTimersByTimeAsync( 1000 );
		expect( storage.written ).toHaveLength( 1 );

	} );

} );

describe( 'the .ifcview cache', () => {

	it( 'keeps the .ifcview of a stream, and draws it in place of the next stream', async () => {

		const kept = new Map<number, NamedBytes>();
		const cache: ViewCache = {
			get: async ( ifc ) => kept.get( ifc.byteLength ) ?? null,
			put: async ( ifc, view ) => void kept.set( ifc.byteLength, view ),
		};
		const first = fakeViewer();
		const engine = await createEngine( null, { viewerApi: first, createWorker: inlineWorker, viewCache: cache } );
		const project = createProject( engine );
		const [ modelId ] = ( await loadModel( project, await windowWall() ) ).modelIds;
		await vi.waitFor( () => expect( kept.size ).toBe( 1 ) );
		expect( first.calls.some( ( call ) => call[ 0 ] === 'streamBegin' ) ).toBe( true );
		await whenSettled( engine );
		const second = fakeViewer();
		const again = createProject( await createEngine( null, { viewerApi: second, viewCache: cache } ) );
		await loadModel( again, await windowWall() );
		expect( second.calls.filter( ( call ) => call[ 0 ] === 'streamBegin' ) ).toEqual( [] );
		expect( second.calls ).toContainEqual( [ 'addFile', 'window_wall.ifcview', { replace: true } ] );
		expect( modelId ).toBeTruthy();

	} );

	it( 'does nothing where the browser has no private file system', async () => {

		expect( opfsStorage().supported ).toBe( false );
		expect( await opfsViewCache().get( new Uint8Array( [ 1 ] ) ) ).toBe( null );

	} );

} );
