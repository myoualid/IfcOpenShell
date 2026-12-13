// This file was generated with the assistance of an AI coding tool.
//
// The documentation tools of the drawings, on window_wall.ifc (two walls,
// two doors, two windows, one storey, in millimetres):
//
//   annotations  angle, level, fill with its area, north arrow, scale bar
//   cameras      a section on a line of a plan, a detail of a rectangle
//   markers      the line of a section on the plan, the box of a detail, the
//                storey on a section
//   rooms        a space with its stamp: number, name, area
//   schedules    Bonsai's documents, the rows, on a sheet, after a new open
//   sheets       the titles of the views, the revisions, a schedule table

import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { addSlabRepresentation, assignRepresentation } from '@aeco-dev/ifcopenshell/api/geometry';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { openIfc } from '../../src/ifc/layer.js';
import {
	addAnnotation, addDrawing, addSchedule, addScheduleToSheet, addSheet, editSchedule, listAnnotations, listSchedules, listSheets, modelBounds, readDrawing,
	removeSchedule, removeScheduleFromSheet,
} from '../../src/ifc/drawing.js';
import { drawAnnotations, drawLinework, drawMarkers, propertyKeys, scheduleTable } from '../../src/ifc/drawing-svg.js';
import { detailCamera, planCamera, sectionCameraFromLine } from '../../src/drawing/camera.js';
import type { Bounds } from '../../src/drawing/camera.js';
import { PAPERS, placeViews, scheduleSvg, sheetSvg } from '../../src/drawing/sheet.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );

const open = async (): Promise<File> => openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'window_wall.ifc' );
const close = ( a: number[], b: number[], digits = 6 ): void => a.forEach( ( value, i ) => expect( value ).toBeCloseTo( b[ i ]!, digits ) );

let bounds: Bounds;

beforeAll( async () => {

	bounds = ( await modelBounds( await open() ) )!;

} );

describe( 'annotations', () => {

	it( 'an angle shows its degrees, a fill its area, a level its height', async () => {

		const file = await open();
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		addAnnotation( file, plan, { kind: 'ANGLE', points: [ { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 } ] } );
		addAnnotation( file, plan, { kind: 'FILL_AREA', points: [ { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 } ] } );
		const svg = drawAnnotations( file, plan );
		expect( svg ).toContain( '>90°</text>' );
		expect( svg ).toContain( '>2.00 m²</text>' );
		expect( () => addAnnotation( file, plan, { kind: 'ANGLE', points: [ { x: 0, y: 0 }, { x: 1, y: 0 } ] } ) ).toThrow( /3 points/ );

		// a section looks north: its y is up, so a point 0.3 m over the middle of the camera is at z = middle + 0.3
		const section = addDrawing( file, { name: 'SECTION', camera: sectionCameraFromLine( readDrawing( file, plan ).camera, { x: - 3, y: 0 }, { x: 3, y: 0 }, bounds ) } );
		const middle = readDrawing( file, section ).camera.origin[ 2 ];
		addAnnotation( file, section, { kind: 'SECTION_LEVEL', points: [ { x: 0, y: 0.3 }, { x: 1, y: 0.3 } ] } );
		expect( drawAnnotations( file, section ) ).toContain( `>+${ ( middle + 0.3 ).toFixed( 3 ) }</text>` );

	} );

	it( 'a north arrow points north, a scale bar has a round length', async () => {

		const file = await open();
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ), scale: 100 } );
		addAnnotation( file, plan, { kind: 'SYMBOL', points: [ { x: 0, y: 0 } ], text: 'NORTH' } );
		addAnnotation( file, plan, { kind: 'SYMBOL', points: [ { x: 0, y: - 2 } ], text: 'SCALE_BAR' } );
		const svg = drawAnnotations( file, plan );
		// north is up on a plan of a file with no true north
		expect( svg ).toMatch( /class="IfcAnnotation SYMBOL NORTH"[^>]*><g transform="translate\([\d.]+ [\d.]+\) rotate\(0\)">/ );
		// 50 mm of paper at 1:100 is 5 m
		expect( svg ).toContain( '>5 m</text>' );

		const read = await again( file );
		expect( listAnnotations( read, plan ).map( ( item ) => `${ item.kind } ${ item.text }` ) ).toEqual( [ 'SYMBOL NORTH', 'SYMBOL SCALE_BAR' ] );

	} );

} );

