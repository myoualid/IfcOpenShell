// This file was generated with the assistance of an AI coding tool.
//
// What a click does (pointer), the measurement it makes (measure), and the
// preferences of the page.

import { describe, expect, it } from 'vitest';
import { addPoint, clearMeasure, measureReadout, undoPoint } from '../../src/measure/index.js';
import { setPointer } from '../../src/pointer/index.js';
import { setPreferences } from '../../src/preferences/index.js';
import { isBonsaiError } from '../../src/project/index.js';
import { scene } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'the pointer', () => {

	it( 'flies, measures and selects', async () => {

		const { project, viewer } = await scene();
		setPointer( project, 'fly' );
		expect( viewer.flags.fly ).toBe( true );
		expect( setPointer( project, 'measure.length' ) ).toEqual( { mode: 'length', points: [], lines: [], segments: [] } );
		expect( viewer.flags.fly ).toBe( false );
		expect( project.current.measure?.mode ).toBe( 'length' );
		setPointer( project, 'select' );
		expect( project.current.measure ).toMatchObject( { mode: null } );
		expect( () => setPointer( project, 'lasso' as 'select' ) ).toThrow( 'unknown mode' );

	} );

	it( 'gives the volume of the selection, and follows it', async () => {

		const { project, viewer } = await scene();
		viewer.volumes.set( 1, 2 ).set( 2, 0.5 );
		viewer.setSelection( [ 1 ] );
		expect( setPointer( project, 'measure.volume' ).lines ).toEqual( [ 'Volume: 2.0000 m³  (1 object)' ] );
		viewer.setSelection( [ 1, 2 ] );
		expect( measureReadout( project ).lines ).toEqual( [ 'Volume: 2.5000 m³  (2 objects)' ] );

	} );

} );

describe( 'measuring a length', () => {

	it( 'adds the surface points clicked, undoes one, and clears them', async () => {

		const { project, viewer } = await scene();
		expect( await code( addPoint( project, { x: 1, y: 1 } ) ) ).toBe( 'NOT_ALLOWED' );
		setPointer( project, 'measure.length' );
		viewer.hits.push( { objectId: 1, point: [ 0, 0, 0 ], normal: [ 0, 0, 1 ] }, { objectId: 1, point: [ 3, 4, 0 ], normal: [ 0, 0, 1 ] }, null );
		await addPoint( project, { x: 1, y: 1 } );
		const readout = await addPoint( project, { x: 2, y: 2 } );
		expect( readout.points ).toEqual( [[ 0, 0, 0 ], [ 3, 4, 0 ]] );
		expect( readout.lines ).toEqual( [ 'Length: 5.000' ] );
		expect( await code( addPoint( project, { x: 3, y: 3 } ) ) ).toBe( 'NOT_FOUND' );
		// the same mode again keeps the points; another mode starts blank
		expect( setPointer( project, 'measure.length' ).points ).toHaveLength( 2 );
		expect( undoPoint( project ).points ).toEqual( [[ 0, 0, 0 ]] );
		setPointer( project, 'measure.volume' );
		setPointer( project, 'measure.length' );
		expect( measureReadout( project ).points ).toEqual( [] );
		viewer.hits.push( { objectId: 1, point: [ 0, 0, 0 ], normal: [ 0, 0, 1 ] } );
		await addPoint( project, { x: 1, y: 1 } );
		expect( clearMeasure( project ).points ).toEqual( [] );

	} );

} );

describe( 'preferences', () => {

	it( 'sets the mouse preset and the snapshot settings, and checks them', async () => {

		const { project, viewer } = await scene();
		expect( setPreferences( project, { navPreset: 'revit', snapshot: { size: 'hd' } } ) ).toEqual( { navPreset: 'revit', snapshot: { size: 'hd', transparent: false } } );
		expect( viewer.navPreset() ).toBe( 'revit' );
		expect( project.current.navPreset ).toBe( 'revit' );
		expect( () => setPreferences( project, { navPreset: 'maya' as 'web' } ) ).toThrow( 'unknown preset' );
		expect( () => setPreferences( project, { snapshot: { size: 'tiny' } } ) ).toThrow( 'unknown size' );

	} );

} );
