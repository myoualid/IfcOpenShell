// This file was generated with the assistance of an AI coding tool.
//
// Authoring on a blank file (millimetre units): types with their material
// sets, materials, storeys, and walls, slabs, columns, beams, doors and
// windows of those types. Each edit is read back after a new open of the
// file, so it is in the IFC and not only in memory.

import { describe, expect, it } from 'vitest';
import type { File } from '@aeco-dev/ifcopenshell';
import { blankIfc } from '../../src/ifc/file.js';
import { openIfc } from '../../src/ifc/layer.js';
import {
	addBeam, addColumn, addFilling, addLayer, addMaterial, addSlab, addStorey, addType, addWall, duplicateType, editLayer, editMaterial, editType, joinWalls,
	moveFilling, moveLayer, readElement, readMaterials, readStoreys, readTypes, removeElement, removeLayer, removeMaterial, removeType, setElementType, setHeight,
	setOpening, setProfile, addConstituentOf, editConstituentOf, removeConstituentOf, editWall,
} from '../../src/ifc/author.js';

const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'model.ifc' );
const type = ( file: File, name: string ) => readTypes( file ).find( ( item ) => item.name === name )!;

/** The plan of the body of a wall in metres, in the frame of the wall: X along the axis from its start. */
function outline( file: File, guid: string ): number[][] {

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const body = ( file.byGuid( guid ) as any ).Representation.Representations.find( ( item: any ) => item.RepresentationIdentifier === 'Body' );
	let solid = body.Items[ 0 ];
	while ( solid.isA( 'IfcBooleanResult' ) ) solid = solid.FirstOperand;
	const curve = solid.SweptArea.OuterCurve;
	const points: number[][] = curve.isA( 'IfcIndexedPolyCurve' ) ? curve.Points.CoordList : curve.Points.map( ( point: { Coordinates: number[] } ) => point.Coordinates );
	return points.map( ( point ) => point.map( ( value ) => Math.round( value ) / 1000 ) );

}

const xs = ( points: number[][] ): number[] => points.map( ( point ) => point[ 0 ]! );

async function library(): Promise<File> {

	const file = await blankIfc();
	addMaterial( file, { name: 'Brick', color: [ 0.7, 0.35, 0.25 ] } );
	addType( file, { ifcClass: 'IfcWallType', name: 'Cavity wall', layers: [ { name: 'Outer leaf', material: 'Brick', thickness: 0.1 }, { material: 'Insulation', thickness: 0.1 }, { material: 'Block', thickness: 0.1 } ] } );
	addType( file, { ifcClass: 'IfcWallType', name: 'Partition', layers: [ { material: 'Plasterboard', thickness: 0.1 } ] } );
	addType( file, { ifcClass: 'IfcSlabType', name: 'Slab 200' } );
	addType( file, { ifcClass: 'IfcColumnType', name: 'C300' } );
	addType( file, { ifcClass: 'IfcBeamType', name: 'IPE300' } );
	addType( file, { ifcClass: 'IfcDoorType', name: 'Door 900' } );
	addType( file, { ifcClass: 'IfcWindowType', name: 'Window 1200', opening: { operation: 'DOUBLE_PANEL_VERTICAL' } } );
	return file;

}

