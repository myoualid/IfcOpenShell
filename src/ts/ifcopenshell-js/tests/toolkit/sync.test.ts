// This file was generated with the assistance of an AI coding tool.
//
// A file of costs, one of tasks and one of structural members, which follow
// the model of the architect. Each result is read back from a written file.

import type { EntityInstance, File } from 'ifcopenshell';
import { addCostItem, addCostItemQuantity, addCostSchedule, addCostValue, assignCostItemQuantity, editCostItem, editCostItemQuantity, editCostValue } from 'ifcopenshell/api/cost';
import { assignMaterial, addMaterial } from 'ifcopenshell/api/material';
import { editObjectPlacement } from 'ifcopenshell/api/geometry';
import { addApplication, addOrganisation, addPerson, addPersonAndOrganisation } from 'ifcopenshell/api/owner';
import { addPset, addQto, editPset, editQto } from 'ifcopenshell/api/pset';
import { createEntity, removeProduct } from 'ifcopenshell/api/root';
import { addTask, addWorkSchedule, assignProduct } from 'ifcopenshell/api/sequence';
import { assignType } from 'ifcopenshell/api/type';
import { listCostItems, scheduleTotal } from 'ifcopenshell/toolkit/cost';
import { compareLinks, LINK_RULE, linkElements, listLinks, syncLinks } from 'ifcopenshell/toolkit/sync';
import { getPset, getType } from 'ifcopenshell/util/element';
import { getPlacement } from 'ifcopenshell/util/placement';
import { beforeAll, expect } from 'vitest';
import { blankIfc, describe, drawWall, it, loadPlugins, openIfc } from './_helper';

beforeAll( () => loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ], [ 'kernel', 'manifold' ] ) );

const LINK = { id: 'arch', name: 'Architecture', path: 'architecture.ifc' };
const move = ( file: File, element: EntityInstance, x: number ) => editObjectPlacement( file, element, { matrix: [ [ 1, 0, 0, x ], [ 0, 1, 0, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ] ], isSi: true } );
const setVolume = ( file: File, element: EntityInstance, NetVolume: number ) => editQto( file, getPset( element, 'Qto_WallBaseQuantities' ) ? file.byId( getPset( element, 'Qto_WallBaseQuantities' ).id ) : addQto( file, element, 'Qto_WallBaseQuantities' ), { properties: { NetVolume } } );
const addRule = ( file: File, holder: EntityInstance, rule: Record<string, string> ) => editPset( file, addPset( file, holder, LINK_RULE ), { properties: rule } );
const near = ( ...values: number[] ) => values.map( ( value ) => expect.closeTo( value ) );
const again = ( file: File ) => openIfc( file.toString() );

/** An architect's model with volumes in litres, and a wall for each volume. */
async function architecture( ...volumes: number[] ) {

	const file = await blankIfc();
	file.byType( 'IfcSIUnit' ).find( ( { UnitType } ) => UnitType === 'VOLUMEUNIT' )!.Prefix = 'DECI';
	const add = ( litres: number, name = `Wall ${ file.byType( 'IfcWall' ).length + 1 }` ) => {

		const wall = createEntity( file, { ifcClass: 'IfcWall', name } );
		setVolume( file, wall, litres );
		move( file, wall, 0 );
		return wall;

	};
	return { file, add, walls: volumes.map( ( volume ) => add( volume ) ) };

}

async function budget() {

	const file = await blankIfc();
	const schedule = addCostSchedule( file, { name: 'Budget' } );
	const item = ( name: string, rate: number ) => {

		const made = addCostItem( file, { costSchedule: schedule } );
		editCostItem( file, made, { Name: name } );
		editCostValue( file, addCostValue( file, made ), { AppliedValue: rate } );
		return made;

	};
	return { file, item, row: async ( name: string ) => listCostItems( ( await again( file ) ).byType( 'IfcCostSchedule' )[ 0 ]! ).find( ( known ) => known.name === name )!, total: async () => scheduleTotal( ( await again( file ) ).byType( 'IfcCostSchedule' )[ 0 ]! ) };

}

