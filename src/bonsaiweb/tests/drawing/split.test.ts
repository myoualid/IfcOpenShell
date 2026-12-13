// This file was generated with the assistance of an AI coding tool.
//
// Large drawings, on window_wall.ifc (two walls, two doors, two windows):
//
//   cameras   the grid of parts that fit a frame, with an overlap
//   split     parts with EPset_Drawing.SplitOf, the boxes of the parts on the
//             whole drawing, match lines on each part, the annotations of
//             the whole drawing on its parts, after a new open
//   culling   the serializer takes only the elements that the camera sees

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { File } from '@aeco-dev/ifcopenshell';
import { getPset } from '@aeco-dev/ifcopenshell/util/element';
import { openIfc } from '../../src/ifc/layer.js';
import { addAnnotation, addDrawing, drawableElements, editDrawing, elementsInCamera, fitCamera, listDrawings, mainAngle, modelBounds, readDrawing, splitDrawing } from '../../src/ifc/drawing.js';
import { drawAnnotations, drawLinework, drawMarkers } from '../../src/ifc/drawing-svg.js';
import { detailCamera, planCamera, splitCameras } from '../../src/drawing/camera.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );
const open = async (): Promise<File> => openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'window_wall.ifc' );

describe( 'the parts of a drawing', () => {

	it( 'gives a grid of cameras that each fit the frame, and that cover the drawing with the overlap', () => {

		const camera = planCamera( { min: [ 0, 0, 0 ], max: [ 118, 48, 3 ] }, 1.2 ); // 120 × 50 m
		expect( splitCameras( camera, 100, { width: 2000, height: 1000 } ) ).toEqual( [ camera ] );

		// 1200 × 500 mm of paper on 500 × 300 mm: 3 columns, 2 rows
		const parts = splitCameras( camera, 100, { width: 500, height: 300 } );
		expect( parts ).toHaveLength( 6 );
		for ( const part of parts ) expect( [ part.width, part.height ] ).toEqual( [ 40, 25 ] );
		expect( parts[ 0 ]!.origin[ 0 ] ).toBeCloseTo( 1 - 1 + 20 - 1, 6 ); // left of the camera at -1 m, plus half a part
		expect( parts[ 0 ]!.origin[ 1 ] ).toBeGreaterThan( parts[ 3 ]!.origin[ 1 ] ); // the first row is the top one

		// 10 mm of overlap is 1 m at 1:100: the parts are larger, and the next part starts 1 m before the end of this one
		const shared = splitCameras( camera, 100, { width: 500, height: 300 }, 10 );
		expect( shared ).toHaveLength( 6 );
		expect( shared[ 1 ]!.origin[ 0 ] - shared[ 0 ]!.origin[ 0 ] ).toBeCloseTo( shared[ 0 ]!.width - 1, 6 );
		expect( shared[ 0 ]!.width ).toBeCloseTo( ( 120 + 2 ) / 3, 6 );

	} );

	it( 'splits a plan into parts that the whole plan marks, with match lines and the annotations of the whole', async () => {

		const file = await open();
		const bounds = ( await modelBounds( file ) )!;
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		const structure = { model: 'structure.ifc', style: 'FILLED' as const, over: false, visible: true };
		editDrawing( file, plan, { markers: [ 'SECTION', 'ELEVATION', 'SPLIT' ], references: [ structure ] } );
		const whole = readDrawing( file, plan );
		addAnnotation( file, plan, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: 'MIDDLE' } );

		// a frame of half the paper of the plan, less a bit: 2 × 2 parts. The walls make an L along the top and the left:
		// the part at the bottom right sees nothing and gets no drawing
		const paper = { width: whole.camera.width * 10, height: whole.camera.height * 10 };
		const split = ( frame: { width: number, height: number } ): Promise<string[]> => splitDrawing( file, plan, splitCameras( whole.camera, whole.scale, frame ) );
		expect( await split( { width: paper.width + 1, height: paper.height + 1 } ) ).toEqual( [] );
		const parts = await split( { width: paper.width / 2 + 1, height: paper.height / 2 + 1 } );
		expect( parts ).toHaveLength( 3 );

		const reopened = await again( file );
		const read = parts.map( ( id ) => readDrawing( reopened, id ) );
		expect( read.map( ( part ) => part.name ) ).toEqual( [ 'PLAN - Part 1', 'PLAN - Part 2', 'PLAN - Part 3' ] );
		for ( const part of read ) {

			expect( part.splitOf ).toBe( plan );
			expect( part.scale ).toBe( whole.scale );
			expect( part.markers ).toEqual( [ 'SECTION', 'ELEVATION', 'SPLIT' ] );
			// the other models of the whole drawing show on each part
			expect( part.references ).toEqual( [ structure ] );
			expect( getPset( reopened.byGuid( part.id ), 'EPset_Drawing' )?.SplitOf ).toBe( plan );

		}

		expect( readDrawing( reopened, plan ).splitOf ).toBeNull();

		// the whole plan: a box for each part, with its label
		const marks = drawMarkers( reopened, plan, { labels: { [ parts[ 0 ]! ]: '1/A01' } } );
		expect( marks.match( /class="marker SPLIT"/g ) ).toHaveLength( 3 );
		expect( marks ).toContain( '>1/A01</text>' );

		// the first part (top left): a match line to the part at its right and to the part under it
		const labels = { [ parts[ 0 ]! ]: '1/A01', [ parts[ 1 ]! ]: '2/A02', [ parts[ 2 ]! ]: '3/A03' };
		const first = drawMarkers( reopened, parts[ 0 ]!, { labels } );
		expect( first.match( /class="marker SPLIT match"/g ) ).toHaveLength( 2 );
		expect( first ).toContain( 'MATCH LINE · SEE 2/A02' );
		expect( first ).toContain( 'MATCH LINE · SEE 3/A03' );
		// the top right part and the bottom left part only meet at a corner: no match line between them
		const second = drawMarkers( reopened, parts[ 1 ]!, { labels } );
		expect( second.match( /class="marker SPLIT match"/g ) ).toHaveLength( 1 );
		expect( second ).not.toContain( '3/A03' );
		expect( first ).not.toContain( 'PLAN - Part' ); // no box of the parts on a part

		// a part shows the text of the whole plan, at the same place in the world
		expect( drawAnnotations( reopened, parts[ 0 ]! ) ).toContain( 'class="annotation whole"' );
		expect( drawAnnotations( reopened, parts[ 0 ]! ) ).toContain( 'MIDDLE' );
		expect( drawAnnotations( reopened, plan ) ).not.toContain( 'annotation whole' );

		// without SPLIT in its markers, a drawing shows none of this
		editDrawing( reopened, plan, { markers: [ 'SECTION' ] } );
		expect( drawMarkers( reopened, plan ) ).not.toContain( 'SPLIT' );
		expect( listDrawings( reopened ) ).toHaveLength( 4 );

	} );

} );

