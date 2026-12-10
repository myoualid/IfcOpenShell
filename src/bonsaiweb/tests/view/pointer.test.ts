// This file was generated with the assistance of an AI coding tool.
//
// What a click does (pointer), the measurement it makes (measure), and the
// preferences of the page.

import { describe, expect, it } from 'vitest';
import { addMeasurePoint, clearMeasure, measureReadout, pointerOf, setPointer, setPreferences, undoMeasurePoint } from '../../src/view/index.js';
import { createContext, isBonsaiError } from '../../src/context/index.js';
import { scene } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'the pointer', () => {

	it( 'flies, measures and selects', async () => {

		const { context, viewer } = await scene();
		setPointer( context, 'fly' );
		expect( viewer.flags.fly ).toBe( true );
		expect( setPointer( context, 'measure.length' ) ).toEqual( { mode: 'length', points: [], lines: [], segments: [] } );
		expect( viewer.flags.fly ).toBe( false );
		expect( context.measure?.mode ).toBe( 'length' );
		setPointer( context, 'select' );
		expect( context.measure ).toMatchObject( { mode: null } );

	} );

	it( 'gives the volume of the selection, and follows it', async () => {

		const { context, viewer } = await scene();
		viewer.volumes.set( 1, 2 ).set( 2, 0.5 );
		viewer.setSelection( [ 1 ] );
		expect( setPointer( context, 'measure.volume' ).lines ).toEqual( [ 'Volume: 2.0000 m³  (1 object)' ] );
		viewer.setSelection( [ 1, 2 ] );
		expect( measureReadout( context ).lines ).toEqual( [ 'Volume: 2.5000 m³  (2 objects)' ] );

	} );

} );

describe( 'measuring a length', () => {

	it( 'adds the surface points clicked, undoes one, and clears them', async () => {

		const { context, viewer } = await scene();
		expect( await code( addMeasurePoint( context, { x: 1, y: 1 } ) ) ).toBe( 'NOT_ALLOWED' );
		setPointer( context, 'measure.length' );
		viewer.hits.push( { objectId: 1, point: [ 0, 0, 0 ], normal: [ 0, 0, 1 ] }, { objectId: 1, point: [ 3, 4, 0 ], normal: [ 0, 0, 1 ] }, null );
		await addMeasurePoint( context, { x: 1, y: 1 } );
		const readout = await addMeasurePoint( context, { x: 2, y: 2 } );
		expect( readout.points ).toEqual( [[ 0, 0, 0 ], [ 3, 4, 0 ]] );
		expect( readout.lines ).toEqual( [ 'Length: 5.000' ] );
		expect( await code( addMeasurePoint( context, { x: 3, y: 3 } ) ) ).toBe( 'NOT_FOUND' );
		// the same mode again keeps the points; another mode starts blank
		expect( setPointer( context, 'measure.length' ).points ).toHaveLength( 2 );
		expect( undoMeasurePoint( context ).points ).toEqual( [[ 0, 0, 0 ]] );
		setPointer( context, 'measure.volume' );
		setPointer( context, 'measure.length' );
		expect( measureReadout( context ).points ).toEqual( [] );
		viewer.hits.push( { objectId: 1, point: [ 0, 0, 0 ], normal: [ 0, 0, 1 ] } );
		await addMeasurePoint( context, { x: 1, y: 1 } );
		expect( clearMeasure( context ).points ).toEqual( [] );

	} );

} );

describe( 'preferences', () => {

	it( 'sets the mouse preset and the snapshot settings, and checks them', async () => {

		const { context, viewer } = await scene();
		expect( setPreferences( context, { navPreset: 'revit', snapshot: { size: 'hd' } } ) ).toEqual( { navPreset: 'revit', snapshot: { size: 'hd', transparent: false } } );
		expect( viewer.navPreset() ).toBe( 'revit' );
		expect( context.navPreset ).toBe( 'revit' );
		expect( () => setPreferences( context, { snapshot: { size: 'tiny' } } ) ).toThrow( 'unknown size' );

	} );

} );

it( 'gives what a click does: a measure mode, fly or select', () => {

	const current = createContext();
	expect( pointerOf( current ) ).toBe( 'select' );
	expect( pointerOf( { ...current, viewerFlags: { fly: true } } ) ).toBe( 'fly' );
	expect( pointerOf( { ...current, viewerFlags: { fly: true }, measure: { mode: 'length', points: [], normals: [], volume: null } } ) ).toBe( 'measure.length' );

} );