describe( 'types and materials', () => {

	it( 'adds a type of each kind with its material set', async () => {

		const file = await again( await library() );
		const types = readTypes( file );
		expect( types.map( ( item ) => [ item.ifcClass, item.name, item.kind ] ) ).toEqual( [
			[ 'IfcBeamType', 'IPE300', 'profile' ],
			[ 'IfcColumnType', 'C300', 'profile' ],
			[ 'IfcDoorType', 'Door 900', 'opening' ],
			[ 'IfcSlabType', 'Slab 200', 'layers' ],
			[ 'IfcWallType', 'Cavity wall', 'layers' ],
			[ 'IfcWallType', 'Partition', 'layers' ],
			[ 'IfcWindowType', 'Window 1200', 'opening' ],
		] );
		const cavity = type( file, 'Cavity wall' );
		expect( cavity.layers ).toEqual( [
			{ name: 'Outer leaf', material: 'Brick', thickness: 0.1 },
			{ name: '', material: 'Insulation', thickness: 0.1 },
			{ name: '', material: 'Block', thickness: 0.1 },
		] );
		expect( cavity.thickness ).toBeCloseTo( 0.3 );
		expect( type( file, 'IPE300' ).profile ).toMatchObject( { ifcClass: 'IfcIShapeProfileDef', name: 'IPE300', material: 'Steel' } );
		expect( type( file, 'IPE300' ).profile!.params.OverallDepth ).toBeCloseTo( 0.3 );
		expect( type( file, 'Door 900' ).constituents.map( ( item ) => item.name ) ).toEqual( [ 'Lining', 'Panel' ] );
		expect( type( file, 'Window 1200' ).opening ).toEqual( { width: 1.2, height: 1.2, sill: 0.9, operation: 'DOUBLE_PANEL_VERTICAL' } );
		expect( readMaterials( file ).find( ( item ) => item.name === 'Brick' ) ).toEqual( { name: 'Brick', category: '', color: [ 0.7, 0.35, 0.25 ], uses: 1 } );

	} );

	it( 'edits the layers, the profile, the constituents and the opening of a type', async () => {

		const file = await library();
		const cavity = type( file, 'Cavity wall' ).guid;
		addLayer( file, cavity, { material: 'Plaster', thickness: 0.015 } );
		editLayer( file, cavity, 1, { thickness: 0.12, name: 'Insulation' } );
		moveLayer( file, cavity, 3, 2 );
		removeLayer( file, cavity, 0 );
		const beam = type( file, 'IPE300' ).guid;
		setProfile( file, beam, { name: 'IPE400', params: { OverallDepth: 0.4, OverallWidth: 0.18 } } );
		const column = type( file, 'C300' ).guid;
		setProfile( file, column, { ifcClass: 'IfcCircleProfileDef', name: 'D400', params: { Radius: 0.2 }, material: 'Concrete' } );
		const door = type( file, 'Door 900' ).guid;
		addConstituentOf( file, door, { name: 'Glazing', material: 'Glass', fraction: 0.1 } );
		editConstituentOf( file, door, 1, { material: 'Oak' } );
		removeConstituentOf( file, door, 0 );
		setOpening( file, door, { width: 1, operation: 'DOUBLE_SWING_LEFT' } );
		editType( file, door, { name: 'Door 1000' } );

		const read = await again( file );
		expect( type( read, 'Cavity wall' ).layers.map( ( item ) => [ item.material, item.thickness ] ) ).toEqual( [[ 'Insulation', 0.12 ], [ 'Plaster', 0.015 ], [ 'Block', 0.1 ]] );
		expect( type( read, 'IPE300' ).profile ).toMatchObject( { name: 'IPE400' } );
		expect( type( read, 'IPE300' ).profile!.params.OverallDepth ).toBeCloseTo( 0.4 );
		expect( type( read, 'C300' ).profile ).toMatchObject( { ifcClass: 'IfcCircleProfileDef', params: { Radius: 0.2 }, material: 'Concrete' } );
		expect( type( read, 'Door 1000' ).constituents ).toEqual( [ { name: 'Panel', material: 'Oak', fraction: null }, { name: 'Glazing', material: 'Glass', fraction: 0.1 } ] );
		expect( type( read, 'Door 1000' ).opening ).toMatchObject( { width: 1, operation: 'DOUBLE_SWING_LEFT' } );
		expect( () => removeLayer( file, type( file, 'Partition' ).guid, 0 ) ).toThrow( /one layer/ );

	} );

	it( 'duplicates and removes types, and edits and removes materials', async () => {

		const file = await library();
		const copy = duplicateType( file, type( file, 'Cavity wall' ).guid, 'Cavity wall 2' );
		editLayer( file, copy, 0, { thickness: 0.2 } );
		const doors = duplicateType( file, type( file, 'Door 900' ).guid );
		expect( type( file, 'Cavity wall' ).layers[ 0 ]!.thickness ).toBeCloseTo( 0.1 );
		expect( type( file, 'Cavity wall 2' ).layers[ 0 ]!.thickness ).toBeCloseTo( 0.2 );
		expect( type( file, 'Door 900 copy' ).constituents.map( ( item ) => item.name ) ).toEqual( [ 'Lining', 'Panel' ] );
		removeType( file, doors );
		editMaterial( file, 'Brick', { name: 'Facing brick', color: [ 0.6, 0.3, 0.2 ] } );
		addMaterial( file, { name: 'Unused' } );
		removeMaterial( file, 'Unused' );
		expect( () => removeMaterial( file, 'Facing brick' ) ).toThrow( /in use/ );
		expect( () => addMaterial( file, { name: 'Block' } ) ).toThrow( /there is a material/ );

		const read = await again( file );
		expect( readTypes( read ).map( ( item ) => item.name ) ).not.toContain( 'Door 900 copy' );
		expect( readMaterials( read ).find( ( item ) => item.name === 'Facing brick' )!.color ).toEqual( [ 0.6, 0.3, 0.2 ] );
		expect( readMaterials( read ).map( ( item ) => item.name ) ).not.toContain( 'Unused' );

	} );

} );

