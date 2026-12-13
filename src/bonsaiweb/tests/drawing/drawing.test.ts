// This file was generated with the assistance of an AI coding tool.
//
// Drawings and sheets on the sample window_wall.ifc (two walls of one
// material, two doors, two windows, in millimetres):
//
//   entities     a drawing, its EPset_Drawing, group and document as Bonsai
//                writes them; read back after a write and a new open
//   cameras      planes of the viewer to cameras and back
//   linework     the SVG serializer: a plan and a section, the classes of
//                Bonsai, the join of the walls, the filters, the place of a
//                wall on the paper
//   annotations  each kind, a tag with {{Name}}, edits and removal
//   sheets       Bonsai's references, a rename, removal, the sheet SVG

import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { getPset } from '@aeco-dev/ifcopenshell/util/element';
import { openIfc } from '../../src/ifc/layer.js';
import { addAnnotation, addDrawing, addDrawingToSheet, addSheet, editAnnotation, editDrawing, editSheet, listAnnotations, listDrawings, listSheets, modelBounds, readDrawing, removeAnnotation, removeDrawing, removeDrawingFromSheet, removeSheet } from '../../src/ifc/drawing.js';
import { drawAnnotations, drawLinework, toPaper } from '../../src/ifc/drawing-svg.js';
import { cameraFromSection, planCamera, sectionOfCamera } from '../../src/drawing/camera.js';
import type { Bounds } from '../../src/drawing/camera.js';
import { drawingSvg } from '../../src/drawing/svg.js';
import { PAPERS, placeViews, sheetSvg } from '../../src/drawing/sheet.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );

const open = async (): Promise<File> => openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'window_wall.ifc' );
const guid = ( element: EntityInstance ): string => String( element.get( 'GlobalId' ) );
const close = ( a: number[], b: number[], digits = 6 ): void => a.forEach( ( value, i ) => expect( value ).toBeCloseTo( b[ i ]!, digits ) );

let bounds: Bounds;

beforeAll( async () => {

	bounds = ( await modelBounds( await open() ) )!;

} );

describe( 'the box of the model', () => {

	it( 'covers the walls, in metres', () => {

		close( bounds.min, [ - 0.1, 0, 0 ], 3 );
		close( bounds.max, [ 6, 10.1, 3 ], 3 );

	} );

} );

describe( 'cameras', () => {

	it( 'a horizontal plane of the viewer gives a plan that looks down at the cut', () => {

		// the viewer cuts away where z > 1.2
		const camera = cameraFromSection( { normal: [ 0, 0, 1 ], offset: - 1.2 }, bounds );
		close( camera.origin, [ 2.95, 5.05, 1.2 ], 3 );
		close( camera.zAxis, [ 0, 0, 1 ] );
		close( camera.xAxis, [ 1, 0, 0 ] );
		expect( camera.width ).toBeCloseTo( 8.1, 3 );
		expect( camera.height ).toBeCloseTo( 12.1, 3 );
		expect( camera.depth ).toBeCloseTo( 2.2, 3 );
		expect( planCamera( bounds, 1.2 ) ).toEqual( camera );

	} );

	it( 'a vertical plane gives a section that looks into the side that stays, with y up', () => {

		// the viewer cuts away where y > 5: the camera looks along -y
		const camera = cameraFromSection( { normal: [ 0, 1, 0 ], offset: - 5 }, bounds );
		close( camera.zAxis, [ 0, 1, 0 ] );
		close( camera.xAxis, [ - 1, 0, 0 ] );
		close( camera.origin, [ 2.95, 5, 1.5 ], 3 );
		expect( camera.depth ).toBeCloseTo( 6, 3 );

	} );

	it( 'gives back the plane of the viewer', () => {

		const plane = { normal: [ 0.6, 0.8, 0 ] as [ number, number, number ], offset: - 3 };
		const back = sectionOfCamera( cameraFromSection( plane, bounds ) );
		close( back.normal, plane.normal );
		expect( back.offset ).toBeCloseTo( plane.offset, 6 );

	} );

} );