describe( 'cameras', () => {

	it( 'a line on a plan gives a section that stands on it and looks to its left', () => {

		const plan = planCamera( bounds, 1.2 );
		const camera = sectionCameraFromLine( plan, { x: - 1, y: 2 }, { x: 2, y: 2 }, bounds );
		close( camera.xAxis, [ 1, 0, 0 ] );
		close( camera.zAxis, [ 0, - 1, 0 ] );
		expect( camera.width ).toBeCloseTo( 3 );
		// the box of the model, and 1 m above and below
		expect( camera.height ).toBeCloseTo( 5, 3 );
		close( camera.origin, [ plan.origin[ 0 ] + 0.5, plan.origin[ 1 ] + 2, 1.5 ], 3 );

	} );

	it( 'a rectangle of a drawing gives a detail on the same plane', () => {

		const plan = planCamera( bounds, 1.2 );
		const detail = detailCamera( plan, { x: 1, y: 1 }, { x: 3, y: 2 } );
		close( detail.origin, [ plan.origin[ 0 ] + 2, plan.origin[ 1 ] + 1.5, 1.2 ] );
		expect( [ detail.width, detail.height, detail.depth ] ).toEqual( [ 2, 1, plan.depth ] );

	} );

} );

describe( 'markers', () => {

	it( 'a plan shows the line of a section and the box of a detail; a section shows the storey', async () => {

		const file = await open();
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		const camera = readDrawing( file, plan ).camera;
		const section = addDrawing( file, { name: 'SECTION A', camera: sectionCameraFromLine( camera, { x: - 3, y: 0 }, { x: 3, y: 0 }, bounds ), targetView: 'SECTION_VIEW' } );
		const detail = addDrawing( file, { name: 'DETAIL 1', camera: detailCamera( camera, { x: - 3, y: - 5 }, { x: - 1, y: - 3 } ), scale: 20 } );

		const markers = drawMarkers( file, plan, { labels: { [ section ]: '1/A01' } } );
		expect( markers ).toContain( `<g class="marker SECTION" data-drawing="${ section }">` );
		expect( markers ).toContain( '>1/A01</text>' );
		expect( markers ).toContain( `<g class="marker DETAIL" data-drawing="${ detail }">` );
		// the line of the section is across the middle of the plan: 6 m at 1:100 is 60 mm
		const line = /class="marker SECTION"[^>]*><path class="line" d="M([\d.]+),([\d.]+) L([\d.]+),([\d.]+)"/.exec( markers )!;
		expect( Number( line[ 3 ] ) - Number( line[ 1 ] ) ).toBeCloseTo( 60, 3 );
		expect( line[ 2 ] ).toBe( line[ 4 ] );

		const levels = drawMarkers( file, section );
		expect( levels ).toMatch( /class="marker STOREY"[^>]*>.*>[^<]* \+0\.000<\/text>/ );

	} );

} );

