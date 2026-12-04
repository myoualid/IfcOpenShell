// This file was generated with the assistance of an AI coding tool.
//
// The engine: the viewer, the open IFC files and the worker of a page. The
// viewer follows project.saved; clicks and loads come back into
// project.current and the signals.

import { describe, expect, it, vi } from 'vitest';
import { createEngine, destroyEngine, whenSettled } from '../../src/engine/index.js';
import { engineModel, trackModel } from '../../src/engine/engine.js';
import { createProject, on, update } from '../../src/project/index.js';
import { addLocalModel, setObjectsColor, setObjectsVisible } from '../../src/project/saved.js';
import { fakeViewer } from '../../src/testing/fake-viewer.js';

const tick = () => new Promise( ( done ) => setTimeout( done, 0 ) );

async function scene( guids = [ 'a', 'b', 'c' ] ) {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer } );
	const project = createProject( engine );
	const sourceId = await viewer.addFile( { name: 'house.ifcview' } as File );
	let modelId = '';
	update( project, ( draft ) => { modelId = addLocalModel( draft.saved, 'house.ifcview' ); } );
	trackModel( project, { modelId, name: 'house.ifcview', sourceId } );
	viewer.arrive( sourceId, guids );
	await whenSettled( engine );
	return { viewer, engine, project, modelId, sourceId };

}