describe( 'drawing entities', () => {

	it( 'writes a drawing as Bonsai does, and reads it back after a save', async () => {

		const file = await open();
		const camera = planCamera( bounds, 1.2 );
		const id = addDrawing( file, { name: 'GROUND FLOOR', camera, scale: 50 } );
		const saved = await again( file );
		const [ drawing, ...more ] = listDrawings( saved );
		expect( more ).toEqual( [] );
		expect( drawing ).toMatchObject( { id, name: 'GROUND FLOOR', targetView: 'PLAN_VIEW', scale: 50, include: null, exclude: null, location: 'drawings/GROUND FLOOR.svg', annotations: [] } );
		close( drawing!.camera.origin, camera.origin );
		close( drawing!.camera.xAxis, camera.xAxis );
		close( drawing!.camera.zAxis, camera.zAxis );
		for ( const key of [ 'width', 'height', 'depth' ] as const ) expect( drawing!.camera[ key ] ).toBeCloseTo( camera[ key ], 6 );

		const element = saved.byGuid( id );
		expect( element.get( 'ObjectType' ) ).toBe( 'DRAWING' );
		expect( getPset( element, 'EPset_Drawing' ) ).toMatchObject( {
			TargetView: 'PLAN_VIEW', Scale: '1/50', HumanScale: '1:50', HasLinework: true, HasAnnotation: true, HasUnderlay: false,
			Stylesheet: 'drawings/assets/default.css', Symbols: 'drawings/assets/symbols.svg', CurrentShadingStyle: 'Blender Default',
		} );
		// the DRAWING group in the group DRAWINGS
		const group = element.inverse( 'HasAssignments' ).map( ( rel ) => rel.get( 'RelatingGroup' ) as EntityInstance ).find( ( item ) => item?.get( 'ObjectType' ) === 'DRAWING' )!;
		expect( group.get( 'Name' ) ).toBe( 'GROUND FLOOR' );
		const parent = group.inverse( 'HasAssignments' ).map( ( rel ) => rel.get( 'RelatingGroup' ) as EntityInstance )[ 0 ]!;
		expect( [ parent.get( 'Name' ), parent.get( 'ObjectType' ) ] ).toEqual( [ 'DRAWINGS', 'DRAWINGS' ] );
		// the document DRAWING under the document DRAWINGS
		const info = saved.byType( 'IfcDocumentInformation' ).find( ( item ) => item.get( 'Scope' ) === 'DRAWING' )!;
		expect( [ info.get( 'Name' ), info.get( 'Identification' ) ] ).toEqual( [ 'GROUND FLOOR', 'X' ] );
		expect( saved.byType( 'IfcDocumentInformation' ).some( ( item ) => item.get( 'Scope' ) === 'DRAWINGS' && item.get( 'Name' ) === 'DRAWINGS' ) ).toBe( true );

	} );

	it( 'gives a unique name, and a section by default for a camera that does not look down', async () => {

		const file = await open();
		addDrawing( file, { name: 'A', camera: planCamera( bounds, 1.2 ) } );
		const second = addDrawing( file, { name: 'A', camera: cameraFromSection( { normal: [ 1, 0, 0 ], offset: - 2 }, bounds ) } );
		expect( readDrawing( file, second ) ).toMatchObject( { name: 'A 2', targetView: 'SECTION_VIEW', scale: 100 } );

	} );

	it( 'edits the name, the scale, the filters and the camera', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'P', camera: planCamera( bounds, 1.2 ) } );
		const camera = planCamera( bounds, 2.5 );
		editDrawing( file, id, { name: 'UPPER', scale: 200, exclude: 'IfcWindow', camera } );
		const drawing = readDrawing( await again( file ), id );
		expect( drawing ).toMatchObject( { name: 'UPPER', scale: 200, exclude: 'IfcWindow', location: 'drawings/UPPER.svg' } );
		expect( drawing.camera.origin[ 2 ] ).toBeCloseTo( 2.5, 6 );
		// one camera body: the old one went
		expect( file.byType( 'IfcExtrudedAreaSolid' ).filter( ( item ) => ( item.get( 'SweptArea' ) as EntityInstance ).isA( 'IfcRectangleProfileDef' ) ).length ).toBe( 1 );

	} );

	it( 'reads the camera of a drawing with a mesh body, as Bonsai writes it', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'MESH', camera: planCamera( bounds, 1.2 ) } );
		const element = file.byGuid( id );
		const body = ( element.get( 'Representation' ) as EntityInstance ).get( 'Representations' ) as EntityInstance[];
		// a box of 4000 × 2000 mm, 3000 mm deep, as a face set
		const box = file.create( 'IfcPolygonalFaceSet', {
			Coordinates: file.create( 'IfcCartesianPointList3D', { CoordList: [[ - 2000, - 1000, - 3000 ], [ 2000, - 1000, - 3000 ], [ 2000, 1000, - 3000 ], [ - 2000, 1000, - 3000 ], [ - 2000, - 1000, 0 ], [ 2000, - 1000, 0 ], [ 2000, 1000, 0 ], [ - 2000, 1000, 0 ]] } ),
			Faces: [[ 1, 2, 3, 4 ], [ 5, 6, 7, 8 ], [ 1, 2, 6, 5 ], [ 2, 3, 7, 6 ], [ 3, 4, 8, 7 ], [ 4, 1, 5, 8 ]].map( ( face ) => file.create( 'IfcIndexedPolygonalFace', { CoordIndex: face } ) ),
		} );
		body[ 0 ]!.set( 'Items', [ box ] );
		expect( readDrawing( file, id ).camera ).toMatchObject( { width: 4, height: 2, depth: 3 } );

	} );

} );

