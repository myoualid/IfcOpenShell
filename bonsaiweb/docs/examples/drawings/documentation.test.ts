// This file was generated with the assistance of an AI coding tool.
// tag::example
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
	PAPERS, addAnnotation, addDrawing, addDrawingToSheet, addImage, addImageToSheet, addSchedule, addScheduleToSheet, addSheet, detailCamera, drawAnnotations, drawingSvg, drawLinework,
	drawMarkers, editDrawing, editSchedule, listDrawings, listImages, listSchedules, listSheets, listStoreys, modelBounds, openIfc, planCamera, propertyKeys, removeImage, removeImageFromSheet,
	removeSchedule, removeScheduleFromSheet, scheduleSvg, scheduleTable, sectionCameraFromLine, sheetSvg, splitCameras, splitDrawing, fitCamera, mainAngle, drawReference,
	listSlowShapes,
} from '@aeco-dev/bonsaiweb';

// two walls, two doors and two windows on one storey
const bytes = await readFile( new URL( '../../../apps/files/ifc/window_wall.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'window_wall.ifc' );

it( 'draws a section and a detail from the plan, with their markers', async () => {

	const bounds = ( await modelBounds( ifc ) )!;
	const camera = planCamera( bounds, bounds.min[ 2 ] + 1.2 );
	const plan = await addDrawing( ifc, { name: 'GROUND FLOOR', camera } );
	// a line across the plan, as the section tool of Archicad: the section looks to its left
	const section = await addDrawing( ifc, { name: 'SECTION A', camera: sectionCameraFromLine( camera, { x: - 3, y: 0 }, { x: 3, y: 0 }, bounds ) } );
	// a rectangle of the plan, at 1:20
	const detail = await addDrawing( ifc, { name: 'DETAIL 1', camera: detailCamera( camera, { x: - 3, y: - 5 }, { x: - 1, y: - 3 } ), scale: 20 } );

	// the plan shows the line of the section and the box of the detail; their heads have the labels
	const markers = await drawMarkers( ifc, plan, { labels: { [ section ]: 'A', [ detail ]: '1' } } );
	expect( markers ).toContain( `class="marker SECTION" data-drawing="${ section }"` );
	expect( markers ).toContain( `class="marker DETAIL" data-drawing="${ detail }"` );
	// the section shows the level of the storey
	expect( await drawMarkers( ifc, section ) ).toContain( 'class="marker STOREY"' );

	// the dimensions and symbols of a plan
	await addAnnotation( ifc, plan, { kind: 'DIMENSION', points: [ { x: - 3, y: - 5.5 }, { x: 0, y: - 5.5 }, { x: 3, y: - 5.5 } ] } );   // a chain
	await addAnnotation( ifc, plan, { kind: 'ANGLE', points: [ { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 } ] } );
	await addAnnotation( ifc, plan, { kind: 'FILL_AREA', points: [ { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 } ] } );
	await addAnnotation( ifc, plan, { kind: 'SYMBOL', points: [ { x: 3, y: 5 } ], text: 'NORTH' } );
	await addAnnotation( ifc, section, { kind: 'SECTION_LEVEL', points: [ { x: 0, y: 0 }, { x: 1, y: 0 } ] } );
	const annotations = await drawAnnotations( ifc, plan );
	expect( annotations ).toContain( '>3000</text>' );
	expect( annotations ).toContain( '>90°</text>' );
	expect( annotations ).toContain( '>2.00 m²</text>' );

	// a plan with rooms gives each space a stamp; this model has no space
	const svg = await drawingSvg( await drawLinework( ifc, plan, { rooms: true } ), markers + annotations );
	expect( svg ).not.toContain( '<g class="IfcSpace stamp"' );

} );

it( 'lists the doors in a schedule, and puts it on a sheet', async () => {

	const doors = await addSchedule( ifc, { ifcClass: 'IfcDoor', name: 'Doors', columns: [ 'Name', 'storey' ] } );
	expect( await propertyKeys( ifc, 'IfcDoor' ) ).toContain( 'Name' );
	// the two doors are one row, with a count
	expect( ( await scheduleTable( ifc, doors ) ).rows ).toEqual( [[ '2', 'Door', 'My Storey' ]] );
	await editSchedule( ifc, doors, { group: false } );
	expect( ( await listSchedules( ifc ) )[ 0 ] ).toMatchObject( { id: 'S01', ifcClass: 'IfcDoor', group: false } );

	const sheet = await addSheet( ifc, { name: 'PLANS' } );
	await addScheduleToSheet( ifc, sheet, doors );
	const table = scheduleSvg( await scheduleTable( ifc, doors ) );
	const a3 = PAPERS.find( ( paper ) => paper.name === 'A3' )!;
	const page = sheetSvg( a3, [ { drawing: doors, x: 20, y: 20, svg: table } ], {
		project: 'House', title: 'PLANS', number: sheet, scale: '', date: '2026-12-12', drawnBy: 'MO',
		revisions: [ { id: 'A', date: '2026-12-12', description: 'First issue' } ],
	} );
	expect( page ).toContain( '>First issue</text>' );

	await removeScheduleFromSheet( ifc, sheet, doors );
	await removeSchedule( ifc, doors );
	expect( await listSchedules( ifc ) ).toEqual( [] );
	await addDrawingToSheet( ifc, sheet, ( await addDrawing( ifc, { name: 'ROOF', camera: planCamera( ( await modelBounds( ifc ) )!, 2.9 ) } ) ) );

} );

it( 'makes a plan of each storey, hides its section markers, and puts a picture on a sheet', async () => {

	const bounds = ( await modelBounds( ifc ) )!;
	const plans: string[] = [];
	for ( const storey of await listStoreys( ifc ) ) plans.push( await addDrawing( ifc, { name: storey.name, camera: planCamera( bounds, storey.elevation + 1.2 ) } ) );
	expect( plans ).toHaveLength( 1 );   // My Storey

	// the plan keeps its choice of markers: here no sections
	await editDrawing( ifc, plans[ 0 ]!, { markers: [ 'ELEVATION', 'DETAIL' ] } );
	expect( await drawMarkers( ifc, plans[ 0 ]! ) ).not.toContain( 'marker SECTION' );

	// a snapshot of the 3D model: the IFC file keeps its path; the PNG goes next to the IFC file at that path
	const picture = await addImage( ifc, { name: 'Front view', width: 160, height: 90 } );
	expect( ( await listImages( ifc ) ).find( ( item ) => item.id === picture )?.location ).toBe( 'references/Front view.png' );
	const sheet = await addSheet( ifc, { name: '3D VIEWS' } );
	await addImageToSheet( ifc, sheet, picture );
	expect( ( await listSheets( ifc ) ).find( ( item ) => item.id === sheet )?.images ).toEqual( [ picture ] );
	await removeImageFromSheet( ifc, sheet, picture );
	await removeImage( ifc, picture );
	expect( await listImages( ifc ) ).toEqual( [] );

} );

it( 'splits a plan that is too large for its sheet: one part on each sheet, with match lines', async () => {

	const plan = await addDrawing( ifc, { name: 'SITE', camera: planCamera( ( await modelBounds( ifc ) )!, 1.2 ), scale: 20 } );
	// the room for one part on a sheet, in millimetres: here a small one, so that the plan needs 2 × 2 parts
	const [ whole ] = ( await listDrawings( ifc ) ).filter( ( item ) => item.id === plan );
	const room = { width: whole!.camera.width * 1000 / 20 / 2 + 1, height: whole!.camera.height * 1000 / 20 / 2 + 1 };
	expect( splitCameras( whole!.camera, 20, room ) ).toHaveLength( 4 );

	const parts = await splitDrawing( ifc, plan, room );
	for ( const part of parts ) await addDrawingToSheet( ifc, await addSheet( ifc, { name: 'SITE' } ), part );
	// a part with no element gets no drawing: here the walls make an L, and the bottom right part is empty
	expect( parts ).toHaveLength( 3 );
	// the whole plan shows the box of each part; each part shows a match line to the part at its side and under it
	expect( ( await drawMarkers( ifc, plan ) ).match( /marker SPLIT"/g ) ).toHaveLength( 3 );
	expect( ( await drawMarkers( ifc, parts[ 0 ]! ) ).match( /MATCH LINE/g ) ).toHaveLength( 2 );

} );

it( 'turns a plan to the grid, and shows another model of the same site under it', async () => {

	// the grid of this model is along world X; a turned camera fits the model again
	const angle = await mainAngle( ifc ) * Math.PI / 180;
	const camera = await fitCamera( ifc, { ...planCamera( ( await modelBounds( ifc ) )!, 1.2 ), xAxis: [ Math.cos( angle ), Math.sin( angle ), 0 ] } );
	const plan = await addDrawing( ifc, { name: 'SERVICES', camera } );

	// the other model: here the same file again. The georeferencing of the two files matches them
	const structure = await openIfc( bytes, 'structure.ifc' );
	const under = await drawReference( ifc, plan, structure, { name: 'structure.ifc', style: 'FILLED' } );
	expect( under.svg ).toContain( 'class="reference FILLED" data-model="structure.ifc"' );
	// the drawing keeps the choice: the Drawings app reads it to draw the other model under the plan
	await editDrawing( ifc, plan, { references: [ { model: 'structure.ifc', style: 'FILLED', over: false, visible: true } ] } );
	expect( ( await listDrawings( ifc ) ).find( ( item ) => item.id === plan )?.references[ 0 ]?.style ).toBe( 'FILLED' );

	// elements with an IfcAdvancedBrep take seconds each: a drawing can leave them out
	expect( await listSlowShapes( ifc ) ).toEqual( [] );
	expect( ( await drawLinework( ifc, plan, { slowShapes: false } ) ).skipped ).toEqual( [] );

} );
// end::example