describe( 'stand-ins for the elements of another model', () => {

	it( 'have the id, the name, the quantities and the place of the element, and no shape', async () => {

		const arch = await blankIfc();
		const wall = drawWall( arch, [ 1, 2 ], [ 6, 2 ] );
		setVolume( arch, wall, 3 );
		const { file } = await budget();
		linkElements( file, LINK, [ wall ] );
		linkElements( file, LINK, [ wall ] ); // a second time changes nothing
		const read = await again( file );
		const [ standIn, ...more ] = read.byType( 'IfcWall' );
		expect( [ more.length, standIn!.GlobalId, standIn!.ObjectType, standIn!.Representation, getPset( standIn!, 'Qto_WallBaseQuantities', { prop: 'NetVolume' } ) ] ).toEqual( [ 0, wall.GlobalId, getType( wall )!.Name, null, 3 ] );
		expect( getPlacement( { placement: standIn!.ObjectPlacement, shouldReturnSi: true } ) ).toEqual( getPlacement( { placement: wall.ObjectPlacement, shouldReturnSi: true } ) );
		expect( listLinks( read ) ).toEqual( [ { ...LINK, elements: [ wall.GlobalId ] } ] );
		// what Bonsai looks for: get_linked_models_documents() and load_linked_models_from_ifc()
		const [ document ] = read.byType( 'IfcDocumentInformation' );
		const [ reference ] = document!.HasDocumentReferences;
		expect( [ document!.Scope, reference.Location, reference.Identification.split( ',' ).map( Number ) ] ).toEqual( [ 'LINKED_MODEL', 'architecture.ifc', [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] ] );
		expect( compareLinks( read, LINK, arch ) ).toEqual( { changes: [], unlinked: [] } );

	} );
	it( 'work in IFC2X3, and between two schemas', async () => {

		await loadPlugins( [ 'schema', 'ifc2x3' ], [ 'mapping', 'ifc2x3' ], [ 'schema', 'ifc4x3_add2' ], [ 'mapping', 'ifc4x3_add2' ] );
		const road = await blankIfc( 'IFC4X3_ADD2' );
		const fill = createEntity( road, { ifcClass: 'IfcEarthworksFill', name: 'Bank' } );
		const old = await blankIfc( 'IFC2X3' );
		const person = addPersonAndOrganisation( old, addPerson( old ), addOrganisation( old ) ); // IFC2X3 always wants an owner
		addApplication( old, { applicationDeveloper: person.TheOrganization } );
		linkElements( old, LINK, [ fill ] );
		const read = await again( old );
		expect( read.byGuid( fill.GlobalId ).isA() ).toBe( 'IfcBuildingElementProxy' );
		expect( listLinks( read ) ).toEqual( [ { ...LINK, elements: [ fill.GlobalId ] } ] );
		fill.Name = 'Dam';
		expect( compareLinks( read, LINK, road ).changes ).toMatchObject( [ { guid: fill.GlobalId, change: 'changed', attributes: { Name: [ 'Bank', 'Dam' ] } } ] );
		syncLinks( read, LINK, road );
		expect( read.byGuid( fill.GlobalId ).Name ).toBe( 'Dam' );

	} );

} );

