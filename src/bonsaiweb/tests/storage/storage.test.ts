// This file was generated with the assistance of an AI coding tool.
//
// Storage: a context as files, saved and opened again; where the files go;
// autosave; and the .ifcview cache that loadIfc uses.

import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEngine, whenSettled } from '../../src/engine/index.js';
import { engineModel } from '../../src/engine/engine.js';
import type { NamedBytes } from '../../src/engine/index.js';
import type { ViewCache } from '../../src/engine/types.js';
import { loadModel, openContext } from '../../src/model/index.js';
import { addModel, loadIfc } from '../../src/model/load.js';
import { setColor, setHidden } from '../../src/object/index.js';
import { createContext, isDirty, on, update } from '../../src/context/index.js';
import { autosave, opfsStorage, opfsViewCache, saveContextZip, writeContext } from '../../src/storage/index.js';
import { step } from '../../src/undo/index.js';
import { contextFiles, saveContext } from '../../src/storage/save.js';
import type { Storage } from '../../src/storage/index.js';
import { saveViewpoint } from '../../src/view/index.js';
import { fakeViewer } from '../helpers/fake-viewer.js';
import { inlineWorker } from '../helpers/inline-worker.js';
import { scene } from '../helpers/scene.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );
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

describe( 'saving a context', () => {

	it( 'holds visibility, colours, views, the camera and render settings, and opens again', async () => {

		const { context, viewer, modelId } = await scene();
		await setHidden( context, [ 'a' ] );
		await setColor( context, '#00ff00', [ 'b' ] );
		saveViewpoint( context, 'Entrance' );
		update( context, ( draft ) => {

			draft.render.background = '#101010';

		} );
		update( context, ( draft ) => {

			draft.selection = [ 'b' ];

		} );
		viewer.setCamera( { distance: 12 } );
		const saved = vi.fn();
		on( context, 'contextSaved', saved );
		// a model with no bytes is written with a warning
		const { name, files, warnings } = await saveContext( context );
		expect( name ).toBe( 'federation' );
		expect( warnings.length ).toBe( 1 );
		expect( isDirty( context ) ).toBe( false );
		expect( saved ).toHaveBeenCalledWith( { name: 'federation', warnings } );
		// the page facts are not written
		const json = JSON.parse( new TextDecoder().decode( files.find( ( file ) => file.name.endsWith( '.bonsaiweb.json' ) )!.data ) );
		expect( [ 'models', 'undo', 'lastSave', 'federation' ].filter( ( key ) => key in json ) ).toEqual( [] );
		expect( json.selection ).toEqual( [ 'b' ] );
		const reopened = createContext( await createEngine( null, { viewerApi: fakeViewer() } ) );
		await openContext( reopened, entries( files ) );
		expect( reopened.objects[ modelId ] ).toEqual( context.objects[ modelId ] );
		expect( reopened.views.map( ( view ) => view.name ) ).toEqual( [ 'Entrance' ] );
		expect( reopened.render.background ).toBe( '#101010' );
		expect( reopened.federation.homeView ).toMatchObject( { distance: 12 } );
		// the model has no bytes: the viewer does not draw it, and the saved selection stays
		expect( reopened.selection ).toEqual( [ 'b' ] );
		expect( isDirty( reopened ) ).toBe( false );

	} );

	it( 'writes the live IFC once it was edited, and the bytes as loaded before', async () => {

		const engine = await createEngine( null );
		const context = createContext( engine );
		const source = await windowWall();
		const modelId = addModel( context, await loadIfc( engine, source ) );
		const ifcOf = ( files: Array<{ name: string, data: Uint8Array }> ) => files.find( ( file ) => file.name.endsWith( '.ifc' ) )!;
		expect( ifcOf( contextFiles( context ).files ).data.byteLength ).toBe( source.size );
		const wall = engineModel( engine, modelId )!.file!.byType( 'IfcWall' )[ 0 ]!;
		await step( context, 'Rename', () => wall.set( 'Name', 'Edited wall' ) );
		expect( isDirty( context ) ).toBe( true );
		const { files } = await saveContext( context );
		expect( new TextDecoder().decode( ifcOf( files ).data ) ).toContain( 'Edited wall' );
		expect( isDirty( context ) ).toBe( false );

	} );

	it( 'gives one zip, and writes it to a storage', async () => {

		const engine = await createEngine( null );
		const context = createContext( engine );
		addModel( context, await loadIfc( engine, await windowWall() ) );
		const { file } = await saveContextZip( context );
		expect( file.name ).toBe( 'federation.zip' );
		const storage = memoryStorage();
		expect( await writeContext( context, storage ) ).toEqual( { filename: 'federation.zip', warnings: [] } );
		expect( storage.written[ 0 ]!.filename ).toBe( 'federation.zip' );
		const other = createContext( await createEngine( null ) );
		const opened = await loadModel( other, new File( [ storage.written[ 0 ]!.blob ], 'federation.zip' ) );
		expect( opened.modelIds ).toHaveLength( 1 );

	} );

} );

describe( 'autosave', () => {

	it( 'writes a copy a while after a change, while the context is dirty, and stops', async () => {

		vi.useFakeTimers();
		const engine = await createEngine( null );
		const context = createContext( engine );
		addModel( context, await loadIfc( engine, await windowWall() ) );
		const storage = memoryStorage();
		const stop = autosave( context, storage, { delay: 1000 } );
		update( context, ( draft ) => {

			draft.render.background = '#000001';

		} );
		await vi.advanceTimersByTimeAsync( 1000 );
		expect( storage.written.map( ( file ) => file.filename ) ).toEqual( [ 'federation.zip' ] );
		// a copy marks nothing saved
		expect( isDirty( context ) ).toBe( true );
		stop();
		update( context, ( draft ) => {

			draft.render.background = '#000002';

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
		const context = createContext( engine );
		const [ modelId ] = ( await loadModel( context, await windowWall() ) ).modelIds;
		await vi.waitFor( () => expect( kept.size ).toBe( 1 ) );
		expect( first.calls.some( ( call ) => call[ 0 ] === 'streamBegin' ) ).toBe( true );
		await whenSettled( engine );
		const second = fakeViewer();
		const again = createContext( await createEngine( null, { viewerApi: second, viewCache: cache } ) );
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
