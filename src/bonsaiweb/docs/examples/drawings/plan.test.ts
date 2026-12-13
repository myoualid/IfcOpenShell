// This file was generated with the assistance of an AI coding tool.
// tag::example
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
	PAPERS, addAnnotation, addDrawing, addDrawingToSheet, addSheet, cameraFromSection, drawAnnotations, drawingStyle, drawingSvg, drawLinework, editAnnotation,
	editDrawing, editSheet, listAnnotations, listDrawings, listSheets, modelBounds, openIfc, placeViews, planCamera, removeAnnotation, removeDrawing,
	removeDrawingFromSheet, removeSheet, sectionOfCamera, sheetSvg,
} from '@aeco-dev/bonsaiweb';

// two walls, two doors and two windows
const bytes = await readFile( new URL( '../../../apps/files/ifc/window_wall.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'window_wall.ifc' );

it( 'makes a plan and a section as semantic SVG', async () => {

	// the box of the model, in metres: the cameras cover it
	const bounds = ( await modelBounds( ifc ) )!;
	const plan = await addDrawing( ifc, { name: 'GROUND FLOOR', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ), scale: 100 } );
	// a section on a plane of the viewer: it cuts away where y > 5
	const section = await addDrawing( ifc, { name: 'SECTION A', camera: cameraFromSection( { normal: [ 0, 1, 0 ], offset: - 5 }, bounds ) } );
	expect( ( await listDrawings( ifc ) ).map( ( item ) => `${ item.name } ${ item.targetView } 1:${ item.scale }` ) ).toEqual( [ 'GROUND FLOOR PLAN_VIEW 1:100', 'SECTION A SECTION_VIEW 1:100' ] );

	// each <g> of the linework has the GlobalId of its element, and the classes of Bonsai
	const linework = await drawLinework( ifc, plan );
	expect( linework.svg ).toMatch( /<g class="IfcWall material-\w+ cut joined" ifc:guid="/ );
	expect( linework.elements ).toContain( String( ifc.byType( 'IfcDoor' )[ 0 ]!.get( 'GlobalId' ) ) );

	// the comments: a dimension, a tag that shows the name of a wall, and a revision cloud. Points are metres on the plane of the drawing
	const wall = String( ifc.byType( 'IfcWall' )[ 0 ]!.get( 'GlobalId' ) );
	await addAnnotation( ifc, plan, { kind: 'DIMENSION', points: [ { x: - 3, y: - 5 }, { x: 3, y: - 5 } ] } );
	const tag = await addAnnotation( ifc, plan, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: '{{Name}}', product: wall } );
	const cloud = await addAnnotation( ifc, plan, { kind: 'REVISION_CLOUD', points: [ { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 1 } ] } );
	await editAnnotation( ifc, tag, { text: 'W: {{Name}}' } );
	await removeAnnotation( ifc, cloud );
	expect( ( await listAnnotations( ifc, plan ) ).map( ( item ) => item.kind ) ).toEqual( [ 'DIMENSION', 'TEXT' ] );

	// the SVG document: the linework, the comments, and the stylesheet of Bonsai with the rules of Bonsai Web
	const svg = await drawingSvg( linework, await drawAnnotations( ifc, plan ) );
	expect( svg ).toContain( '>6000</text>' );
	const style = await drawingStyle();
	expect( svg ).toContain( `<style><![CDATA[\n${ style.css }\n]]></style>` );
	expect( style.css ).toContain( 'This file is part of Bonsai' );
	// the patterns, markers and symbols of Bonsai: a cut of the material "concrete" takes the pattern "concrete"
	expect( svg ).toContain( style.defs );
	expect( style.patterns ).toContain( 'concrete' );

	// the plane of the viewer that shows the cut of the section in 3D
	const [ shown ] = ( await listDrawings( ifc ) ).filter( ( item ) => item.id === section );
	expect( sectionOfCamera( shown!.camera ).offset ).toBeCloseTo( - 5 );
	await editDrawing( ifc, section, { scale: 50, exclude: 'IfcWindow' } );
	await removeDrawing( ifc, section );

} );

it( 'puts a drawing on a sheet', async () => {

	const [ plan ] = await listDrawings( ifc );
	const sheet = await addSheet( ifc, { name: 'PLANS' } );
	await addDrawingToSheet( ifc, sheet, plan!.id );
	await editSheet( ifc, sheet, { name: 'GENERAL' } );
	expect( ( await listSheets( ifc ) )[ 0 ] ).toMatchObject( { id: 'A01', name: 'GENERAL', drawings: [ plan!.id ] } );

	// the sheet SVG: an A3 with the plan at its first place
	const a3 = PAPERS.find( ( paper ) => paper.name === 'A3' )!;
	const drawing = await drawingSvg( await drawLinework( ifc, plan!.id ) );
	const [ place ] = placeViews( a3, [ { drawing: plan!.id, width: 81, height: 121 } ] );
	const svg = sheetSvg( a3, [ { ...place!, svg: drawing } ], { project: 'House', title: 'GENERAL', number: sheet, scale: '1:100', date: '2026-12-12', drawnBy: 'MO' } );
	expect( svg ).toContain( 'width="420mm" height="297mm"' );

	await removeDrawingFromSheet( ifc, sheet, plan!.id );
	await removeSheet( ifc, sheet );

} );
// end::example