describe( 'following a model', () => {

	it( 'updates the costs of what changed and what is gone', async () => {

		const { file: arch, walls: [ first, second, third ] } = await architecture( 2000, 3000, 4000 );
		const { file, item, row, total } = await budget();
		const [ concrete, anchors, paint, fees ] = [ item( 'Concrete', 100 ), item( 'Anchors', 7 ), item( 'Paint', 10 ), item( 'Fees', 50 ) ];
		const standIns = linkElements( file, LINK, [ first!, second!, third! ] );
		assignCostItemQuantity( file, concrete, standIns, { propName: 'NetVolume' } );
		assignCostItemQuantity( file, anchors, standIns );
		assignCostItemQuantity( file, paint, standIns, { formula: 'NetVolume * 2', ifcClass: 'IfcQuantityArea' } );
		editCostItemQuantity( file, addCostItemQuantity( file, fees, { ifcClass: 'IfcQuantityCount' } ), { CountValue: 2 } );
		expect( [ ( await row( 'Concrete' ) ).quantity!.value, ( await row( 'Anchors' ) ).quantity!.value, ( await row( 'Paint' ) ).quantity!.value, await total() ] ).toEqual( near( 9, 3, 18, 900 + 21 + 180 + 100 ) );

		setVolume( arch, first!, 2500 );
		first!.Name = 'North';
		move( arch, first!, 1.5 );
		const gone = second!.GlobalId as string;
		removeProduct( arch, second! );
		const { changes } = compareLinks( file, LINK, arch );
		expect( changes ).toEqual( [
			{ guid: first!.GlobalId, ifcClass: 'IfcWall', name: 'North', change: 'changed', attributes: { Name: [ 'Wall 1', 'North' ] }, quantities: { 'Qto_WallBaseQuantities.NetVolume': near( 2, 2.5 ) }, moved: expect.closeTo( 1.5 ), usedBy: [ 'Concrete', 'Anchors', 'Paint' ].map( ( name ) => ( { id: expect.any( String ), ifcClass: 'IfcCostItem', name } ) ), joins: [], leaves: [] },
			expect.objectContaining( { guid: gone, change: 'deleted', name: 'Wall 2' } ),
		] );
		syncLinks( file, LINK, arch );
		expect( [ ( await row( 'Concrete' ) ).quantity!.value, ( await row( 'Anchors' ) ).quantity!.value, ( await row( 'Paint' ) ).quantity!.value, ( await row( 'Fees' ) ).quantity!.value, await total() ] ).toEqual( near( 6.5, 2, 13, 2, 650 + 14 + 130 + 100 ) );
		expect( [ file.byType( 'IfcWall' ).length, listLinks( file )[ 0 ]!.elements.length, compareLinks( file, LINK, arch ).changes ] ).toEqual( [ 2, 2, [] ] );

	} );
	it( 'takes in new elements by a rule, lets go of others, and says what nobody has priced', async () => {

		const { file: arch, add, walls } = await architecture( 1000, 2000 );
		const [ concrete, timber ] = [ addMaterial( arch, { name: 'Concrete' } ), addMaterial( arch, { name: 'Timber' } ) ];
		assignMaterial( arch, walls, { type: 'IfcMaterial', material: concrete } );
		const { file, item, row } = await budget();
		const [ priced, other ] = [ item( 'Concrete walls', 100 ), item( 'Of another model', 1 ) ];
		addRule( file, priced, { Query: 'IfcWall, material=Concrete', Property: 'NetVolume', Model: LINK.id } );
		addRule( file, other, { Query: 'IfcWall', Model: 'structure' } );
		expect( compareLinks( file, LINK, arch ).changes.map( ( { change, joins } ) => [ change, joins.map( ( { name } ) => name ) ] ) ).toEqual( [ [ 'added', [ 'Concrete walls' ] ], [ 'added', [ 'Concrete walls' ] ] ] );
		syncLinks( file, LINK, arch );
		expect( ( await row( 'Concrete walls' ) ) ).toMatchObject( { quantity: { value: expect.closeTo( 3 ) }, products: walls.map( ( { GlobalId } ) => GlobalId ) } );

		const door = createEntity( arch, { ifcClass: 'IfcDoor', name: 'Door' } );
		assignMaterial( arch, [ add( 4000 ) ], { type: 'IfcMaterial', material: concrete } );
		assignMaterial( arch, [ walls[ 0 ]! ], { type: 'IfcMaterial', material: timber } );
		const { changes, unlinked } = compareLinks( file, LINK, arch );
		expect( changes.map( ( { name, change, joins, leaves } ) => [ name, change, joins.length, leaves.length ] ) ).toEqual( [ [ 'Wall 1', 'changed', 0, 1 ], [ 'Wall 3', 'added', 1, 0 ] ] );
		expect( unlinked ).toEqual( [ door.GlobalId ] );
		syncLinks( file, LINK, arch, changes.filter( ( { change } ) => change === 'added' ) ); // the person takes one of them
		expect( ( await row( 'Concrete walls' ) ).quantity!.value ).toBeCloseTo( 7 );
		syncLinks( file, LINK, arch );
		expect( ( await row( 'Concrete walls' ) ).quantity!.value ).toBeCloseTo( 6 );
		expect( file.byType( 'IfcWall' ).map( ( { Name } ) => Name ).sort() ).toEqual( [ 'Wall 2', 'Wall 3' ] ); // nothing uses the first one any more
		expect( ( await row( 'Of another model' ) ).products ).toEqual( [] );

	} );
	it( 'prices a quantity that the model did not have before', async () => {

		const arch = await blankIfc();
		const wall = createEntity( arch, { ifcClass: 'IfcWall', name: 'Wall' } );
		const { file, item, row } = await budget();
		addRule( file, item( 'Walls', 100 ), { Query: 'IfcWall', Property: 'NetVolume' } );
		syncLinks( file, LINK, arch );
		expect( ( await row( 'Walls' ) ).quantity?.value ?? 0 ).toBe( 0 );
		setVolume( arch, wall, 5 );
		syncLinks( file, LINK, arch );
		expect( ( await row( 'Walls' ) ).quantity!.value ).toBeCloseTo( 5 );

	} );
	it( 'follows for tasks and structural members too', async () => {

		const { file: arch, walls: [ wall ] } = await architecture( 1000 );
		const { file } = await budget();
		const [ standIn ] = linkElements( file, LINK, [ wall! ] );
		const plan = addWorkSchedule( file, { name: 'Construction' } );
		const [ build, all ] = [ addTask( file, { workSchedule: plan, name: 'Build' } ), addTask( file, { workSchedule: plan, name: 'All walls' } ) ];
		assignProduct( file, standIn!, build );
		addRule( file, all, { Query: 'IfcWall' } );
		const member = createEntity( file, { ifcClass: 'IfcStructuralCurveMember', name: 'Member 1' } );
		assignProduct( file, standIn!, member );
		move( arch, wall!, 0.25 );
		const [ change ] = compareLinks( file, LINK, arch ).changes;
		expect( [ change!.moved, change!.usedBy.map( ( { name } ) => name ), change!.joins.map( ( { name } ) => name ) ] ).toEqual( [ 0.25, [ 'Build', 'Member 1' ], [ 'All walls' ] ] );
		syncLinks( file, LINK, arch );
		expect( compareLinks( file, LINK, arch ).changes ).toEqual( [] );
		removeProduct( arch, wall! );
		syncLinks( file, LINK, arch );
		const read = await again( file );
		expect( [ read.byType( 'IfcWall' ), read.byType( 'IfcRelAssignsToProduct' ), read.byType( 'IfcTask' ).length, read.byType( 'IfcStructuralCurveMember' ).length ] ).toEqual( [ [], [], 2, 1 ] );

	} );
	it( 'finds another shape with an older version of the model', async () => {

		const old = await blankIfc();
		const wall = drawWall( old, [ 0, 0 ], [ 5, 0 ] );
		const { file } = await budget();
		linkElements( file, LINK, [ wall ] );
		const now = await again( old );
		const [ same ] = now.byType( 'IfcWall' );
		assignType( now, [ same! ], now.byType( 'IfcWallType' )[ 0 ]! );
		now.byType( 'IfcExtrudedAreaSolid' ).forEach( ( solid ) => { solid.Depth = 4000; } );
		expect( compareLinks( file, LINK, now ).changes ).toEqual( [] );
		expect( compareLinks( file, LINK, now, { since: old } ).changes ).toMatchObject( [ { guid: wall.GlobalId, change: 'changed', since: { geometry_changed: true } } ] );

	} );
	it( 'keeps two links apart', async () => {

		const [ a, b ] = [ await architecture( 1000 ), await architecture( 2000 ) ];
		const { file, item, row } = await budget();
		const walls = item( 'Walls', 1 );
		const structure = { id: 'struct', name: 'Structure', path: 'structure.ifc' };
		assignCostItemQuantity( file, walls, [ ...linkElements( file, LINK, a.walls ), ...linkElements( file, structure, b.walls ) ], { propName: 'NetVolume' } );
		expect( [ compareLinks( file, LINK, a.file ).changes, compareLinks( file, structure, b.file ).changes ] ).toEqual( [ [], [] ] );
		removeProduct( b.file, b.walls[ 0 ]! );
		syncLinks( file, LINK, a.file );
		expect( ( await row( 'Walls' ) ).quantity!.value ).toBeCloseTo( 3 );
		syncLinks( file, structure, b.file );
		expect( ( await row( 'Walls' ) ).quantity!.value ).toBeCloseTo( 1 );
		expect( listLinks( file ).map( ( { id, elements } ) => [ id, elements.length ] ) ).toEqual( [ [ 'arch', 1 ], [ 'struct', 0 ] ] );

	} );
	it( 'counts an element once, also when a third model has a stand-in for it', async () => {

		const [ { file: arch, walls }, { file: frame, walls: [ own ] } ] = [ await architecture( 1000 ), await architecture( 2000 ) ];
		linkElements( frame, LINK, walls ); // the engineer needs the wall of the architect
		const { file, item, row } = await budget();
		addRule( file, item( 'Walls', 1 ), { Query: 'IfcWall', Property: 'NetVolume' } );
		const mine = createEntity( file, { ifcClass: 'IfcWall', name: 'Only here' } );
		mine.GlobalId = own!.GlobalId; // a file that is a copy of the model prices its own elements
		const structure = { id: 'struct', name: 'Structure', path: 'structure.ifc' };
		expect( compareLinks( file, structure, frame ) ).toEqual( { changes: [], unlinked: [] } );
		syncLinks( file, structure, frame );
		syncLinks( file, LINK, arch );
		expect( ( await row( 'Walls' ) ) ).toMatchObject( { quantity: { value: expect.closeTo( 1 ) }, products: [ walls[ 0 ]!.GlobalId ] } );
		expect( mine.Name ).toBe( 'Only here' );

	} );

} );