describe( 'createEngine', () => {

	it( 'makes a headless engine with no viewer', async () => {

		const engine = await createEngine( null );
		expect( engine.viewer ).toBe( null );
		expect( engine.alive ).toBe( true );
		const project = createProject( engine );
		expect( project.engine ).toBe( engine );
		update( project, ( draft ) => { draft.saved.render.background = '#ffffff'; } );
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

describe( 'the viewer follows project.saved', () => {

	it( 'applies the unit, the origin and the render settings', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const project = createProject( engine );
		update( project, ( draft ) => {

			draft.saved.federation.unit = { name: 'METRE', prefix: 'MILLI' };
			draft.saved.federation.origin = { xyz: [ 1, 2, 3 ], rzDeg: 5 };
			draft.saved.render.background = '#123456';

		} );
		await whenSettled( engine );
		expect( viewer.unit ).toEqual( { name: 'METRE', prefix: 'MILLI' } );
		expect( viewer.origin ).toEqual( { xyz: [ 1, 2, 3 ], rzDeg: 5, explicit: true } );
		expect( viewer.render.background ).toBe( '#123456' );
		update( project, ( draft ) => { draft.saved.federation.origin = null; } );
		await whenSettled( engine );
		expect( viewer.origin ).toEqual( { xyz: [ 0, 0, 0 ], rzDeg: 0, explicit: false } );
		destroyEngine( engine );

	} );

	it( 'hides and colours objects by GlobalId, and shows them again', async () => {

		const { viewer, engine, project, modelId } = await scene();
		update( project, ( draft ) => setObjectsVisible( draft.saved, new Map( [[ modelId, [ 'b' ]]] ), false ) );
		update( project, ( draft ) => setObjectsColor( draft.saved, new Map( [[ modelId, [ 'a' ]]] ), '#ff0000' ) );
		await whenSettled( engine );
		expect( viewer.state() ).toEqual( { hidden: [ 2 ], colors: { 1: '#ff0000' } } );
		update( project, ( draft ) => setObjectsVisible( draft.saved, new Map( [[ modelId, [ 'b' ]]] ), true ) );
		update( project, ( draft ) => setObjectsColor( draft.saved, new Map( [[ modelId, [ 'a' ]]] ), null ) );
		await whenSettled( engine );
		expect( viewer.state() ).toEqual( { hidden: [], colors: {} } );
		destroyEngine( engine );

	} );

	it( 'hides a whole model, and applies a transform', async () => {

		const { viewer, engine, project, sourceId } = await scene();
		update( project, ( draft ) => {

			const model = draft.saved.federation.models[ 0 ]!;
			model.visible = false;
			model.transform = { aFrame: 'ModelGlobal', a: [ 1, 0, 0 ], b: [ 5, 0, 0 ], rxyzDeg: [ 0, 0, 0 ], pivot: [ 0, 0, 0 ] };

		} );
		await whenSettled( engine );
		expect( viewer.state().hidden ).toEqual( [ 1, 2, 3 ] );
		expect( viewer.transforms.get( sourceId ) ).toMatchObject( { aFrame: 'global', b: [ 5, 0, 0 ] } );
		destroyEngine( engine );

	} );

	it( 'applies what the project says to a model as it is drawn', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const project = createProject( engine );
		const loaded = vi.fn();
		on( project, 'modelLoaded', loaded );
		let modelId = '';
		update( project, ( draft ) => {

			modelId = addLocalModel( draft.saved, 'house.ifcview' );
			setObjectsVisible( draft.saved, new Map( [[ modelId, [ 'c' ]]] ), false );

		} );
		const sourceId = await viewer.addFile( { name: 'house.ifcview' } as File );
		trackModel( project, { modelId, name: 'house.ifcview', sourceId } );
		expect( project.current.models[ 0 ]!.drawn ).toBe( false );
		viewer.arrive( sourceId, [ 'a', 'b', 'c' ] );
		await whenSettled( engine );
		expect( project.current.models[ 0 ]!.drawn ).toBe( true );
		expect( loaded ).toHaveBeenCalledWith( { modelId } );
		expect( viewer.state().hidden ).toEqual( [ 3 ] );
		destroyEngine( engine );

	} );

	it( 'adopts a model that the viewer drew before it was tracked', async () => {

		const viewer = fakeViewer();
		const engine = await createEngine( null, { viewerApi: viewer } );
		const project = createProject( engine );
		const sourceId = await viewer.loadObjects( 'early.ifcview', [ 'x' ] );
		let modelId = '';
		update( project, ( draft ) => { modelId = addLocalModel( draft.saved, 'early.ifcview' ); } );
		trackModel( project, { modelId, name: 'early.ifcview', sourceId } );
		await whenSettled( engine );
		expect( project.current.models[ 0 ]!.drawn ).toBe( true );
		destroyEngine( engine );

	} );

} );

describe( 'the viewer reports into project.current', () => {

	it( 'gives the selection and the active object with its GlobalId and model', async () => {

		const { viewer, engine, project, modelId } = await scene();
		viewer.click( 2 );
		await tick();
		expect( project.current.selection ).toEqual( [ 'b' ] );
		expect( project.current.active ).toMatchObject( { guid: 'b', modelId } );
		expect( Object.keys( project.current.active! ).sort() ).toEqual( [ 'guid', 'modelId', 'name', 'type' ] );
		viewer.setSelection( [] );
		await tick();
		expect( project.current.active ).toBe( null );
		destroyEngine( engine );

	} );

	it( 'keeps the engine record and the current record of a model apart', async () => {

		const { engine, project, modelId, sourceId } = await scene();
		expect( engineModel( engine, modelId ) ).toMatchObject( { modelId, sourceId, file: null } );
		expect( project.current.models ).toEqual( [ { id: modelId, name: 'house.ifcview', live: false, drawn: true, viewStale: false, revision: 0 } ] );
		destroyEngine( engine );

	} );

} );

describe( 'destroyEngine', () => {

	it( 'ends the viewer, disposes the open files and stops following the project', async () => {

		const { viewer, engine, project, modelId } = await scene();
		const dispose = vi.fn();
		engineModel( engine, modelId )!.file = { dispose } as never;
		destroyEngine( engine );
		expect( viewer.calls ).toContainEqual( [ 'destroy' ] );
		expect( dispose ).toHaveBeenCalledTimes( 1 );
		expect( engine.models.size ).toBe( 0 );
		expect( project.watchers.size ).toBe( 0 );
		update( project, ( draft ) => { draft.saved.render.background = '#000000'; } );
		await whenSettled( engine );
		expect( viewer.render.background ).toBeUndefined();
		destroyEngine( engine );

	} );

} );
