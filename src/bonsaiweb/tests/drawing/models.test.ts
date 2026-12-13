// This file was generated with the assistance of an AI coding tool.
//
// Large and several models, on window_wall.ifc (two walls, two doors, two
// windows, in millimetres):
//
//   slow shapes  an IfcAdvancedBrep, also mapped: its box from its points,
//                and a drawing that leaves it out on request
//   layers       the linework in layers: rooms, projection and cut by class
//   references   another model under a drawing, matched by georeferencing,
//                and the choices of the drawing in EPset_Drawing.References

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { addGeoreferencing, editGeoreferencing } from '@aeco-dev/ifcopenshell/api/georeference';
import { openIfc } from '../../src/ifc/layer.js';
import { addDrawing, editDrawing, elementBoxes, isSlowShape, loadPsetTemplates, modelBounds, readDrawing, removeDrawing } from '../../src/ifc/drawing.js';
import { cameraInFile, drawLinework, drawReference } from '../../src/ifc/drawing-svg.js';
import { planCamera } from '../../src/drawing/camera.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );
const open = async (): Promise<File> => openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'window_wall.ifc' );

/** A pyramid of planar advanced faces, 600 × 600 mm and 2000 mm high, as an IfcAdvancedBrep. */
function pyramid( file: File ): EntityInstance {

	const point = ( x: number, y: number, z: number ): EntityInstance => file.create( 'IfcCartesianPoint', { Coordinates: [ x, y, z ] } );
	const corners = [ point( 0, 0, 0 ), point( 600, 0, 0 ), point( 600, 600, 0 ), point( 0, 600, 0 ) ];
	const apex = point( 300, 300, 2000 );
	const vertex = new Map( [ ...corners, apex ].map( ( p ) => [ p, file.create( 'IfcVertexPoint', { VertexGeometry: p } ) ] ) );
	const edges = new Map<string, EntityInstance>();
	const edge = ( a: EntityInstance, b: EntityInstance ): EntityInstance => {

		const key = [ a.id(), b.id() ].sort().join( '-' );
		if ( ! edges.has( key ) ) edges.set( key, file.create( 'IfcEdgeCurve', { EdgeStart: vertex.get( a ), EdgeEnd: vertex.get( b ), EdgeGeometry: file.create( 'IfcPolyline', { Points: [ a, b ] } ), SameSense: true } ) );
		const found = edges.get( key )!;
		return file.create( 'IfcOrientedEdge', { EdgeElement: found, Orientation: ( found.get( 'EdgeStart' ) as EntityInstance ) === vertex.get( a ) } );

	};

	const face = ( ring: EntityInstance[] ): EntityInstance => {

		const [ a, b, c ] = ring.map( ( p ) => p.get( 'Coordinates' ) as number[] );
		const u = [ b![ 0 ]! - a![ 0 ]!, b![ 1 ]! - a![ 1 ]!, b![ 2 ]! - a![ 2 ]! ], v = [ c![ 0 ]! - a![ 0 ]!, c![ 1 ]! - a![ 1 ]!, c![ 2 ]! - a![ 2 ]! ];
		const normal = [ u[ 1 ]! * v[ 2 ]! - u[ 2 ]! * v[ 1 ]!, u[ 2 ]! * v[ 0 ]! - u[ 0 ]! * v[ 2 ]!, u[ 0 ]! * v[ 1 ]! - u[ 1 ]! * v[ 0 ]! ];
		const length = Math.hypot( ...normal );
		const plane = file.create( 'IfcPlane', { Position: file.create( 'IfcAxis2Placement3D', { Location: ring[ 0 ], Axis: file.create( 'IfcDirection', { DirectionRatios: normal.map( ( n ) => n / length ) } ) } ) } );
		const loop = file.create( 'IfcEdgeLoop', { EdgeList: ring.map( ( p, i ) => edge( p, ring[ ( i + 1 ) % ring.length ]! ) ) } );
		return file.create( 'IfcAdvancedFace', { Bounds: [ file.create( 'IfcFaceOuterBound', { Bound: loop, Orientation: true } ) ], FaceSurface: plane, SameSense: true } );

	};

	const [ a, b, c, d ] = corners as [ EntityInstance, EntityInstance, EntityInstance, EntityInstance ];
	const faces = [ face( [ a, d, c, b ] ), face( [ a, b, apex ] ), face( [ b, c, apex ] ), face( [ c, d, apex ] ), face( [ d, a, apex ] ) ];
	return file.create( 'IfcAdvancedBrep', { Outer: file.create( 'IfcClosedShell', { CfsFaces: faces } ) } );

}