describe( 'elements', () => {

	it( 'draws walls, a slab, a column and a beam on a storey', async () => {

		const file = await library();
		const level = addStorey( file, { name: 'Level 1', elevation: 3 } );
		expect( readStoreys( file ).map( ( item ) => [ item.name, item.elevation ] ) ).toEqual( [[ 'Ground Floor', 0 ], [ 'Level 1', 3 ]] );
		const wall = addWall( file, { type: type( file, 'Cavity wall' ).guid, start: [ 0, 0 ], end: [ 5, 0 ], height: 2.8, storey: level } );
		expect( wall.changed ).toEqual( [ wall.guid ] );
		const slab = addSlab( file, { type: type( file, 'Slab 200' ).guid, outline: [[ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ]] } );
		const column = addColumn( file, { type: type( file, 'C300' ).guid, at: [ 5, 4 ], height: 3 } );
		const beam = addBeam( file, { type: type( file, 'IPE300' ).guid, start: [ 0, 4 ], end: [ 5, 4 ], height: 3 } );

		const read = await again( file );
		expect( readElement( read, wall.guid! ) ).toMatchObject( { ifcClass: 'IfcWall', name: 'Cavity wall', storey: level, start: [ 0, 0 ], end: [ 5, 0 ], height: 2.8 } );
		expect( readElement( read, slab.guid! ) ).toMatchObject( { ifcClass: 'IfcSlab', outline: [[ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ]] } );
		expect( readElement( read, column.guid! ) ).toMatchObject( { ifcClass: 'IfcColumn', at: [ 5, 4 ], height: 3 } );
		expect( readElement( read, beam.guid! ) ).toMatchObject( { ifcClass: 'IfcBeam', start: [ 0, 4 ], end: [ 5, 4 ], height: 3 } );
		expect( type( read, 'Cavity wall' ).count ).toBe( 1 );
		// the layers of a wall are on its axis, by a layer set usage
		const usage = read.byType( 'IfcMaterialLayerSetUsage' )[ 0 ]!;
		expect( [ usage.get( 'LayerSetDirection' ), usage.get( 'OffsetFromReferenceLine' ) ] ).toEqual( [ 'AXIS2', - 150 ] );

	} );

	it( 'puts doors and windows in walls, and they follow the wall', async () => {

		const file = await library();
		const wall = addWall( file, { type: type( file, 'Cavity wall' ).guid, start: [ 0, 0 ], end: [ 6, 0 ] } ).guid!;
		const door = addFilling( file, { type: type( file, 'Door 900' ).guid, wall, offset: 1 } );
		const window = addFilling( file, { type: type( file, 'Window 1200' ).guid, wall, offset: 3 } );
		expect( door.changed ).toEqual( [ wall, door.guid ] );
		moveFilling( file, window.guid!, 3.5 );
		editWall( file, wall, { start: [ 1, 1 ], end: [ 1, 7 ] } );
		setOpening( file, type( file, 'Window 1200' ).guid, { width: 1.5 } );

		const read = await again( file );
		expect( readElement( read, door.guid! ) ).toMatchObject( { ifcClass: 'IfcDoor', wall, offset: 1 } );
		expect( readElement( read, window.guid! ) ).toMatchObject( { ifcClass: 'IfcWindow', wall, offset: 3.5 } );
		expect( read.byGuid( window.guid! ).get( 'OverallWidth' ) ).toBe( 1500 );
		expect( read.byType( 'IfcOpeningElement' ) ).toHaveLength( 2 );

		const removed = removeElement( file, wall );
		expect( removed.removed.sort() ).toEqual( [ wall, door.guid!, window.guid! ].sort() );
		expect( file.byType( 'IfcOpeningElement' ) ).toHaveLength( 0 );

	} );

	it( 'joins walls in an L and a T', async () => {

		const file = await library();
		const cavity = type( file, 'Cavity wall' ).guid;
		const a = addWall( file, { type: cavity, start: [ 0, 0 ], end: [ 5, 0 ] } ).guid!;
		const b = addWall( file, { type: cavity, start: [ 5, 0 ], end: [ 5, 4 ] } ).guid!;
		const c = addWall( file, { type: type( file, 'Partition' ).guid, start: [ 2, 4 ], end: [ 2, 0.5 ] } ).guid!;
		joinWalls( file, a, b );
		joinWalls( file, a, c );
		// the axes go to the points where they cross, as in Bonsai
		expect( readElement( file, a ) ).toMatchObject( { start: [ 0, 0 ], end: [ 5, 0 ] } );
		expect( readElement( file, b ) ).toMatchObject( { start: [ 5, 0 ] } );
		expect( readElement( file, c ) ).toMatchObject( { start: [ 2, 4 ], end: [ 2, 0 ] } );
		// L: the bodies meet in a mitre; the outer face goes past the corner by half the other wall
		expect( Math.max( ...xs( outline( file, a ) ) ) ).toBe( 5.15 );
		expect( Math.min( ...xs( outline( file, b ) ) ) ).toBe( - 0.15 );
		// T: the body of the partition stops at the face of the cavity wall, 4 - 0.15 from its start
		expect( Math.max( ...xs( outline( file, c ) ) ) ).toBe( 3.85 );
		expect( file.byType( 'IfcRelConnectsPathElements' ).map( ( item ) => [ item.get( 'RelatingConnectionType' ), item.get( 'RelatedConnectionType' ) ] ) ).toEqual( [[ 'ATEND', 'ATSTART' ], [ 'ATEND', 'ATPATH' ]] );
		// a joined wall follows an edit of the other wall
		editLayer( file, type( file, 'Cavity wall' ).guid, 0, { thickness: 0.2 } );
		expect( Math.max( ...xs( outline( file, a ) ) ) ).toBe( 5.2 );
		expect( Math.max( ...xs( outline( file, c ) ) ) ).toBe( 3.8 );

	} );

	it( 'changes the type and the height of elements, and type edits change the elements', async () => {

		const file = await library();
		const wall = addWall( file, { type: type( file, 'Cavity wall' ).guid, start: [ 0, 0 ], end: [ 4, 0 ] } ).guid!;
		const beam = addBeam( file, { type: type( file, 'IPE300' ).guid, start: [ 0, 2 ], end: [ 4, 2 ], height: 3 } ).guid!;
		const changed = editLayer( file, type( file, 'Cavity wall' ).guid, 0, { thickness: 0.2 } ).changed;
		expect( changed ).toEqual( [ wall ] );
		expect( setProfile( file, type( file, 'IPE300' ).guid, { params: { OverallDepth: 0.5 } } ).changed ).toEqual( [ beam ] );
		setElementType( file, wall, type( file, 'Partition' ).guid );
		setHeight( file, wall, 2.5 );
		setHeight( file, beam, 2.8 );
		expect( () => setElementType( file, wall, type( file, 'Slab 200' ).guid ) ).toThrow( /IfcWallType/ );

		const read = await again( file );
		expect( readElement( read, wall ) ).toMatchObject( { name: 'Partition', type: type( read, 'Partition' ).guid, height: 2.5, end: [ 4, 0 ] } );
		expect( readElement( read, beam ) ).toMatchObject( { height: 2.8 } );
		expect( type( read, 'Cavity wall' ).count ).toBe( 0 );
		expect( read.byType( 'IfcMaterialLayerSetUsage' ) ).toHaveLength( 1 );
		expect( read.byType( 'IfcMaterialLayerSetUsage' )[ 0 ]!.get( 'OffsetFromReferenceLine' ) ).toBe( - 50 );

	} );

} );
