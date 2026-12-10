// This file was generated with the assistance of an AI coding tool.
//
// A whole IFC file: its assemblies, its spatial tree, its summary, and a
// blank one.

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import { beforeAll, describe, expect, it } from 'vitest';
import { assemblyTree, blankIfc, className, spatialElements, spatialTree, summarizeFile } from '../../src/ifc/layer.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

function model() {

	const file = new ifcopenshell.File( 'IFC4' );
	const make = ( ifcClass: string, guid: string, name = '' ) => file.create( ifcClass, { GlobalId: guid, ...( name ? { Name: name } : {} ) } );
	const relate = ( ifcClass: string, whole: ifcopenshell.EntityInstance, parts: ifcopenshell.EntityInstance[] ) => file.create( ifcClass, { GlobalId: ifcopenshell.guid.new(), RelatingObject: whole, RelatedObjects: parts } );
	return { file, make, relate };

}

describe( 'assemblyTree', () => {

	it( 'makes a crane with a nested slewing unit a tree of two levels, without the storey', () => {

		const { file, make, relate } = model();
		const crane = make( 'IfcElementAssembly', '0crane0000000000000000' );
		const mast = make( 'IfcBuildingElementProxy', '0mast00000000000000000' );
		const slew = make( 'IfcElementAssembly', '0slew00000000000000000' );
		const jib = make( 'IfcBuildingElementProxy', '0jib000000000000000000' );
		const storey = make( 'IfcBuildingStorey', '0storey000000000000000' );
		relate( 'IfcRelAggregates', crane, [ mast, slew ] );
		relate( 'IfcRelNests', slew, [ jib ] );
		relate( 'IfcRelAggregates', storey, [ crane ] );
		expect( assemblyTree( file ) ).toEqual( [
			{ objects: [ '0crane0000000000000000', '0mast00000000000000000' ], children: [ { objects: [ '0slew00000000000000000', '0jib000000000000000000' ], children: [] } ] },
		] );
		expect( assemblyTree( model().file ) ).toEqual( [] );

	} );

} );

describe( 'a blank file', () => {

	it( 'holds a project, a site, a building and a storey, and its spatial tree shows them', async () => {

		const file = await blankIfc( 'House' );
		expect( summarizeFile( file ) ).toEqual( { schema: 'IFC4', project: 'House', products: 3, types: { IfcBuilding: 1, IfcBuildingStorey: 1, IfcSite: 1 } } );
		const [ project ] = spatialTree( file );
		expect( project ).toMatchObject( { type: 'IfcProject', name: 'House', isContainer: true } );
		const storey = project!.children[ 0 ]!.children[ 0 ]!.children[ 0 ]!;
		expect( storey ).toMatchObject( { type: 'IfcBuildingStorey', name: 'Ground Floor', children: [] } );
		const wall = file.create( 'IfcWall', { GlobalId: ifcopenshell.guid.new(), Name: 'W1' } );
		file.create( 'IfcRelContainedInSpatialStructure', { GlobalId: ifcopenshell.guid.new(), RelatingStructure: file.byId( storey.id ), RelatedElements: [ wall ] } );
		expect( spatialElements( file, storey.id ).map( ( node ) => node.name ) ).toEqual( [ 'W1' ] );

	} );

	it( 'names a class from a short name', () => {

		expect( className( 'window' ) ).toBe( 'IfcWindow' );
		expect( className( 'IfcDoor' ) ).toBe( 'IfcDoor' );
		expect( className( '  ' ) ).toBe( '' );

	} );

} );