describe( 'linework', () => {

	it( 'cuts a plan with the SVG serializer: the walls join, each group has its element and the classes of Bonsai', async () => {

		const file = await open();
		const camera = planCamera( bounds, 1.2 );
		const id = addDrawing( file, { name: 'PLAN', camera, scale: 100 } );
		const linework = await drawLinework( file, id );
		expect( linework.width ).toBeCloseTo( 81, 3 );
		expect( linework.height ).toBeCloseTo( 121, 3 );

		const walls = file.byType( 'IfcWall' ).map( guid );
		const doors = file.byType( 'IfcDoor' ).map( guid );
		expect( linework.elements ).toEqual( expect.arrayContaining( [ ...walls, ...doors ] ) );
		// no openings, no camera
		const skipped = [ ...file.byType( 'IfcOpeningElement' ).map( guid ), id ];
		expect( linework.elements.filter( ( item ) => skipped.includes( item ) ) ).toEqual( [] );

		// the two walls, one material: one joined cut
		const joined = [ ...linework.svg.matchAll( /<g class="IfcWall material-(\w+) cut joined" ifc:guid="[^"]+" ifc:guids="([^"]+)"/g ) ];
		expect( joined ).toHaveLength( 1 );
		expect( joined[ 0 ]![ 2 ]!.split( ' ' ).sort() ).toEqual( [ ...walls ].sort() );
		expect( linework.svg ).toMatch( /class="IfcDoor material-\w+ projection" ifc:guid=/ );
		// the projection is under the cut
		expect( linework.svg.indexOf( 'projection' ) ).toBeLessThan( linework.svg.indexOf( ' cut' ) );

		// the corner of the walls (world 0, 0) is on the cut, at its place on the paper
		const corner = toPaper( readDrawing( file, id ), { x: 0 - camera.origin[ 0 ], y: 0 - camera.origin[ 1 ] } );
		const d = /ifc:guids="[^"]+"><path fill-rule="evenodd" d="([^"]+)"/.exec( linework.svg )![ 1 ]!;
		const points = [ ...d.matchAll( /(-?[\d.]+),(-?[\d.]+)/g ) ].map( ( m ) => [ Number( m[ 1 ] ), Number( m[ 2 ] ) ] );
		const nearest = Math.min( ...points.map( ( [ x, y ] ) => Math.hypot( x! - corner.x, y! - corner.y ) ) );
		expect( nearest ).toBeLessThan( 0.6 ); // the wall is 50 mm thick: 0.5 mm at 1:100

	}, 120_000 );

	it( 'draws a section, and the exact method too', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'SECTION', camera: cameraFromSection( { normal: [ 0, 1, 0 ], offset: - 5 }, bounds ) } );
		for ( const exact of [ false, true ] ) {

			const linework = await drawLinework( file, id, { exact } );
			expect( linework.height ).toBeCloseTo( 50, 3 );
			expect( linework.svg ).toMatch( /class="IfcWall material-\w+ cut/ );

		}

	}, 120_000 );

	it( 'leaves out the elements of EPset_Drawing.Exclude, and keeps only those of Include', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ), exclude: 'IfcWindow' } );
		const windows = file.byType( 'IfcWindow' ).map( guid );
		expect( ( await drawLinework( file, id ) ).elements.filter( ( item ) => windows.includes( item ) ) ).toEqual( [] );
		editDrawing( file, id, { exclude: null, include: 'IfcDoor' } );
		const only = ( await drawLinework( file, id ) ).elements;
		expect( only.sort() ).toEqual( file.byType( 'IfcDoor' ).map( guid ).sort() );

	}, 120_000 );

	it( 'gives a whole SVG document with the stylesheet', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		const svg = await drawingSvg( await drawLinework( file, id ), drawAnnotations( file, id ) );
		expect( svg ).toMatch( /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" xmlns:ifc="http:\/\/www\.ifcopenshell\.org\/ns" xmlns:inkscape="http:\/\/www\.inkscape\.org\/namespaces\/inkscape" width="81mm" height="121mm" viewBox="0 0 81 121">/ );
		expect( svg ).toContain( '<style>' );
		expect( svg ).toContain( '<g class="annotation" inkscape:groupmode="layer" inkscape:label="Annotations">' );
		expect( svg.trim().endsWith( '</svg>' ) ).toBe( true );

	}, 120_000 );

} );

