// This file was generated with the assistance of an AI coding tool.
//
// The engine: the viewer, the open IFC files and the worker of a page. The
// viewer follows context; clicks and loads come back into
// context and the signals.

import { describe, expect, it, vi } from 'vitest';
import { createEngine, destroyEngine, whenSettled } from '../../src/engine/index.js';
import { engineModel, setModelAssemblies, trackModel } from '../../src/engine/engine.js';
import { createContext, isDirty, on, update } from '../../src/context/index.js';
import { dataOf, markSaved, replaceData } from '../../src/context/context.js';
import { addLocalModel } from '../../src/model/load.js';
import { setObjectsColor, setObjectsVisible } from '../../src/object/state.js';
import { fakeViewer } from '../helpers/fake-viewer.js';

import { scene, tick } from '../helpers/scene.js';

describe( 'createEngine', () => {

	it( 'makes a headless engine with no viewer', async () => {

		const engine = await createEngine( null );
		expect( engine.viewer ).toBe( null );
		expect( engine.alive ).toBe( true );
		const context = createContext( engine );
		expect( context.engine ).toBe( engine );
		update( context, ( draft ) => { draft.render.background = '#ffffff'; } );
		await whenSettled( engine );
		destroyEngine( engine );
		expect( engine.alive ).toBe( false );

	} );

	it( 'gives two engines nothing in common', async () => {

		const a = await createEngine( null, { viewerApi: fakeViewer() } );
		const b = await createEngine( null, { viewerApi: fakeViewer() } );
		expect( a.models ).not.toBe( b.models );
		expect( a.viewer ).not.toBe( b.viewer );
		destroyEngine( a );
		expect( b.alive ).toBe( true );
		destroyEngine( b );

	} );

} );

describe( 'the viewer follows context', () => {

	it( 'applies the unit, the origin and the render settings', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const context = createContext( engine );
		update( context, ( draft ) => {

			draft.federation.unit = { name: 'METRE', prefix: 'MILLI' };
			draft.federation.origin = { xyz: [ 1, 2, 3 ], rzDeg: 5 };
			draft.render.background = '#123456';

		} );
		await whenSettled( engine );
		expect( viewer.unit ).toEqual( { name: 'METRE', prefix: 'MILLI' } );
		expect( viewer.origin ).toEqual( { xyz: [ 1, 2, 3 ], rzDeg: 5, explicit: true } );
		expect( viewer.render.background ).toBe( '#123456' );
		update( context, ( draft ) => { draft.federation.origin = null; } );
		await whenSettled( engine );
		expect( viewer.origin ).toEqual( { xyz: [ 0, 0, 0 ], rzDeg: 0, explicit: false } );
		destroyEngine( engine );

	} );

	it( 'hides and colours objects by GlobalId, and shows them again', async () => {

		const { viewer, engine, context, modelId } = await scene();
		update( context, ( draft ) => setObjectsVisible( draft, new Map( [[ modelId, [ 'b' ]]] ), false ) );
		update( context, ( draft ) => setObjectsColor( draft, new Map( [[ modelId, [ 'a' ]]] ), '#ff0000' ) );
		await whenSettled( engine );
		expect( viewer.state() ).toEqual( { hidden: [ 2 ], colors: { 1: '#ff0000' } } );
		update( context, ( draft ) => setObjectsVisible( draft, new Map( [[ modelId, [ 'b' ]]] ), true ) );
		update( context, ( draft ) => setObjectsColor( draft, new Map( [[ modelId, [ 'a' ]]] ), null ) );
		await whenSettled( engine );
		expect( viewer.state() ).toEqual( { hidden: [], colors: {} } );
		destroyEngine( engine );

	} );

	it( 'counts no change when the viewer reports back the selection the context gave it', async () => {

		const { viewer, engine, context } = await scene();
		// an open: the saved selection, no active element, nothing to save
		replaceData( context, { ...dataOf( context ), selection: [ 'b' ] }, { revision: 0 } );
		markSaved( context );
		await whenSettled( engine );
		await tick();
		expect( viewer.getSelection() ).toEqual( [ 2 ] );
		expect( context.active ).toBe( null );
		expect( isDirty( context ) ).toBe( false );
		destroyEngine( engine );

	} );

	it( 'sends nothing for a part of the data that keeps its reference', async () => {

		const { viewer, engine, context, modelId } = await scene();
		update( context, ( draft ) => setObjectsVisible( draft, new Map( [[ modelId, [ 'b' ]]] ), false ) );
		update( context, ( draft ) => setObjectsColor( draft, new Map( [[ modelId, [ 'a' ]]] ), '#ff0000' ) );
		await whenSettled( engine );
		const setVisible = vi.spyOn( viewer, 'setVisible' );
		const setColor = vi.spyOn( viewer, 'setColor' );
		update( context, ( draft ) => { draft.render.background = '#abcdef'; } );
		await whenSettled( engine );
		expect( setVisible ).not.toHaveBeenCalled();
		expect( setColor ).not.toHaveBeenCalled();
		destroyEngine( engine );

	} );

	it( 'hides a whole model, and applies a transform', async () => {

		const { viewer, engine, context, sourceId } = await scene();
		update( context, ( draft ) => {

			const model = draft.federation.models[ 0 ]!;
			model.visible = false;
			model.transform = { aFrame: 'ModelGlobal', a: [ 1, 0, 0 ], b: [ 5, 0, 0 ], rxyzDeg: [ 0, 0, 0 ], pivot: [ 0, 0, 0 ] };

		} );
		await whenSettled( engine );
		expect( viewer.state().hidden ).toEqual( [ 1, 2, 3 ] );
		expect( viewer.transforms.get( sourceId ) ).toMatchObject( { aFrame: 'global', b: [ 5, 0, 0 ] } );
		destroyEngine( engine );

	} );

	it( 'applies what the context says to a model as it is drawn', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const context = createContext( engine );
		const loaded = vi.fn();
		on( context, 'modelLoaded', loaded );
		let modelId = '';
		update( context, ( draft ) => {

			modelId = addLocalModel( draft, 'house.ifcview' );
			setObjectsVisible( draft, new Map( [[ modelId, [ 'c' ]]] ), false );

		} );
		const sourceId = await viewer.addFile( { name: 'house.ifcview' } as File );
		trackModel( context, { modelId, name: 'house.ifcview', sourceId } );
		expect( context.models[ 0 ]!.drawn ).toBe( false );
		viewer.arrive( sourceId, [ 'a', 'b', 'c' ] );
		await whenSettled( engine );
		expect( context.models[ 0 ]!.drawn ).toBe( true );
		expect( loaded ).toHaveBeenCalledWith( { modelId } );
		expect( viewer.state().hidden ).toEqual( [ 3 ] );
		destroyEngine( engine );

	} );

	it( 'gives the assemblies and the home view to the viewer when it reports the model drawn', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const context = createContext( engine );
		let modelId = '';
		update( context, ( draft ) => { modelId = addLocalModel( draft, 'house.ifcview' ); } );
		const sourceId = await viewer.addFile( { name: 'house.ifcview' } as File );
		trackModel( context, { modelId, name: 'house.ifcview', sourceId } );
		setModelAssemblies( context, modelId, [ { objects: [ 'a', 'b' ] } ] );
		engine.homeView = { target: [ 1, 2, 3 ], distance: 9, yaw: 0, pitch: 0 };
		await whenSettled( engine );
		expect( viewer.assemblies.has( sourceId ) ).toBe( false );
		viewer.arrive( sourceId, [ 'a', 'b' ] );
		await whenSettled( engine );
		expect( viewer.assemblies.get( sourceId ) ).toEqual( [ { objects: [ 'a', 'b' ] } ] );
		expect( viewer.getCamera() ).toMatchObject( { target: [ 1, 2, 3 ], distance: 9 } );
		expect( engine.homeView ).toBe( null );
		destroyEngine( engine );

	} );

	it( 'adopts a model that the viewer drew before it was tracked', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const context = createContext( engine );
		const sourceId = await viewer.loadObjects( 'early.ifcview', [ 'x' ] );
		let modelId = '';
		update( context, ( draft ) => { modelId = addLocalModel( draft, 'early.ifcview' ); } );
		trackModel( context, { modelId, name: 'early.ifcview', sourceId } );
		await whenSettled( engine );
		expect( context.models[ 0 ]!.drawn ).toBe( true );
		destroyEngine( engine );

	} );

} );