describe( 'rooms', () => {

	it( 'a plan with rooms cuts each space and stamps its name and area', async () => {

		const file = await open();
		const body = file.byType( 'IfcGeometricRepresentationSubContext' ).find( ( context ) => context.get( 'ContextIdentifier' ) === 'Body' )!;
		const space = createEntity( file, { ifcClass: 'IfcSpace', name: '101' } );
		space.set( 'LongName', 'Office' );
		space.set( 'ObjectPlacement', file.create( 'IfcLocalPlacement', { RelativePlacement: file.create( 'IfcAxis2Placement3D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0, 0 ] } ) } ) } ) );
		// 5 m × 4 m, 3 m high
		assignRepresentation( file, space, addSlabRepresentation( file, body, { depth: 3, polyline: [[ 0.5, 0.5 ], [ 5.5, 0.5 ], [ 5.5, 4.5 ], [ 0.5, 4.5 ], [ 0.5, 0.5 ]] } ) );
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );

		const without = await drawLinework( file, plan );
		expect( without.svg ).not.toContain( 'IfcSpace' );
		const linework = await drawLinework( file, plan, { rooms: true } );
		const stamp = /<g class="IfcSpace stamp"[^>]*>(.*?)<\/g>/.exec( linework.svg )!;
		expect( [ ...stamp[ 1 ]!.matchAll( />([^<]+)<\/text>/g ) ].map( ( found ) => found[ 1 ] ) ).toEqual( [ '101', 'Office', '20.00 m²' ] );
		expect( linework.svg ).toContain( '<g class="IfcSpace cut"' );

	} );

} );

describe( 'schedules', () => {

	it( 'a door schedule: its rows, a change, a place on a sheet; the file keeps it', async () => {

		const file = await open();
		const id = addSchedule( file, { ifcClass: 'IfcDoor', name: 'Doors', columns: [ 'class', 'Name' ] } );
		expect( id ).toBe( 'S01' );
		// the two doors have the same class and name: one row, with a count of 2
		const table = scheduleTable( file, id );
		expect( table.columns ).toEqual( [ 'Count', 'class', 'Name' ] );
		expect( table.rows ).toHaveLength( 1 );
		expect( table.rows ).toEqual( [[ '2', 'IfcDoor', 'Door' ]] );

		editSchedule( file, id, { columns: [ 'Name' ], group: false } );
		expect( scheduleTable( file, id ).rows ).toEqual( [[ 'Door' ], [ 'Door' ]] );
		// the doors of this file have a name and no other value
		expect( propertyKeys( file, 'IfcDoor' ) ).toEqual( [ 'class', 'type', 'storey', 'Name' ] );

		const sheet = addSheet( file, { name: 'DOORS' } );
		addScheduleToSheet( file, sheet, id );
		const read = await again( file );
		expect( listSchedules( read ) ).toEqual( [ { id: 'S01', name: 'Doors', ifcClass: 'IfcDoor', columns: [ 'Name' ], group: false } ] );
		expect( listSheets( read )[ 0 ]!.schedules ).toEqual( [ 'S01' ] );
		// as Bonsai finds it: a SCHEDULE reference on the sheet, with the path of the schedule
		const references = read.byType( 'IfcDocumentReference' ).filter( ( reference: EntityInstance ) => reference.get( 'Description' ) === 'SCHEDULE' );
		expect( references.map( ( reference ) => reference.get( 'Location' ) ) ).toEqual( [ 'schedules/Doors.csv' ] );

		removeScheduleFromSheet( file, sheet, id );
		expect( listSheets( file )[ 0 ]!.schedules ).toEqual( [] );
		addScheduleToSheet( file, sheet, id );
		removeSchedule( file, id );
		expect( listSchedules( file ) ).toEqual( [] );
		expect( listSheets( file )[ 0 ]!.schedules ).toEqual( [] );

	} );

} );

describe( 'sheets', () => {

	it( 'each view has its title, the title block its revisions, a schedule its table', async () => {

		const a3 = PAPERS.find( ( paper ) => paper.name === 'A3' )!;
		const view = '<svg xmlns="http://www.w3.org/2000/svg" width="80mm" height="60mm" viewBox="0 0 80 60"><g/></svg>';
		// the second view goes under the first and its title
		const places = placeViews( a3, [ { drawing: 'a', width: 380, height: 100 }, { drawing: 'b', width: 80, height: 60 } ] );
		expect( places[ 1 ] ).toEqual( { drawing: 'b', x: 20, y: 20 + 100 + 12 + 10 } );

		const svg = sheetSvg( a3, [ { drawing: 'a', x: 20, y: 20, svg: view, title: { number: '1', name: 'GROUND FLOOR', scale: '1:100' } } ], {
			project: 'House', title: 'PLANS', number: 'A01', scale: '1:100', date: '2026-12-12', drawnBy: 'MO',
			revisions: [ { id: 'A', date: '2026-12-01', description: 'First issue' }, { id: 'B', date: '2026-12-12', description: 'Doors' } ],
		} );
		expect( svg ).toContain( '<text class="name" x="30" y="85.4">GROUND FLOOR</text>' );
		expect( svg ).toContain( '>First issue</text>' );
		expect( svg ).toMatch( /data-field="rev">B</ );

		const table = scheduleSvg( { name: 'Doors', columns: [ 'Count', 'Name', 'Pset_DoorCommon.FireRating' ], rows: [[ '2', 'D01', 'EI30' ]] } );
		expect( table ).toMatch( /^<svg [^>]*width="[\d.]+mm" height="21mm"/ );
		expect( [ ...table.matchAll( /class="head"[^>]*>([^<]+)</g ) ].map( ( found ) => found[ 1 ] ) ).toEqual( [ 'Count', 'Name', 'Fire Rating' ] );

	} );

} );
