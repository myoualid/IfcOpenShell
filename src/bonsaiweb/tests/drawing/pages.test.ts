// This file was generated with the assistance of an AI coding tool.
//
// The pages that the Drawings app makes on window_wall.ifc (two walls, two
// doors, two windows, one storey, in millimetres):
//
//   markers   which markers a drawing shows, kept in EPset_Drawing
//   storeys   the storeys with their heights, for a plan of each
//   bounds    the box of some elements, for a plan of one space
//   pictures  Bonsai's REFERENCE documents, on a sheet, after a new open

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { File } from '@aeco-dev/ifcopenshell';
import { getPset } from '@aeco-dev/ifcopenshell/util/element';
import { openIfc } from '../../src/ifc/layer.js';
import {
	addDrawing, addImage, addImageToSheet, addSheet, editDrawing, listImages, listSheets, listStoreys, modelBounds, readDrawing, removeImage, removeImageFromSheet,
} from '../../src/ifc/drawing.js';
import { drawMarkers } from '../../src/ifc/drawing-svg.js';
import { detailCamera, planCamera, sectionCameraFromLine } from '../../src/drawing/camera.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );
const open = async (): Promise<File> => openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'window_wall.ifc' );

describe( 'the markers of a drawing', () => {

	it( 'shows all of them, or only the kinds that the user keeps, also after a new open', async () => {

		const file = await open();
		const bounds = ( await modelBounds( file ) )!;
		const camera = planCamera( bounds, bounds.min[ 2 ] + 1.2 );
		const plan = addDrawing( file, { name: 'PLAN', camera } );
		addDrawing( file, { name: 'SECTION', camera: sectionCameraFromLine( camera, { x: - 3, y: 0 }, { x: 3, y: 0 }, bounds ) } );
		expect( readDrawing( file, plan ).markers ).toEqual( [ 'SECTION', 'ELEVATION', 'DETAIL', 'STOREY', 'SPLIT' ] );
		expect( drawMarkers( file, plan ) ).toContain( 'marker SECTION' );
		// a smaller plan at the same scale, such as a cropped copy, is no detail: only a larger scale makes one
		const part = addDrawing( file, { name: 'PART', camera: detailCamera( camera, { x: - 3, y: - 5 }, { x: - 1, y: - 3 } ) } );
		expect( drawMarkers( file, plan ) ).not.toContain( `data-drawing="${ part }"` );
		editDrawing( file, part, { scale: 20 } );
		expect( drawMarkers( file, plan ) ).toContain( `<g class="marker DETAIL" data-drawing="${ part }">` );

		// no sections: the property names the kinds that stay
		editDrawing( file, plan, { markers: [ 'ELEVATION', 'DETAIL' ] } );
		expect( getPset( ( file.byType( 'IfcAnnotation' ).find( ( item ) => item.get( 'GlobalId' ) === plan ) )!, 'EPset_Drawing' )?.ShowMarkers ).toBe( 'ELEVATION,DETAIL' );
		expect( drawMarkers( file, plan ) ).not.toContain( 'marker SECTION' );
		const reopened = await again( file );
		expect( readDrawing( reopened, plan ).markers ).toEqual( [ 'ELEVATION', 'DETAIL' ] );

		// none, then all again
		editDrawing( reopened, plan, { markers: [] } );
		expect( readDrawing( reopened, plan ).markers ).toEqual( [] );
		editDrawing( reopened, plan, { markers: [ 'SECTION', 'ELEVATION', 'DETAIL', 'STOREY', 'SPLIT' ] } );
		expect( readDrawing( reopened, plan ).markers ).toHaveLength( 5 );

	} );

} );

describe( 'storeys and spaces', () => {

	it( 'lists the storeys with the height of each one', async () => {

		expect( listStoreys( await open() ) ).toEqual( [ { id: expect.stringMatching( /^[0-9A-Za-z_$]{22}$/ ), name: 'My Storey', elevation: 0 } ] );

	} );

	it( 'measures some elements only', async () => {

		const file = await open();
		const all = ( await modelBounds( file ) )!;
		const wall = file.byType( 'IfcWall' )[ 0 ]!;
		const one = ( await modelBounds( file, [ String( wall.get( 'GlobalId' ) ) ] ) )!;
		expect( one.max[ 0 ] - one.min[ 0 ] + one.max[ 1 ] - one.min[ 1 ] ).toBeLessThan( all.max[ 0 ] - all.min[ 0 ] + all.max[ 1 ] - all.min[ 1 ] );
		for ( let k = 0; k < 3; k ++ ) {

			expect( one.min[ k ] ).toBeGreaterThanOrEqual( all.min[ k ]! - 1e-6 );
			expect( one.max[ k ] ).toBeLessThanOrEqual( all.max[ k ]! + 1e-6 );

		}

	} );

} );

describe( 'pictures', () => {

	it( 'keeps a picture as Bonsai keeps a reference, and puts it on a sheet', async () => {

		const file = await open();
		const id = addImage( file, { name: 'Front view', width: 160, height: 90 } );
		expect( id ).toBe( 'R01' );
		expect( listImages( file ) ).toEqual( [ { id: 'R01', name: 'Front view', location: 'references/Front view.png', width: 160, height: 90 } ] );
		const parent = file.byType( 'IfcDocumentInformation' ).find( ( info ) => info.get( 'Scope' ) === 'REFERENCES' );
		expect( parent?.get( 'Name' ) ).toBe( 'REFERENCES' );

		const sheet = addSheet( file, { name: 'VIEWS' } );
		addImageToSheet( file, sheet, id );
		const placed = file.byType( 'IfcDocumentReference' ).filter( ( reference ) => reference.get( 'Location' ) === 'references/Front view.png' );
		expect( placed.map( ( reference ) => reference.get( 'Description' ) ) ).toContain( 'REFERENCE' );
		const reopened = await again( file );
		expect( listSheets( reopened )[ 0 ]!.images ).toEqual( [ 'R01' ] );
		expect( listImages( reopened )[ 0 ]!.width ).toBe( 160 );

		removeImageFromSheet( reopened, sheet, id );
		expect( listSheets( reopened )[ 0 ]!.images ).toEqual( [] );
		addImageToSheet( reopened, sheet, id );
		removeImage( reopened, id );
		expect( listImages( reopened ) ).toEqual( [] );
		expect( listSheets( reopened )[ 0 ]!.images ).toEqual( [] );

	} );

} );
