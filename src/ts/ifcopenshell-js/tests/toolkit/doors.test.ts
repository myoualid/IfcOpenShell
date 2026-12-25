// This file was generated with the assistance of an AI coding tool.
//
// Doors and windows keep their values where Bonsai for Blender reads them:
// BBIM_Door and BBIM_Window of the type, in the units of the file.

import { expect } from 'vitest';
import * as pset from 'ifcopenshell/api/pset';
import { addFilling, addType, editWall, getOpening, moveFilling, setOpening } from 'ifcopenshell/toolkit/model';
import { getPset, getType } from 'ifcopenshell/util/element';
import { getPlacement } from 'ifcopenshell/util/placement';
import { blankIfc, drawWall, it, putDoor } from './_helper';

const dataOf = ( element: any, name: string ) => JSON.parse( getPset( element, name, { prop: 'Data' } ) );
const heightOf = ( element: any ) => Math.round( getPlacement( { placement: element.ObjectPlacement } )[ 2 ][ 3 ] );

it( 'a door type keeps its values where Bonsai looks for them, in the units of the file', async () => {

	const file = await blankIfc();
	const door = putDoor( file, drawWall( file, [ 0, 0 ], [ 5, 0 ] ) );
	const data = dataOf( door, 'BBIM_Door' );
	expect( data ).toMatchObject( { door_type: 'SINGLE_SWING_LEFT', overall_width: 900, overall_height: 2100 } );
	expect( data.lining_properties ).toMatchObject( { lining_depth: 50, lining_offset: 0, transom_thickness: 0, threshold_thickness: 25 } );
	expect( data.panel_properties.panel_width_ratio ).toBe( 1 ); // a ratio has no unit
	expect( file.byType( 'IfcPropertySet' ).map( ( { Name } ) => Name ) ).toEqual( [ 'BBIM_Door' ] );

} );
it( 'a window type too, with panes of the same width that stay so', async () => {

	const file = await blankIfc();
	const type = addType( file, { ifcClass: 'IfcWindowType', name: 'W', opening: { width: 1.2, operation: 'DOUBLE_PANEL_VERTICAL' } } );
	expect( dataOf( type, 'BBIM_Window' ) ).toMatchObject( { window_type: 'DOUBLE_PANEL_VERTICAL', overall_width: 1200, lining_properties: { first_mullion_offset: 600 }, panel_properties: { frame_depth: [ 35, 35, 35 ] } } );
	setOpening( file, type, { width: 1.8 } );
	expect( dataOf( type, 'BBIM_Window' ).lining_properties.first_mullion_offset ).toBeCloseTo( 900 );
	setOpening( file, type, { operation: 'TRIPLE_PANEL_VERTICAL' } );
	expect( dataOf( type, 'BBIM_Window' ).lining_properties.second_mullion_offset ).toBeCloseTo( 1200 );

} );
it( 'a change keeps the values that Bonsai set', async () => {

	const file = await blankIfc();
	const type = getType( putDoor( file, drawWall( file, [ 0, 0 ], [ 5, 0 ] ) ) );
	const data = dataOf( type, 'BBIM_Door' );
	const [ property ] = type.HasPropertySets[ 0 ].HasProperties;
	property.NominalValue = file.create( 'IfcText', { wrappedValue: JSON.stringify( { ...data, lining_properties: { ...data.lining_properties, lining_depth: 120 } } ) } );
	expect( getOpening( file, type )!.lining.lining_depth ).toBeCloseTo( 0.12 );
	setOpening( file, type, { width: 1 } );
	expect( dataOf( type, 'BBIM_Door' ) ).toMatchObject( { overall_width: 1000, lining_properties: { lining_depth: 120 } } );
	expect( type.HasPropertySets ).toHaveLength( 1 );

} );
it( 'the doors of a type share its shape, and a change leaves nothing behind', async () => {

	const file = await blankIfc();
	const wall = drawWall( file, [ 0, 0 ], [ 9, 0 ] );
	const doors = [ putDoor( file, wall, 1 ), putDoor( file, wall, 4 ) ];
	const type = getType( doors[ 0 ] );
	const shapes = doors.map( ( door ) => door.Representation.Representations[ 0 ].Items[ 0 ].MappingSource.id() );
	expect( shapes ).toEqual( [ type.RepresentationMaps[ 0 ].id(), type.RepresentationMaps[ 0 ].id() ] );
	const count = () => [ 'IfcShapeAspect', 'IfcShapeRepresentation', 'IfcExtrudedAreaSolid', 'IfcMappedItem', 'IfcPropertySingleValue' ].map( ( name ) => file.byType( name ).length );
	const before = count();
	setOpening( file, type, { width: 1.1 } );
	expect( count() ).toEqual( before );
	expect( doors.map( ( door ) => door.OverallWidth ) ).toEqual( [ 1100, 1100 ] );

} );
it( 'the sill is the place of each window, not a value of its type', async () => {

	const file = await blankIfc();
	const wall = drawWall( file, [ 0, 0 ], [ 9, 0 ] );
	const type = addType( file, { ifcClass: 'IfcWindowType', name: 'W' } );
	const [ low, usual ] = [ addFilling( file, { type, wall, offset: 1, sill: 0.3 } ), addFilling( file, { type, wall, offset: 4 } ) ];
	moveFilling( file, low, 2 );
	editWall( file, wall, { end: [ 12, 0 ] } );
	setOpening( file, type, { height: 1 } );
	expect( [ heightOf( low ), heightOf( usual ) ] ).toEqual( [ 300, 900 ] );

} );
it( 'a door with no such values keeps its own shape', async () => {

	const file = await blankIfc();
	const wall = drawWall( file, [ 0, 0 ], [ 5, 0 ] );
	const door = putDoor( file, wall );
	pset.removePset( file, getType( door ), getType( door ).HasPropertySets[ 0 ] );
	const shape = door.Representation.id();
	expect( getOpening( file, door ) ).toBeNull();
	editWall( file, wall, { end: [ 8, 0 ] } );
	expect( door.Representation.id() ).toBe( shape );

} );
