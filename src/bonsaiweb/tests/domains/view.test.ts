// This file was generated with the assistance of an AI coding tool.
//
// The view domains: the camera, the overlays, the shading and the snapshot
// (view); the named views (viewpoint); the world, units and false origin
// (scene).

import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine/index.js';
import { createProject, isBonsaiError } from '../../src/project/index.js';
import { setGeoreference, setUnits, setWorld } from '../../src/scene/index.js';
import { fitView, frame, getCamera, look, setCamera, setClipping, setOverlay, setShading, snapshot } from '../../src/view/index.js';
import { removeView, restoreView, saveView, setHomeView } from '../../src/viewpoint/index.js';
import { scene } from '../helpers/scene.js';

const code = ( fn: () => unknown ): string => {

	try {

		fn();
		return 'returned';

	} catch ( error ) {

		return isBonsaiError( error ) ? error.code : String( error );

	}

};

describe( 'the camera', () => {

	it( 'fits, frames, looks from a side and moves', async () => {

		const { project, viewer } = await scene();
		fitView( project );
		viewer.setSelection( [ 1 ] );
		frame( project );
		expect( viewer.calls ).toContainEqual( [ 'viewAll' ] );
		expect( viewer.calls ).toContainEqual( [ 'frameSelection', [ 1 ]] );
		look( project, 'TOP' );
		expect( viewer.look ).toBe( 4 );
		look( project, 2 );
		expect( viewer.look ).toBe( 2 );
		expect( code( () => look( project, 'UP' as 'TOP' ) ) ).toBe( 'INVALID_ARGUMENT' );
		setCamera( project, { distance: 10 } );
		expect( getCamera( project ) ).toMatchObject( { distance: 10, yaw: 45 } );

	} );

	it( 'needs a viewer', async () => {

		const project = createProject( await createEngine( null ) );
		expect( code( () => fitView( project ) ) ).toBe( 'NOT_ALLOWED' );

	} );

} );

describe( 'overlays, clipping and shading', () => {

	it( 'changes only the overlays given', async () => {

		const { project, viewer } = await scene();
		setOverlay( project, { grid: false, originAxes: true } );
		expect( viewer.flags ).toMatchObject( { grid: false, originAxes: true, outline: true } );

	} );

	it( 'turns the section tool on, sets the cuts and removes them', async () => {

		const { project, viewer } = await scene();
		setClipping( project, { enabled: true, planes: [ { normal: [ 0, 0, 1 ] } ] } );
		expect( viewer.flags.section ).toBe( true );
		expect( viewer.render.sections ).toEqual( [ { normal: [ 0, 0, 1 ] } ] );
		setClipping( project, { planes: [] } );
		expect( viewer.render.sections ).toEqual( [] );

	} );

	it( 'saves the render mode and merges the settings, but not x-ray', async () => {

		const { project, viewer } = await scene();
		await setShading( project, { mode: 'clay', edges: { width: 2 }, xray: true } );
		expect( project.saved.render ).toMatchObject( { mode: 'clay', edges: { width: 2, antialias: false } } );
		expect( viewer.render.mode ).toBe( 'clay' );
		expect( viewer.flags.xray ).toBe( true );
		await expect( setShading( project, { mode: 'cartoon' as 'clay' } ) ).rejects.toMatchObject( { code: 'INVALID_ARGUMENT' } );

	} );

	it( 'snapshots at the size chosen in the preferences, or the options given', async () => {

		const { project, viewer } = await scene();
		expect( ( await snapshot( project ) ).type ).toBe( 'image/png' );
		await snapshot( project, { width: 10, height: 10 } );
		expect( viewer.snapshots ).toEqual( [ { transparent: false }, { width: 10, height: 10 } ] );

	} );

} );

describe( 'named views', () => {

	it( 'saves the camera as a view, restores it, removes it, and sets the home view', async () => {

		const { project, viewer } = await scene();
		viewer.setCamera( { distance: 7 } );
		const view = saveView( project, 'Entrance' );
		expect( project.saved.views ).toEqual( [ view ] );
		expect( view ).toMatchObject( { name: 'Entrance', camera: { distance: 7, ortho: false } } );
		viewer.setCamera( { distance: 99 } );
		restoreView( project, view.id );
		expect( viewer.getCamera().distance ).toBe( 7 );
		setHomeView( project );
		expect( project.saved.federation.homeView ).toMatchObject( { distance: 7 } );
		viewer.setCamera( { distance: 1 } );
		restoreView( project, 'home' );
		expect( viewer.getCamera().distance ).toBe( 7 );
		removeView( project, view.id );
		expect( project.saved.views ).toEqual( [] );
		expect( code( () => restoreView( project, view.id ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'names a view when no name is given', async () => {

		const { project } = await scene();
		expect( saveView( project ).name ).toBe( 'View 1' );
		expect( saveView( project ).name ).toBe( 'View 2' );

	} );

} );

describe( 'the scene', () => {

	it( 'sets the background and the fog, the unit and the false origin', async () => {

		const { project, viewer } = await scene();
		expect( await setWorld( project, { background: '#202020', fog: { far: 50 } } ) ).toEqual( { background: '#202020', fog: { enabled: false, mode: 'linear', near: 10, far: 50 } } );
		expect( viewer.render ).toMatchObject( { background: '#202020', fog: { far: 50 } } );
		await setUnits( project, { name: 'METRE', prefix: 'MILLI' } );
		expect( viewer.unit ).toEqual( { name: 'METRE', prefix: 'MILLI' } );
		await setGeoreference( project, { xyz: [ 100, 200, 0 ], rzDeg: 30 } );
		expect( project.saved.federation.origin ).toEqual( { xyz: [ 100, 200, 0 ], rzDeg: 30 } );
		expect( viewer.origin ).toMatchObject( { xyz: [ 100, 200, 0 ], rzDeg: 30 } );

	} );

} );
