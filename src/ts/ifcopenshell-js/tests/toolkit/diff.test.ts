// This file was generated with the assistance of an AI coding tool.
//
// The difference between two files. The first part is src/ifcdiff/test.py. The
// expected values of the others are what IfcDiff gives, but where it fails.

import { type EntityInstance, File } from 'ifcopenshell';
import { assignObject } from 'ifcopenshell/api/aggregate';
import { addClassification, addReference } from 'ifcopenshell/api/classification';
import { addContext } from 'ifcopenshell/api/context';
import { addSlabRepresentation, assignRepresentation } from 'ifcopenshell/api/geometry';
import { addPset, editPset } from 'ifcopenshell/api/pset';
import { createEntity, removeProduct } from 'ifcopenshell/api/root';
import { assignContainer } from 'ifcopenshell/api/spatial';
import { assignType } from 'ifcopenshell/api/type';
import { addSiUnit, assignUnit } from 'ifcopenshell/api/unit';
import { getContext } from 'ifcopenshell/util/representation';
import { beforeAll, expect } from 'vitest';
import { diff } from 'ifcopenshell/toolkit/diff';
import { describe, it, loadPlugins, modelBytes, openIfc } from './_helper';

beforeAll( () => loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ], [ 'kernel', 'opencascade' ] ) );

function setupProject(): File {

	const file = new File( 'IFC4' );
	createEntity( file, { ifcClass: 'IfcProject' } );
	assignUnit( file, { units: [ addSiUnit( file, { unitType: 'LENGTHUNIT', prefix: 'MILLI' } ) ] } );
	const model = addContext( file, { contextType: 'Model' } );
	addContext( file, { contextType: 'Model', contextIdentifier: 'Body', targetView: 'MODEL_VIEW', parent: model } );
	return file;

}

const copyOf = ( file: File ): Promise<File> => openIfc( file.toString() );

/** A project with a wall, and its copy. */
async function wallPair( prepare: ( file: File, wall: EntityInstance ) => void = () => {} ) {

	const old = setupProject();
	const wall = createEntity( old, { ifcClass: 'IfcWall', name: 'Foo' } );
	prepare( old, wall );
	const now = await copyOf( old );
	return { old, now, wall, newWall: now.byId( wall.id() ), guid: wall.GlobalId as string };

}

function addBody( file: File, wall: EntityInstance ): void {

	const context = getContext( file, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } )!;
	assignRepresentation( file, wall, addSlabRepresentation( file, context, { depth: 0.2 } ) );

}

function addProperties( file: File, wall: EntityInstance, properties: EntityInstance[] ): void {

	const pset = addPset( file, wall, 'P' );
	pset.HasProperties = properties;

}

describe( 'src/ifcdiff/test.py', () => {

	it( 'test_add_element', async () => {

		const old = setupProject();
		const now = await copyOf( old );
		const wall = createEntity( now, { ifcClass: 'IfcWall' } );
		expect( diff( old, now ) ).toEqual( { added: [ wall.GlobalId ], deleted: [], changed: {} } );

	} );

	it( 'test_remove_element', async () => {

		const { old, now, newWall, guid } = await wallPair();
		removeProduct( now, newWall );
		expect( diff( old, now ) ).toEqual( { added: [], deleted: [ guid ], changed: {} } );

	} );

	it( 'test_changed_attribute', async () => {

		const { old, now, newWall, guid } = await wallPair();
		newWall.Name = 'Bar';
		expect( diff( old, now, { relationships: [ 'attributes' ] } ) ).toEqual( { added: [], deleted: [], changed: { [ guid ]: { attributes_changed: true } } } );

	} );

	it( 'test_changed_predefined_type_is_caught_by_default', async () => {

		const { old, now, newWall, guid } = await wallPair( ( _, wall ) => wall.PredefinedType = 'SOLIDWALL' );
		newWall.PredefinedType = 'NOTDEFINED';
		expect( diff( old, now ) ).toEqual( { added: [], deleted: [], changed: { [ guid ]: { attributes_changed: true } } } );

	} );

	it( 'test_property_diff_exports_to_json', async () => {

		const { old, now, newWall, guid } = await wallPair();
		editPset( now, addPset( now, newWall, 'Pset_WallCommon' ), { properties: { FireRating: '2HR' } } );
		const result = diff( old, now, { relationships: [ 'property' ] } );
		expect( result.changed ).toEqual( { [ guid ]: { properties_changed: { dictionary_item_added: [ 'root[\'Pset_WallCommon\']' ] } } } );
		expect( JSON.parse( JSON.stringify( result ) ) ).toEqual( result );

	} );

	it( 'test_changed_geometry', async () => {

		const { old, now, guid } = await wallPair( addBody );
		now.byType( 'IfcExtrudedAreaSolid' )[ 0 ]!.Depth = 500;
		expect( diff( old, now, { relationships: [ 'geometry' ] } ) ).toEqual( { added: [], deleted: [], changed: { [ guid ]: { geometry_changed: true } } } );

	} );

} );