describe( 'annotations', () => {

	it( 'adds each kind, reads them back after a save, and draws them on the paper', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ), scale: 100 } );
		const wall = file.byType( 'IfcWall' )[ 0 ]!;
		const dimension = addAnnotation( file, id, { kind: 'DIMENSION', points: [ { x: - 2, y: 4 }, { x: 1.5, y: 4 } ] } );
		const tag = addAnnotation( file, id, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: '{{Name}} / {{class}}', product: guid( wall ) } );
		addAnnotation( file, id, { kind: 'TEXT_LEADER', points: [ { x: 1, y: 1 }, { x: 2, y: 2 } ], text: 'Note' } );
		addAnnotation( file, id, { kind: 'LINEWORK', points: [ { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 } ] } );
		addAnnotation( file, id, { kind: 'REVISION_CLOUD', points: [ { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 } ] } );
		expect( () => addAnnotation( file, id, { kind: 'DIMENSION', points: [ { x: 0, y: 0 } ] } ) ).toThrow( /needs 2 points/ );

		const saved = await again( file );
		const items = listAnnotations( saved, id );
		expect( items.map( ( item ) => item.kind ) ).toEqual( [ 'DIMENSION', 'TEXT', 'TEXT_LEADER', 'LINEWORK', 'REVISION_CLOUD' ] );
		expect( readDrawing( saved, id ).annotations ).toHaveLength( 5 );
		const read = items.find( ( item ) => item.id === dimension )!;
		close( read.points.flatMap( ( p ) => [ p.x, p.y ] ), [ - 2, 4, 1.5, 4 ] );
		expect( items.find( ( item ) => item.id === tag ) ).toMatchObject( { text: '{{Name}} / {{class}}', product: guid( wall ), points: [ { x: expect.closeTo( 0, 6 ), y: expect.closeTo( 0, 6 ) } ] } );
		expect( saved.byGuid( tag ).get( 'ObjectType' ) ).toBe( 'TEXT' );
		// in the Annotation context of the plan, as Bonsai puts it
		const rep = ( ( saved.byGuid( tag ).get( 'Representation' ) as EntityInstance ).get( 'Representations' ) as EntityInstance[] )[ 0 ]!;
		const context = rep.get( 'ContextOfItems' ) as EntityInstance;
		expect( [ context.get( 'ContextType' ), context.get( 'ContextIdentifier' ), context.get( 'TargetView' ) ] ).toEqual( [ 'Plan', 'Annotation', 'PLAN_VIEW' ] );

		const svg = drawAnnotations( saved, id );
		expect( svg ).toContain( `>${ String( wall.get( 'Name' ) ) } / IfcWall</text>` );
		expect( svg ).toContain( '>3500</text>' ); // the length of the dimension, in millimetres
		expect( svg ).toContain( 'marker-start="url(#leader)"' );
		// the cloud: 2 m × 1 m at 1:100 is 20 × 10 mm, arcs of about 4 mm: 5 + 3 + 5 + 3
		expect( /<g class="IfcAnnotation REVISION_CLOUD"[^>]*><path d="([^"]+)"/.exec( svg )![ 1 ]!.match( /A/g ) ).toHaveLength( 16 );
		// the text is at the middle of the paper: the origin of the camera
		expect( svg ).toMatch( /<text x="40.5" y="60.5">/ );

	} );

	it( 'edits the points, the text and the element, and removes', async () => {

		const file = await open();
		const id = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		const [ first, second ] = file.byType( 'IfcWall' );
		const tag = addAnnotation( file, id, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: '{{Name}}', product: guid( first! ) } );
		editAnnotation( file, tag, { points: [ { x: 1, y: 2 } ], text: 'W: {{Name}}', product: guid( second! ) } );
		const [ item ] = listAnnotations( file, id );
		expect( item ).toMatchObject( { text: 'W: {{Name}}', product: guid( second! ) } );
		close( [ item!.points[ 0 ]!.x, item!.points[ 0 ]!.y ], [ 1, 2 ] );
		expect( file.byType( 'IfcRelAssignsToProduct' ) ).toHaveLength( 1 );
		removeAnnotation( file, tag );
		expect( listAnnotations( file, id ) ).toEqual( [] );

	} );

} );