describe( 'a drawing turned to the grid of the building', () => {

	it( 'finds the main angle of the elements, and fits a turned camera to them', async () => {

		const file = await open();
		expect( mainAngle( file ) ).toBe( 0 ); // the walls are along X and Y

		const bounds = ( await modelBounds( file ) )!;
		const camera = planCamera( bounds, 1.2 );
		// fitted with no turn, the camera is the box of the model with the margin
		const fitted = await fitCamera( file, camera, 0.5 );
		expect( fitted.width ).toBeCloseTo( bounds.max[ 0 ] - bounds.min[ 0 ] + 1, 3 );
		expect( fitted.height ).toBeCloseTo( bounds.max[ 1 ] - bounds.min[ 1 ] + 1, 3 );

		// turned by 45°, the camera that covers the model is larger, and still sees all of it
		const turned = await fitCamera( file, { ...camera, xAxis: [ Math.SQRT1_2, Math.SQRT1_2, 0 ] }, 0.5 );
		expect( turned.width * turned.height ).toBeGreaterThan( fitted.width * fitted.height );
		expect( turned.depth ).toBe( camera.depth );
		expect( await elementsInCamera( file, turned, drawableElements( file ) ) ).toHaveLength( drawableElements( file ).length );

	} );

} );

describe( 'the elements that a drawing cuts', () => {

	it( 'serializes only the elements in the box of the camera', async () => {

		const file = await open();
		const bounds = ( await modelBounds( file ) )!;
		const all = addDrawing( file, { name: 'ALL', camera: planCamera( bounds, 1.2 ) } );
		const everything = await drawLinework( file, all );
		expect( everything.elements.length ).toBeGreaterThan( 2 );

		// a box of 10 cm in a corner far from the model sees nothing of it
		const camera = readDrawing( file, all ).camera;
		const corner = addDrawing( file, { name: 'CORNER', camera: detailCamera( camera, { x: camera.width / 2 - 0.1, y: camera.height / 2 - 0.1 }, { x: camera.width / 2, y: camera.height / 2 } ) } );
		expect( ( await drawLinework( file, corner ) ).elements ).toEqual( [] );

		// a box of one wall sees that wall
		const wall = drawableElements( file ).find( ( element ) => element.isA( 'IfcWall' ) )!;
		const guid = String( wall.get( 'GlobalId' ) );
		const one = addDrawing( file, { name: 'ONE', camera: planCamera( ( await modelBounds( file, [ guid ] ) )!, 1.2, 0.05 ) } );
		expect( ( await drawLinework( file, one ) ).elements ).toContain( guid );

	} );

} );
