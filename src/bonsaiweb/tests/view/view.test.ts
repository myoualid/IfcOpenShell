// This file was generated with the assistance of an AI coding tool.
//
// The view domains: the camera, the overlays, the shading and the snapshot
// (view); the named views (viewpoint); the world, units and false origin
// (scene).

import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine/index.js';
import { createContext, isBonsaiError } from '../../src/context/index.js';
import {
	fitAll, fitSelection, getCamera, lookFrom, removeViewpoint, restoreViewpoint, saveViewpoint, setCamera, setClipping, setGeoreference, setHomeViewpoint, setOverlay, setShading, setUnits, setBackground, snapshot,
} from '../../src/view/index.js';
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

		const { context, viewer } = await scene();
		fitAll( context );
		viewer.setSelection( [ 1 ] );
		fitSelection( context );
		expect( viewer.calls ).toContainEqual( [ 'viewAll' ] );
		expect( viewer.calls ).toContainEqual( [ 'frameSelection', [ 1 ]] );
		lookFrom( context, 'TOP' );
		expect( viewer.look ).toBe( 4 );
		setCamera( context, { distance: 10 } );
		expect( getCamera( context ) ).toMatchObject( { distance: 10, yaw: 45 } );

	} );

	it( 'needs a viewer', async () => {

		const context = createContext( await createEngine( null ) );
		expect( code( () => fitAll( context ) ) ).toBe( 'NOT_ALLOWED' );

	} );

} );

describe( 'overlays, clipping and shading', () => {

	it( 'changes only the overlays given', async () => {

		const { context, viewer } = await scene();
		setOverlay( context, { grid: false, originAxes: true } );
		expect( viewer.flags ).toMatchObject( { grid: false, originAxes: true, outline: true } );

	} );

	it( 'turns the section tool on, sets the cuts and removes them', async () => {

		const { context, viewer } = await scene();
		setClipping( context, { enabled: true, planes: [ { normal: [ 0, 0, 1 ] } ] } );
		expect( viewer.flags.section ).toBe( true );
		expect( viewer.render.sections ).toEqual( [ { normal: [ 0, 0, 1 ] } ] );
		setClipping( context, { planes: [] } );
		expect( viewer.render.sections ).toEqual( [] );

	} );

	it( 'saves the render mode and merges the settings, but not x-ray', async () => {

		const { context, viewer } = await scene();
		await setShading( context, { edges: { width: 2 }, shadows: { strength: 0.5 }, xray: true } );
		expect( context.render ).toMatchObject( { edges: { width: 2, antialias: false }, shadows: { enabled: false, strength: 0.5 } } );
		expect( viewer.render.shadows ).toEqual( { enabled: false, strength: 0.5 } );
		expect( viewer.flags.xray ).toBe( true );

	} );

	it( 'drops the settings that a new render mode sets, and keeps the others', async () => {

		const { context, viewer } = await scene();
		await setShading( context, { edges: { width: 2 }, shadows: { enabled: true } } );
		await setShading( context, { mode: 'clay' } );
		expect( context.render ).toMatchObject( { mode: 'clay', edges: null, shadows: { enabled: true } } );
		expect( viewer.render.mode ).toBe( 'clay' );
		await setShading( context, { mode: 'technical', edges: { width: 3 } } );
		expect( context.render.edges ).toEqual( { width: 3 } );

	} );

	it( 'saves the transparency, back face and section cap switches and the cap style', async () => {

		const { context, viewer } = await scene();
		await setShading( context, { transparency: true, backfaceCulling: false, sectionCaps: false, sectionCapStyle: { hatch: 'cross' } } );
		expect( viewer.render ).toMatchObject( { transparency: true, backfaceCulling: false, sectionCaps: false, sectionCapStyle: { hatch: 'cross', spacing: 8 } } );

	} );

	it( 'snapshots at the size chosen in the preferences, or the options given', async () => {

		const { context, viewer } = await scene();
		expect( ( await snapshot( context ) ).type ).toBe( 'image/png' );
		await snapshot( context, { width: 10, height: 10 } );
		expect( viewer.snapshots ).toEqual( [ { transparent: false }, { width: 10, height: 10 } ] );

	} );

} );

describe( 'named views', () => {

	it( 'saves the camera as a view, restores it, removes it, and sets the home view', async () => {

		const { context, viewer } = await scene();
		viewer.setCamera( { distance: 7 } );
		const view = saveViewpoint( context, 'Entrance' );
		expect( context.views ).toEqual( [ view ] );
		expect( view ).toMatchObject( { name: 'Entrance', camera: { distance: 7, ortho: false } } );
		viewer.setCamera( { distance: 99 } );
		restoreViewpoint( context, view.id );
		expect( viewer.getCamera().distance ).toBe( 7 );
		setHomeViewpoint( context );
		expect( context.federation.homeView ).toMatchObject( { distance: 7 } );
		viewer.setCamera( { distance: 1 } );
		restoreViewpoint( context, 'home' );
		expect( viewer.getCamera().distance ).toBe( 7 );
		removeViewpoint( context, view.id );
		expect( context.views ).toEqual( [] );
		expect( code( () => restoreViewpoint( context, view.id ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'names a view when no name is given', async () => {

		const { context } = await scene();
		expect( saveViewpoint( context ).name ).toBe( 'View 1' );
		expect( saveViewpoint( context ).name ).toBe( 'View 2' );

	} );

} );

describe( 'the scene', () => {

	it( 'sets the background and the fog, the unit and the false origin', async () => {

		const { context, viewer } = await scene();
		expect( await setBackground( context, { background: '#202020', fog: { far: 50 } } ) ).toEqual( { background: '#202020', fog: { enabled: false, mode: 'linear', near: 10, far: 50 } } );
		expect( viewer.render ).toMatchObject( { background: '#202020', fog: { far: 50 } } );
		await setUnits( context, { name: 'METRE', prefix: 'MILLI' } );
		expect( viewer.unit ).toEqual( { name: 'METRE', prefix: 'MILLI' } );
		await setGeoreference( context, { xyz: [ 100, 200, 0 ], rzDeg: 30 } );
		expect( context.federation.origin ).toEqual( { xyz: [ 100, 200, 0 ], rzDeg: 30 } );
		expect( viewer.origin ).toMatchObject( { xyz: [ 100, 200, 0 ], rzDeg: 30 } );

	} );

} );