/** A proxy at a point (mm) with a body of these items. */
function proxy( file: File, at: number[], items: EntityInstance[] ): EntityInstance {

	const body = file.byType( 'IfcGeometricRepresentationSubContext' ).find( ( context ) => context.get( 'ContextIdentifier' ) === 'Body' )!;
	const element = createEntity( file, { ifcClass: 'IfcBuildingElementProxy', name: 'Fitting' } );
	element.set( 'ObjectPlacement', file.create( 'IfcLocalPlacement', { RelativePlacement: file.create( 'IfcAxis2Placement3D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: at } ) } ) } ) );
	const shape = file.create( 'IfcShapeRepresentation', { ContextOfItems: body, RepresentationIdentifier: 'Body', RepresentationType: 'AdvancedBrep', Items: items } );
	element.set( 'Representation', file.create( 'IfcProductDefinitionShape', { Representations: [ shape ] } ) );
	return element;

}

describe( 'a drawing of an IFC2X3 model', () => {

	it( 'loads the Pset templates (an IFC4X3 file), adds a drawing and removes it again', async () => {

		const file = await openIfc( new Uint8Array( await readFile( new URL( '../../apps/files/ifc/georef_ifc2x3_pset.ifc', import.meta.url ) ) ), 'ifc2x3.ifc' );
		expect( file.schema() ).toBe( 'IFC2X3' );
		await loadPsetTemplates( file );
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 ) } );
		expect( readDrawing( file, plan ).name ).toBe( 'PLAN' );
		// IFC2X3 has no IfcDocumentReference.ReferencedDocument: the document of the drawing goes too
		removeDrawing( file, plan );
		expect( file.byType( 'IfcAnnotation' ) ).toHaveLength( 0 );
		expect( file.byType( 'IfcDocumentInformation' ).filter( ( info ) => info.get( 'Scope' ) === 'DRAWING' ) ).toHaveLength( 0 );

	} );

} );

describe( 'the elements with a slow shape', () => {

	it( 'finds an advanced B-rep, also mapped, takes its box from its points, and leaves it out of a drawing on request', async () => {

		const file = await open();
		const bounds = ( await modelBounds( file ) )!;
		const x = bounds.min[ 0 ] * 1000 + 1000, y = bounds.min[ 1 ] * 1000 + 1000, z = bounds.min[ 2 ] * 1000;
		const plain = proxy( file, [ x, y, z ], [ pyramid( file ) ] );

		// the same pyramid through a representation map, moved 1000 mm along X by the item
		const body = plain.get( 'Representation' ) as EntityInstance;
		const source = file.create( 'IfcRepresentationMap', { MappingOrigin: file.create( 'IfcAxis2Placement3D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0, 0 ] } ) } ), MappedRepresentation: ( body.get( 'Representations' ) as EntityInstance[] )[ 0 ] } );
		const target = file.create( 'IfcCartesianTransformationOperator3D', { LocalOrigin: file.create( 'IfcCartesianPoint', { Coordinates: [ 1000, 0, 0 ] } ), Scale: 1 } );
		const mapped = proxy( file, [ x, y, z ], [ file.create( 'IfcMappedItem', { MappingSource: source, MappingTarget: target } ) ] );

		expect( isSlowShape( file, plain ) ).toBe( true );
		expect( isSlowShape( file, mapped ) ).toBe( true );
		expect( isSlowShape( file, file.byType( 'IfcWall' )[ 0 ]! ) ).toBe( false );

		const boxes = await elementBoxes( file, [ plain.id(), mapped.id() ] );
		const box = ( id: number ): number[] => [ ...boxes.get( id )!.min, ...boxes.get( id )!.max ].map( ( v ) => Math.round( v * 1000 ) );
		expect( box( plain.id() ) ).toEqual( [ x, y, z, x + 600, y + 600, z + 2000 ].map( Math.round ) );
		expect( box( mapped.id() ) ).toEqual( [ x + 1000, y, z, x + 1600, y + 600, z + 2000 ].map( Math.round ) );

		await loadPsetTemplates( file );
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ) } );
		const quick = await drawLinework( file, plan, { slowShapes: false } );
		expect( quick.skipped?.sort() ).toEqual( [ String( plain.get( 'GlobalId' ) ), String( mapped.get( 'GlobalId' ) ) ].sort() );
		expect( quick.elements ).not.toContain( String( plain.get( 'GlobalId' ) ) );
		const full = await drawLinework( file, plan );
		expect( full.skipped ).toEqual( [] );
		expect( full.elements ).toContain( String( plain.get( 'GlobalId' ) ) );

	} );

} );

describe( 'the layers of a drawing', () => {

	it( 'puts the cut and the projection of each class in a layer that drawing programs show', async () => {

		const file = await open();
		await loadPsetTemplates( file );
		const bounds = ( await modelBounds( file ) )!;
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ) } );
		const { svg } = await drawLinework( file, plan );
		expect( svg ).toMatch( /^<g class="linework" inkscape:groupmode="layer" inkscape:label="Model">/ );
		expect( svg ).toContain( '<g class="layer" data-layer="cut" inkscape:groupmode="layer" inkscape:label="Cut">' );
		expect( svg ).toContain( 'data-layer="cut IfcWall" inkscape:groupmode="layer" inkscape:label="Cut: Wall"' );
		// each element is in the layer of its class
		const wallLayer = svg.slice( svg.indexOf( 'data-layer="cut IfcWall"' ) );
		expect( wallLayer.slice( 0, wallLayer.indexOf( '</g>\n</g>' ) ) ).toContain( 'class="IfcWall' );
		expect( svg.match( /data-layer="(cut|projection) Ifc\w+"/g )!.length ).toBeGreaterThan( 1 );

	} );

} );