describe( 'sheets', () => {

	it( 'writes a sheet with the references of Bonsai, and follows a rename of its drawing', async () => {

		const file = await open();
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		const section = addDrawing( file, { name: 'SECTION', camera: cameraFromSection( { normal: [ 0, 1, 0 ], offset: - 5 }, bounds ) } );
		const sheet = addSheet( file, { name: 'GENERAL' } );
		expect( sheet ).toBe( 'A01' );
		expect( addSheet( file ) ).toBe( 'A02' );
		addDrawingToSheet( file, sheet, plan );
		addDrawingToSheet( file, sheet, section );
		addDrawingToSheet( file, sheet, plan ); // once only

		const saved = await again( file );
		expect( listSheets( saved )[ 0 ] ).toEqual( { id: 'A01', name: 'GENERAL', drawings: [ plan, section ], schedules: [], images: [], layout: 'layouts/A01 - GENERAL.svg' } );
		const references = saved.byType( 'IfcDocumentReference' ).filter( ( item ) => ( item.get( 'ReferencedDocument' ) as EntityInstance | null )?.get( 'Identification' ) === 'A01' );
		expect( references.map( ( item ) => [ item.get( 'Description' ), item.get( 'Identification' ), item.get( 'Location' ) ] ) ).toEqual( [
			// Bonsai's document.add_reference gives each reference the Identification X
			[ 'LAYOUT', 'X', 'layouts/A01 - GENERAL.svg' ],
			[ 'TITLEBLOCK', 'X', 'layouts/titleblocks/A1.svg' ],
			[ 'DRAWING', '1', 'drawings/PLAN.svg' ],
			[ 'DRAWING', '2', 'drawings/SECTION.svg' ],
		] );

		editDrawing( saved, plan, { name: 'GROUND' } );
		editSheet( saved, sheet, { name: 'PLANS' } );
		expect( listSheets( saved )[ 0 ] ).toMatchObject( { name: 'PLANS', drawings: [ plan, section ], layout: 'layouts/A01 - PLANS.svg' } );

		removeDrawingFromSheet( saved, sheet, section );
		expect( listSheets( saved )[ 0 ]!.drawings ).toEqual( [ plan ] );
		// a removed drawing leaves no reference on the sheet, and no annotation
		addAnnotation( saved, plan, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: 'x' } );
		removeDrawing( saved, plan );
		expect( listSheets( saved )[ 0 ]!.drawings ).toEqual( [] );
		expect( saved.byType( 'IfcAnnotation' ).map( guid ) ).toEqual( [ section ] );
		removeSheet( saved, sheet );
		expect( listSheets( saved ).map( ( item ) => item.id ) ).toEqual( [ 'A02' ] );

	} );

	it( 'places views in rows, and makes the sheet SVG with each drawing at its scale', async () => {

		const paper = PAPERS.find( ( item ) => item.name === 'A3' )!;
		expect( placeViews( paper, [ { drawing: 'a', width: 200, height: 100 }, { drawing: 'b', width: 200, height: 80 }, { drawing: 'c', width: 50, height: 50 } ] ) ).toEqual( [
			{ drawing: 'a', x: 20, y: 20 }, { drawing: 'b', x: 20, y: 142 }, { drawing: 'c', x: 230, y: 142 },
		] );

		const file = await open();
		const id = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, 1.2 ) } );
		const drawing = await drawingSvg( await drawLinework( file, id ) );
		const svg = sheetSvg( paper, [ { drawing: id, x: 20, y: 20, svg: drawing } ], { project: 'House', title: 'Plan', number: 'A01', scale: '1:100', date: '2026-12-12', drawnBy: 'MO' } );
		expect( svg ).toMatch( /width="420mm" height="297mm" viewBox="0 0 420 297"/ );
		expect( svg ).toContain( `<svg class="view" data-drawing="${ id }" x="20" y="20" width="81" height="121" viewBox="0 0 81 121"` );
		expect( svg ).toContain( 'data-field="title">Plan</text>' );
		expect( svg ).toContain( 'class="IfcWall' );

	}, 120_000 );

} );
