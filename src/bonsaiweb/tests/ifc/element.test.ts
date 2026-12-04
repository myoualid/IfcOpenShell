// This file was generated with the assistance of an AI coding tool.
//
// Reading an element of a real IFC4 file: its attributes, the safe read of
// one its class may not have, its description and its summary.

import * as ifcopenshell from 'ifcopenshell';
import { beforeAll, describe, expect, it } from 'vitest';
import { describeElement, editPset, psetValues, summarizeElement } from '../../src/ifc/layer.js';
import { attributeOf, hasAttribute, scalarsOf } from '../../src/ifc/values.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

function house() {

	const file = new ifcopenshell.File( 'IFC4' );
	file.create( 'IfcProject', { GlobalId: ifcopenshell.guid.new(), Name: 'House' } );
	const wall = file.create( 'IfcWall', { GlobalId: '0WALL00000000000000000', Name: 'W1', Tag: 'A' } );
	file.create( 'IfcWall', { GlobalId: ifcopenshell.guid.new(), Name: 'W2' } );
	editPset( file, wall, 'Pset_WallCommon', { IsExternal: true } );
	editPset( file, wall, 'Other', { FireRating: 'long value' } );
	return { file, wall };

}

describe( 'reading an attribute', () => {

	it( 'knows direct and inverse attributes, and gives undefined for one the class has not', () => {

		const { file, wall } = house();
		const profile = file.create( 'IfcRectangleProfileDef', { ProfileType: 'AREA', XDim: 2, YDim: 3 } );
		expect( () => wall.get( 'Depth' ) ).toThrow();
		expect( hasAttribute( wall, 'Name' ) ).toBe( true );
		expect( hasAttribute( wall, 'ContainedInStructure' ) ).toBe( true );
		expect( hasAttribute( wall, 'Depth' ) ).toBe( false );
		expect( attributeOf( wall, 'Tag' ) ).toBe( 'A' );
		expect( attributeOf( wall, 'Description' ) ).toBe( null );
		expect( [ ...attributeOf( wall, 'ContainedInStructure' ) as unknown[] ] ).toEqual( [] );
		expect( attributeOf( profile, 'XDim' ) ).toBe( 2 );
		expect( attributeOf( profile, 'Radius' ) ).toBeUndefined();

	} );

	it( 'gives the text, number and boolean attributes only', () => {

		const { file, wall } = house();
		const profile = file.create( 'IfcRectangleProfileDef', { ProfileType: 'AREA', XDim: 2, YDim: 3 } );
		expect( scalarsOf( wall ) ).toEqual( { GlobalId: '0WALL00000000000000000', Name: 'W1', Tag: 'A' } );
		expect( scalarsOf( profile ) ).toEqual( { ProfileType: 'AREA', XDim: 2, YDim: 3 } );

	} );

} );

describe( 'describeElement and summarizeElement', () => {

	it( 'describe the attributes and the property sets', () => {

		const { wall } = house();
		const description = describeElement( wall );
		expect( description.entity.entity_class ).toBe( 'IfcWall' );
		expect( description.attributes.find( ( row ) => row.key === 'Name' ) ).toEqual( { key: 'Name', value: 'W1' } );
		expect( description.property_sets.map( ( set ) => set.title ).sort() ).toEqual( [ 'Other', 'Pset_WallCommon' ] );
		expect( description.property_sets.find( ( set ) => set.title === 'Other' )!.rows ).toEqual( [ { key: 'FireRating', value: 'long value' } ] );

	} );

	it( 'summarize in names only, with no property value', () => {

		const { wall } = house();
		const summary = summarizeElement( wall );
		expect( summary.class ).toBe( 'IfcWall' );
		expect( summary.attrs ).toEqual( { Name: 'W1', Tag: 'A' } );
		expect( summary.psets.sort() ).toEqual( [ 'Other', 'Pset_WallCommon' ] );
		expect( JSON.stringify( summary ).includes( 'FireRating' ) ).toBe( false );

	} );

	it( 'edits a property, and removes it with null', () => {

		const { file, wall } = house();
		expect( psetValues( wall ).Pset_WallCommon ).toEqual( { IsExternal: true } );
		editPset( file, wall, 'Pset_WallCommon', { IsExternal: false, Reference: { value: 'W-01', type: 'IfcIdentifier' } } );
		expect( psetValues( wall ).Pset_WallCommon ).toEqual( { IsExternal: false, Reference: 'W-01' } );
		editPset( file, wall, 'Pset_WallCommon', { Reference: null } );
		expect( psetValues( wall ).Pset_WallCommon ).toEqual( { IsExternal: false } );

	} );

} );