describe( 'another model in a drawing', () => {

	it( 'draws the other model in grey under the drawing, and keeps the choice in EPset_Drawing', async () => {

		const file = await open(), other = await open();
		await loadPsetTemplates( file );
		const bounds = ( await modelBounds( file ) )!;
		const plan = addDrawing( file, { name: 'PLAN', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ) } );

		const under = await drawReference( file, plan, other, { name: 'structure.ifc', style: 'FILLED' } );
		expect( under.svg ).toMatch( /^<g class="reference FILLED" data-model="structure.ifc" inkscape:groupmode="layer" inkscape:label="Reference: structure.ifc">/ );
		// the same walls, at the same place on the paper
		const own = await drawLinework( file, plan );
		expect( under.elements.sort() ).toEqual( own.elements.sort() );
		expect( under.width ).toBe( own.width );
		// the reference file loses its camera after the call
		expect( other.byType( 'IfcAnnotation' ).filter( ( item ) => item.get( 'ObjectType' ) === 'DRAWING' ) ).toHaveLength( 0 );

		editDrawing( file, plan, { references: [ { model: 'structure.ifc', style: 'FILLED', over: false, visible: true }, { model: 'services.ifc', style: 'HALFTONE', over: true, visible: false } ] } );
		const reopened = await again( file );
		expect( readDrawing( reopened, plan ).references ).toEqual( [ { model: 'structure.ifc', style: 'FILLED', over: false, visible: true }, { model: 'services.ifc', style: 'HALFTONE', over: true, visible: false } ] );
		editDrawing( reopened, plan, { references: [] } );
		expect( readDrawing( reopened, plan ).references ).toEqual( [] );

	} );

	it( 'moves the camera from one file to the other through their map conversions', async () => {

		const file = await open(), other = await open();
		const camera = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
		// no map conversion in both: the worlds are the same
		expect( cameraInFile( camera, file, other ) ).toEqual( camera );

		// the other model is 100 m east and turned 90°: its world point (0, 0) is the map point (100, 0)
		addGeoreferencing( other );
		editGeoreferencing( other, { coordinateOperation: { Eastings: 100000, Northings: 0, OrthogonalHeight: 0, XAxisAbscissa: 0, XAxisOrdinate: 1, Scale: 1 } } );
		const moved = cameraInFile( camera, file, other );
		// the map point (5, 4) is 95 m west and 4 m north of the origin of the other model: in its turned world, x = 4 and y = 95
		expect( moved.origin.map( ( v ) => Math.round( v * 1000 ) / 1000 ) ).toEqual( [ 4, 95, 1.2 ] );
		// the X of the map is −Y in the turned world
		expect( moved.xAxis.map( ( v ) => Math.round( v * 1000 ) / 1000 + 0 ) ).toEqual( [ 0, - 1, 0 ] );
		expect( moved.zAxis.map( ( v ) => Math.round( v * 1000 ) / 1000 + 0 ) ).toEqual( [ 0, 0, 1 ] );

	} );

} );