describe( 'diff', () => {

	it( 'finds a new type, container, aggregate and classification, and only the first of them', async () => {

		const { old, now, newWall, guid } = await wallPair( ( file ) => createEntity( file, { ifcClass: 'IfcBuildingStorey', name: 'Ground' } ) );
		const all = [ 'type', 'container', 'aggregate', 'classification' ] as const;
		const changesBy = () => all.map( ( relationship ) => diff( old, now, { relationships: [ relationship ] } ).changed[ guid ] );
		expect( changesBy() ).toEqual( [ undefined, undefined, undefined, undefined ] );

		assignType( now, [ newWall ], createEntity( now, { ifcClass: 'IfcWallType' } ) );
		addReference( now, [ newWall ], { identification: '21', name: 'Walls', classification: addClassification( now, 'Uniclass' ) } );
		assignContainer( now, [ newWall ], now.byType( 'IfcBuildingStorey' )[ 0 ]! );
		expect( changesBy() ).toEqual( [ { type_changed: true }, { container_changed: true }, undefined, { classification_changed: true } ] );
		assignObject( now, [ newWall ], createEntity( now, { ifcClass: 'IfcElementAssembly' } ) );
		expect( changesBy()[ 2 ] ).toEqual( { aggregate_changed: true } );

		newWall.Name = 'Bar';
		const relationships = [ 'classification', 'type', 'attributes' ] as const;
		expect( diff( old, now, { relationships: [ ...relationships ] } ).changed[ guid ] ).toEqual( { attributes_changed: true } );
		expect( diff( old, now, { relationships: [ ...relationships ], isShallow: false } ).changed[ guid ] ).toEqual( { attributes_changed: true, classification_changed: true } );

	} );

	it( 'compares containers of two files by their values', async () => {

		const { old, now, guid } = await wallPair( ( file, wall ) => assignContainer( file, [ wall ], createEntity( file, { ifcClass: 'IfcBuildingStorey', name: 'Ground' } ) ) );
		const changes = () => diff( old, now, { relationships: [ 'container' ] } ).changed;
		expect( changes() ).toEqual( {} );
		now.byType( 'IfcBuildingStorey' )[ 0 ]!.Name = 'First';
		expect( changes()[ guid ] ).toEqual( { container_changed: true } );

	} );

	it( 'compares only the elements of a query', async () => {

		const old = setupProject();
		const now = await copyOf( old );
		const [ wall ] = [ 'IfcWall', 'IfcSlab' ].map( ( ifcClass ) => createEntity( now, { ifcClass } ) );
		expect( diff( old, now, { filterElements: 'IfcWall' } ).added ).toEqual( [ wall!.GlobalId ] );

	} );

	it( 'gives the lists of a property item by item, as DeepDiff', async () => {

		const label = ( file: File, values: string[] ) => values.map( ( value ) => file.create( 'IfcLabel', [ value ] ) );
		const { old, now, guid } = await wallPair( ( file, wall ) => addProperties( file, wall, [
			file.create( 'IfcPropertyListValue', { Name: 'L', ListValues: label( file, [ 'A', 'B', 'C', 'D' ] ) } ),
			file.create( 'IfcPropertySingleValue', { Name: 'S', NominalValue: file.create( 'IfcText', [ 'one\ntwo' ] ) } ),
		] ) );
		now.byType( 'IfcPropertyListValue' )[ 0 ]!.ListValues = label( now, [ 'B', 'C', 'D' ] );
		now.byType( 'IfcPropertySingleValue' )[ 0 ]!.NominalValue = now.create( 'IfcText', [ 'one\nthree' ] );
		expect( diff( old, now, { relationships: [ 'property' ] } ).changed[ guid ] ).toEqual( { properties_changed: {
			iterable_item_removed: { 'root[\'P\'][\'L\'][0]': 'A' },
			values_changed: { 'root[\'P\'][\'S\']': { new_value: 'one\nthree', old_value: 'one\ntwo', diff: '--- \n+++ \n@@ -1,2 +1,2 @@\n one\n-two\n+three' } },
		} } );

	} );

	it( 'gives true for a property that has entities, changed or not', async () => {

		const { old, now, guid } = await wallPair( ( file, wall ) => addProperties( file, wall, [ file.create( 'IfcPropertyBoundedValue', { Name: 'B', UpperBoundValue: file.create( 'IfcReal', [ 3 ] ) } ) ] ) );
		expect( diff( old, now, { relationships: [ 'property' ] } ).changed ).toEqual( { [ guid ]: { properties_changed: true } } );

	} );

	it( 'gives a result where Python fails: a value of another type, an entity, a file without shapes', async () => {

		const { old, now, newWall, guid } = await wallPair( ( file, wall ) => addProperties( file, wall, [ file.create( 'IfcPropertySingleValue', { Name: 'S' } ) ] ) );
		const property = now.byType( 'IfcPropertySingleValue' )[ 0 ]!;
		property.NominalValue = now.create( 'IfcLabel', [ 'x' ] );
		const changes = () => diff( old, now, { relationships: [ 'property' ] } ).changed[ guid ]!.properties_changed;
		expect( changes() ).toEqual( { type_changes: { 'root[\'P\'][\'S\']': { new_value: 'x', old_value: null } } } );

		// so many new sets that the change is all of them
		for ( const name of [ 'Q', 'R', 'T' ] ) addPset( now, newWall, name ).HasProperties = [ now.create( 'IfcPropertyBoundedValue', { Name: 'B', UpperBoundValue: now.create( 'IfcReal', [ 3 ] ) } ) ];

		expect( JSON.stringify( changes() ) ).toContain( '"UpperBoundValue":"IfcReal(3.)"' );

		addBody( now, newWall );
		expect( diff( old, now, { relationships: [ 'geometry' ] } ).changed ).toEqual( { [ guid ]: { geometry_changed: true } } );

	} );

	it( 'compares two versions of a real model', async () => {

		const [ old, now ] = [ await openIfc( modelBytes( 'window_wall.ifc' ) ), await openIfc( modelBytes( 'window_wall.ifc' ) ) ];
		const [ WALL, WINDOW, DOOR, OTHER_DOOR ] = [ '0zCJl$9z9FYg$_PGPY46bd', '2fZq_8wmz4rR$ThnMg8cXw', '2tnfy0EOT8cOrgNimcdLYt', '3PctiyvTf0chwfNlNv2FAg' ];
		expect( diff( old, now, { relationships: [ 'attributes', 'type', 'container', 'property', 'geometry' ] } ) ).toEqual( { added: [], deleted: [], changed: {} } );

		now.byGuid( WINDOW ).ObjectPlacement.RelativePlacement.Location.Coordinates = [ 500, 0, 0 ];
		now.byGuid( DOOR ).Name = 'Main door';
		now.byId( 1246 ).NominalValue = now.create( 'IfcLabel', [ 'Another' ] );
		removeProduct( now, now.byGuid( OTHER_DOOR ) );
		const added = createEntity( now, { ifcClass: 'IfcFurniture', name: 'Chair' } ).GlobalId;

		expect( diff( old, now ) ).toEqual( { added: [ added ], deleted: [ OTHER_DOOR ], changed: { [ DOOR ]: { attributes_changed: true }, [ WINDOW ]: { geometry_changed: true } } } );
		expect( diff( old, now, { relationships: [ 'attributes', 'type', 'container', 'aggregate', 'classification', 'property', 'geometry' ], isShallow: false } ) ).toEqual( {
			added: [ added ],
			deleted: [ OTHER_DOOR ],
			changed: {
				[ DOOR ]: { attributes_changed: true },
				[ WINDOW ]: { geometry_changed: true },
				[ WALL ]: { properties_changed: { values_changed: { 'root[\'EPset_Parametric\'][\'Engine\']': { new_value: 'Another', old_value: 'Bonsai.DumbLayer2' } } } },
			},
		} );

	} );

} );
