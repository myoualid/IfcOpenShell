// This file was generated with the assistance of an AI coding tool.
//
// Authoring on a blank file (millimetre units): types with their material
// sets, materials, storeys, and walls, slabs, columns, beams, doors and
// windows of those types. Each edit is read back after a new open of the
// file, so it is in the IFC and not only in memory.

import { expect } from 'vitest';
import { blankIfc, describe, it, openIfc } from './_helper';
import type { File } from 'ifcopenshell';
import { addBeam, addColumn, addFilling, addSlab, addType, addWall, duplicateType, editWall, getElement, getOpening, joinWalls, layersOf, listMaterials, listTypes, materialNamed, moveFilling, regenerateType, removeElement, removeType, setElementType, setHeight, setMaterialColor, setOf, setOpening, setProfile } from 'ifcopenshell/toolkit/model';
import { addStorey, listStoreys } from 'ifcopenshell/toolkit/placement';
import * as attributeApi from 'ifcopenshell/api/attribute';
import * as materialApi from 'ifcopenshell/api/material';

const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ) );
const type = ( file: File, name: string ) => ( { ...listTypes( file ).find( ( item ) => item.name === name )!, opening: getOpening( file, [ 'IfcTypeProduct' ].flatMap( ( c ) => file.byType( c ) ).find( ( item ) => item.get( 'Name' ) === name )! ) } );
// the entity of a type, by its name
const typeNamed = ( file: File, name: string ) => file.byGuid( type( file, name ).guid );
// the file is in millimetres
const thicken = ( file: File, name: string, index: number, metres: number ) => {

	const entity = typeNamed( file, name );
	materialApi.editLayer( file, layersOf( setOf( entity ) )[ index ]!, { attributes: { LayerThickness: metres * 1000 } } );
	regenerateType( file, entity );

};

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
	setMaterialColor( file, materialApi.addMaterial( file, { name: 'Brick' } ), [ 0.7, 0.35, 0.25 ] );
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
		const types = listTypes( file );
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
		expect( type( file, 'Window 1200' ).opening ).toMatchObject( { width: 1.2, height: 1.2, operation: 'DOUBLE_PANEL_VERTICAL', lining: { first_mullion_offset: 0.6 } } );
		expect( listMaterials( file ).find( ( item ) => item.name === 'Brick' ) ).toMatchObject( { name: 'Brick', category: '', color: [ 0.7, 0.35, 0.25 ], uses: 1 } );

	} );

	it( 'edits the layers, the profile, the constituents and the opening of a type', async () => {

		const file = await library();
		// layers and constituents: ifcopenshell.api.material, then the elements of the type change
		const cavity = typeNamed( file, 'Cavity wall' );
		const layers = setOf( cavity )!;
		materialApi.editLayer( file, materialApi.addLayer( file, layers, materialNamed( file, 'Plaster' ) ), { attributes: { LayerThickness: 15 } } );
		materialApi.editLayer( file, layersOf( layers )[ 1 ]!, { attributes: { LayerThickness: 120, Name: 'Insulation' } } );
		materialApi.reorderSetItem( file, layers, { oldIndex: 3, newIndex: 2 } );
		materialApi.removeLayer( file, layersOf( layers )[ 0 ]! );
		regenerateType( file, cavity );
		setProfile( file, typeNamed( file, 'IPE300' ), { name: 'IPE400', params: { OverallDepth: 0.4, OverallWidth: 0.18 } } );
		setProfile( file, typeNamed( file, 'C300' ), { ifcClass: 'IfcCircleProfileDef', name: 'D400', params: { Radius: 0.2 }, material: 'Concrete' } );
		const door = typeNamed( file, 'Door 900' );
		const constituents = setOf( door )!;
		materialApi.editConstituent( file, materialApi.addConstituent( file, constituents, materialNamed( file, 'Glass' ) ), { attributes: { Name: 'Glazing', Fraction: 0.1 }, material: materialNamed( file, 'Glass' ) } );
		const panel = ( constituents.get( 'MaterialConstituents' ) as ReturnType<File[ 'byGuid' ]>[] )[ 1 ]!;
		materialApi.editConstituent( file, panel, { material: materialNamed( file, 'Oak' ) } );
		materialApi.removeConstituent( file, ( constituents.get( 'MaterialConstituents' ) as ReturnType<File[ 'byGuid' ]>[] )[ 0 ]! );
		setOpening( file, door, { width: 1, operation: 'DOUBLE_SWING_LEFT' } );
		attributeApi.editAttributes( file, door, { Name: 'Door 1000' } );

		const read = await again( file );
		expect( type( read, 'Cavity wall' ).layers.map( ( item ) => [ item.material, item.thickness ] ) ).toEqual( [[ 'Insulation', 0.12 ], [ 'Plaster', 0.015 ], [ 'Block', 0.1 ]] );
		expect( type( read, 'IPE300' ).profile ).toMatchObject( { name: 'IPE400' } );
		expect( type( read, 'IPE300' ).profile!.params.OverallDepth ).toBeCloseTo( 0.4 );
		expect( type( read, 'C300' ).profile ).toMatchObject( { ifcClass: 'IfcCircleProfileDef', params: { Radius: 0.2 }, material: 'Concrete' } );
		expect( type( read, 'Door 1000' ).constituents ).toEqual( [ { name: 'Panel', material: 'Oak', fraction: null }, { name: 'Glazing', material: 'Glass', fraction: 0.1 } ] );
		expect( type( read, 'Door 1000' ).opening ).toMatchObject( { width: 1, operation: 'DOUBLE_SWING_LEFT' } );

	} );

	it( 'duplicates and removes types, and edits and removes materials', async () => {

		const file = await library();
		const copy = duplicateType( file, typeNamed( file, 'Cavity wall' ), 'Cavity wall 2' );
		materialApi.editLayer( file, layersOf( setOf( copy ) )[ 0 ]!, { attributes: { LayerThickness: 200 } } );
		const beams = duplicateType( file, typeNamed( file, 'IPE300' ) );
		setProfile( file, beams, { params: { OverallDepth: 0.5 } } );
		const doors = duplicateType( file, typeNamed( file, 'Door 900' ) );
		expect( type( file, 'Cavity wall' ).layers[ 0 ]!.thickness ).toBeCloseTo( 0.1 );
		expect( type( file, 'Cavity wall 2' ).layers[ 0 ]!.thickness ).toBeCloseTo( 0.2 );
		expect( type( file, 'IPE300' ).profile!.params.OverallDepth ).toBeCloseTo( 0.3 );
		expect( type( file, 'Door 900 copy' ).constituents.map( ( item ) => item.name ) ).toEqual( [ 'Lining', 'Panel' ] );
		expect( type( file, 'Door 900 copy' ).opening ).toEqual( type( file, 'Door 900' ).opening );
		removeType( file, doors );
		const brick = materialNamed( file, 'Brick' );
		materialApi.editMaterial( file, brick, { Name: 'Facing brick' } );
		setMaterialColor( file, brick, [ 0.6, 0.3, 0.2 ] );
		materialApi.removeMaterial( file, materialApi.addMaterial( file, { name: 'Unused' } ) );

		const read = await again( file );
		expect( listTypes( read ).map( ( item ) => item.name ) ).not.toContain( 'Door 900 copy' );
		expect( listMaterials( read ).find( ( item ) => item.name === 'Facing brick' )!.color ).toEqual( [ 0.6, 0.3, 0.2 ] );
		expect( listMaterials( read ).map( ( item ) => item.name ) ).not.toContain( 'Unused' );

	} );

} );