describe( 'the viewer reports into context', () => {

	it( 'fills the mouse preset and the flags of a new context, which stays clean', async () => {

		const context = createContext( await createEngine( null, { viewerApi: fakeViewer() } ) );
		expect( context.navPreset ).toBe( 'blender' );
		expect( isDirty( context ) ).toBe( false );
		destroyEngine( context.engine! );

	} );

	it( 'gives the selection and the active object with its GlobalId and model', async () => {

		const { viewer, engine, context, modelId } = await scene();
		viewer.click( 2 );
		await tick();
		expect( context.selection ).toEqual( [ 'b' ] );
		expect( context.active ).toMatchObject( { guid: 'b', modelId } );
		expect( Object.keys( context.active! ).sort() ).toEqual( [ 'guid', 'modelId', 'name', 'type' ] );
		viewer.setSelection( [] );
		await tick();
		expect( context.active ).toBe( null );
		destroyEngine( engine );

	} );

	it( 'keeps the engine record and the current record of a model apart', async () => {

		const { engine, context, modelId, sourceId } = await scene();
		expect( engineModel( engine, modelId ) ).toMatchObject( { modelId, sourceId, file: null } );
		expect( context.models ).toEqual( [ { id: modelId, name: 'house.ifcview', live: false, drawn: true, viewStale: false, revision: 0 } ] );
		destroyEngine( engine );

	} );

} );

describe( 'destroyEngine', () => {

	it( 'ends the viewer, disposes the open files and stops following the context', async () => {

		const { viewer, engine, context, modelId } = await scene();
		const dispose = vi.fn();
		engineModel( engine, modelId )!.file = { dispose } as never;
		destroyEngine( engine );
		expect( viewer.calls ).toContainEqual( [ 'destroy' ] );
		expect( dispose ).toHaveBeenCalledTimes( 1 );
		expect( engine.models.size ).toBe( 0 );
		expect( context.watchers.size ).toBe( 0 );
		update( context, ( draft ) => { draft.render.background = '#000000'; } );
		await whenSettled( engine );
		expect( viewer.render.background ).toBeUndefined();
		destroyEngine( engine );

	} );

} );