describe( 'elements', () => {

	it( 'draws walls, a slab, a column and a beam on a storey', async () => {

		const file = await library();
		const level = addStorey( file, { name: 'Level 1', elevation: 3 } );
		expect( listStoreys( file ).map( ( item ) => [ item.name, item.elevation ] ) ).toEqual( [[ 'Ground Floor', 0 ], [ 'Level 1', 3 ]] );
		const wall = addWall( file, { type: typeNamed( file, 'Cavity wall' ), start: [ 0, 0 ], end: [ 5, 0 ], height: 2.8, storey: level } );
		const slab = addSlab( file, { type: typeNamed( file, 'Slab 200' ), outline: [[ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ]] } );
		const column = addColumn( file, { type: typeNamed( file, 'C300' ), at: [ 5, 4 ], height: 3 } );
		const beam = addBeam( file, { type: typeNamed( file, 'IPE300' ), start: [ 0, 4 ], end: [ 5, 4 ], height: 3 } );

		const read = await again( file );
		expect( getElement( read, read.byGuid( wall.GlobalId as string ) ) ).toMatchObject( { ifcClass: 'IfcWall', name: 'Cavity wall', storey: level.GlobalId, start: [ 0, 0 ], end: [ 5, 0 ], height: 2.8 } );
		expect( getElement( read, read.byGuid( slab.GlobalId as string ) ) ).toMatchObject( { ifcClass: 'IfcSlab', outline: [[ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ]] } );
		expect( getElement( read, read.byGuid( column.GlobalId as string ) ) ).toMatchObject( { ifcClass: 'IfcColumn', at: [ 5, 4 ], height: 3 } );
		expect( getElement( read, read.byGuid( beam.GlobalId as string ) ) ).toMatchObject( { ifcClass: 'IfcBeam', start: [ 0, 4 ], end: [ 5, 4 ], height: 3 } );
		expect( type( read, 'Cavity wall' ).count ).toBe( 1 );
		// the layers of a wall are on its axis, by a layer set usage
		const usage = read.byType( 'IfcMaterialLayerSetUsage' )[ 0 ]!;
		expect( [ usage.get( 'LayerSetDirection' ), usage.get( 'OffsetFromReferenceLine' ) ] ).toEqual( [ 'AXIS2', - 150 ] );

	} );

	it( 'puts doors and windows in walls, and they follow the wall', async () => {

		const file = await library();
		const wall = addWall( file, { type: typeNamed( file, 'Cavity wall' ), start: [ 0, 0 ], end: [ 6, 0 ] } ).GlobalId as string;
		const door = addFilling( file, { type: typeNamed( file, 'Door 900' ), wall: file.byGuid( wall ), offset: 1 } );
		const window = addFilling( file, { type: typeNamed( file, 'Window 1200' ), wall: file.byGuid( wall ), offset: 3 } );
		moveFilling( file, file.byGuid( window.GlobalId as string ), 3.5 );
		editWall( file, file.byGuid( wall ), { start: [ 1, 1 ], end: [ 1, 7 ] } );
		setOpening( file, typeNamed( file, 'Window 1200' ), { width: 1.5 } );

		const read = await again( file );
		expect( getElement( read, read.byGuid( door.GlobalId as string ) ) ).toMatchObject( { ifcClass: 'IfcDoor', wall, offset: 1 } );
		expect( getElement( read, read.byGuid( window.GlobalId as string ) ) ).toMatchObject( { ifcClass: 'IfcWindow', wall, offset: 3.5 } );
		expect( read.byGuid( window.GlobalId as string ).get( 'OverallWidth' ) ).toBe( 1500 );
		expect( read.byType( 'IfcOpeningElement' ) ).toHaveLength( 2 );

		removeElement( file, file.byGuid( wall ) );
		expect( [ 'IfcWall', 'IfcDoor', 'IfcWindow' ].flatMap( ( name ) => file.byType( name ) ) ).toHaveLength( 0 );
		expect( file.byType( 'IfcOpeningElement' ) ).toHaveLength( 0 );

	} );

	it( 'joins walls in an L and a T', async () => {

		const file = await library();
		const cavity = typeNamed( file, 'Cavity wall' );
		const a = addWall( file, { type: cavity, start: [ 0, 0 ], end: [ 5, 0 ] } ).GlobalId as string;
		const b = addWall( file, { type: cavity, start: [ 5, 0 ], end: [ 5, 4 ] } ).GlobalId as string;
		const c = addWall( file, { type: typeNamed( file, 'Partition' ), start: [ 2, 4 ], end: [ 2, 0.5 ] } ).GlobalId as string;
		joinWalls( file, file.byGuid( a ), file.byGuid( b ) );
		joinWalls( file, file.byGuid( a ), file.byGuid( c ) );
		// the axes go to the points where they cross, as in Bonsai
		expect( getElement( file, file.byGuid( a ) ) ).toMatchObject( { start: [ 0, 0 ], end: [ 5, 0 ] } );
		expect( getElement( file, file.byGuid( b ) ) ).toMatchObject( { start: [ 5, 0 ] } );
		expect( getElement( file, file.byGuid( c ) ) ).toMatchObject( { start: [ 2, 4 ], end: [ 2, 0 ] } );
		// L: the bodies meet in a mitre; the outer face goes past the corner by half the other wall
		expect( Math.max( ...xs( outline( file, a ) ) ) ).toBe( 5.15 );
		expect( Math.min( ...xs( outline( file, b ) ) ) ).toBe( - 0.15 );
		// T: the body of the partition stops at the face of the cavity wall, 4 - 0.15 from its start
		expect( Math.max( ...xs( outline( file, c ) ) ) ).toBe( 3.85 );
		expect( file.byType( 'IfcRelConnectsPathElements' ).map( ( item ) => [ item.get( 'RelatingConnectionType' ), item.get( 'RelatedConnectionType' ) ] ) ).toEqual( [[ 'ATEND', 'ATSTART' ], [ 'ATEND', 'ATPATH' ]] );
		// a joined wall follows an edit of the other wall
		thicken( file, 'Cavity wall', 0, 0.2 );
		expect( Math.max( ...xs( outline( file, a ) ) ) ).toBe( 5.2 );
		expect( Math.max( ...xs( outline( file, c ) ) ) ).toBe( 3.8 );

	} );

	it( 'changes the type and the height of elements, and type edits change the elements', async () => {

		const file = await library();
		const wall = addWall( file, { type: typeNamed( file, 'Cavity wall' ), start: [ 0, 0 ], end: [ 4, 0 ] } ).GlobalId as string;
		const beam = addBeam( file, { type: typeNamed( file, 'IPE300' ), start: [ 0, 2 ], end: [ 4, 2 ], height: 3 } ).GlobalId as string;
		thicken( file, 'Cavity wall', 0, 0.2 );
		setProfile( file, typeNamed( file, 'IPE300' ), { params: { OverallDepth: 0.5 } } );
		setElementType( file, file.byGuid( wall ), typeNamed( file, 'Partition' ) );
		setHeight( file, file.byGuid( wall ), 2.5 );
		setHeight( file, file.byGuid( beam ), 2.8 );
		expect( () => setElementType( file, file.byGuid( wall ), typeNamed( file, 'Slab 200' ) ) ).toThrow( /IfcWallType/ );

		const read = await again( file );
		expect( getElement( read, read.byGuid( wall ) ) ).toMatchObject( { name: 'Partition', type: type( read, 'Partition' ).guid, height: 2.5, end: [ 4, 0 ] } );
		expect( getElement( read, read.byGuid( beam ) ) ).toMatchObject( { height: 2.8 } );
		expect( type( read, 'Cavity wall' ).count ).toBe( 0 );
		expect( read.byType( 'IfcMaterialLayerSetUsage' ) ).toHaveLength( 1 );
		expect( read.byType( 'IfcMaterialLayerSetUsage' )[ 0 ]!.get( 'OffsetFromReferenceLine' ) ).toBe( - 50 );

	} );

} );
