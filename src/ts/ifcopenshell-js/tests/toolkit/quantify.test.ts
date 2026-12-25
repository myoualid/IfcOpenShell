// This file was generated with the assistance of an AI coding tool.
//
// The tests of ifc5d.qto (src/ifc5d/test/test_qto.py), and values that ifc5d gives with Python ifcopenshell 0.9.0.post1.

import { readFileSync } from 'node:fs';
import type { EntityInstance, File } from 'ifcopenshell';
import { addContext } from 'ifcopenshell/api/context';
import { createEntity } from 'ifcopenshell/api/root';
import { beforeAll, expect } from 'vitest';
import { IFC4QtoBaseQuantities, IFC4X3QtoBaseQuantities, editQtos, getQuantityMeasures, quantify } from 'ifcopenshell/toolkit/quantify';
import type { Rules } from 'ifcopenshell/toolkit/quantify';
import { blankIfc, describe, it, loadPlugins, modelBytes, openIfc } from './_helper';

/** An IFC4X3 project in metres. */
async function project(): Promise<File> {

	const file = await blankIfc( 'IFC4X3_ADD2' );
	lengthUnit( file ).Prefix = null;
	return file;

}

const lengthUnit = ( file: File ): EntityInstance => file.byType( 'IfcSIUnit' ).find( ( unit ) => unit.UnitType === 'LENGTHUNIT' )!;
const millimetre = ( file: File ): EntityInstance => file.create( 'IfcSIUnit', { UnitType: 'LENGTHUNIT', Prefix: 'MILLI', Name: 'METRE' } );
const near = ( quantities: Record<string, number> ) => Object.fromEntries( Object.entries( quantities ).map( ( [ name, value ] ) => [ name, expect.closeTo( value, 6 ) ] ) );
const LENGTH: Rules = { calculators: { IfcOpenShell: { IfcWall: { Qto_WallBaseQuantities: { Length: 'net_get_x' } } } } };

/** An element with one rectangle, extruded. */
function extruded( file: File, ifcClass: string, [ x, y ]: number[], position: { at: number[], axis?: number[], ref?: number[] }, direction: number[], depth: number ): EntityInstance {

	const point = ( at: number[] ) => file.create( 'IfcCartesianPoint', { Coordinates: at } );
	const vector = ( to?: number[] ) => ( to ? file.create( 'IfcDirection', { DirectionRatios: to } ) : null );
	const element = createEntity( file, { ifcClass } );
	element.ObjectPlacement = file.create( 'IfcLocalPlacement', { RelativePlacement: file.create( 'IfcAxis2Placement3D', { Location: point( [ 0, 0, 0 ] ) } ) } );
	const solid = file.create( 'IfcExtrudedAreaSolid', {
		SweptArea: file.create( 'IfcRectangleProfileDef', { ProfileType: 'AREA', XDim: x, YDim: y } ),
		Position: file.create( 'IfcAxis2Placement3D', { Location: point( position.at ), Axis: vector( position.axis ), RefDirection: vector( position.ref ) } ),
		ExtrudedDirection: vector( direction ),
		Depth: depth,
	} );
	const parent = file.byType( 'IfcGeometricRepresentationContext' )[ 0 ];
	const body = addContext( file, { contextType: 'Model', contextIdentifier: 'Body', targetView: 'MODEL_VIEW', parent } );
	const shape = file.create( 'IfcShapeRepresentation', { ContextOfItems: body, RepresentationIdentifier: 'Body', RepresentationType: 'SweptSolid', Items: [ solid ] } );
	element.Representation = file.create( 'IfcProductDefinitionShape', { Representations: [ shape ] } );
	return element;

}

describe( 'quantify with manifold alone', () => {

	beforeAll( () => loadPlugins( [ 'kernel', 'manifold' ] ) );

	it( 'uses the kernel that is loaded', async () => {

		const file = await openIfc( modelBytes( 'window_wall.ifc' ) );
		const wall = file.byId( 1220 );
		expect( quantify( file, [ wall ], IFC4QtoBaseQuantities ).get( wall )!.Qto_WallBaseQuantities ).toMatchObject( { GrossSideArea: expect.closeTo( 30.15, 4 ), NetSideArea: expect.closeTo( 26.9035, 4 ) } );

	} );

} );

describe( 'quantify', () => {

	beforeAll( () => loadPlugins( [ 'kernel', 'opencascade' ] ) );

	it( 'measures an opening in a wall', async () => {

		const file = await project();
		const opening = extruded( file, 'IfcOpeningElement', [ 0.9, 2 ], { at: [ 0, - 0.6, 1 ], axis: [ 0, - 1, 0 ], ref: [ 1, 0, 0 ] }, [ 0, 0, - 1 ], 1.2 );
		expect( quantify( file, [ opening ], IFC4X3QtoBaseQuantities ).get( opening ) ).toEqual( { Qto_OpeningElementBaseQuantities: near( { Width: 0.9, Height: 2, Depth: 1.2, Area: 1.8, Volume: 2.16 } ) } );

	} );

	it( 'measures an opening in a slab', async () => {

		const file = await project();
		const opening = extruded( file, 'IfcOpeningElement', [ 1, 0.5 ], { at: [ 0, 0, 0 ] }, [ 0, 0, - 1 ], 0.3 );
		expect( quantify( file, [ opening ], IFC4X3QtoBaseQuantities ).get( opening ) ).toEqual( { Qto_OpeningElementBaseQuantities: near( { Width: 1, Height: 0.5, Depth: 0.3, Area: 0.5, Volume: 0.15 } ) } );

	} );

	it( 'gives the values of Python by class: walls with and without their openings', async () => {

		const file = await openIfc( modelBytes( 'window_wall.ifc' ) );
		const results = quantify( file, file.byType( 'IfcElement' ), IFC4QtoBaseQuantities );
		expect( [ ...results.keys() ].map( ( element ) => element.id() ).sort() ).toEqual( [ 1220, 1247, 1342, 1399, 1425, 1442, 1483, 1499 ] );   // no rule for doors
		expect( results.get( file.byId( 1220 ) ) ).toEqual( { Qto_WallBaseQuantities: near( { GrossFootprintArea: 0.5012500002, GrossSideArea: 30.1500000244, GrossVolume: 1.5037500006, Height: 3000, Length: 10050.0000081461, NetFootprintArea: 0.5012500002, NetSideArea: 26.9035494431, NetVolume: 1.3414274715, Width: 50 } ) } );
		expect( results.get( file.byId( 1425 ) ) ).toEqual( { Qto_WindowBaseQuantities: near( { Area: 1.0800000143, Height: 1200.0000476837, Width: 899.9999761581 } ) } );

	} );

	it( 'gives the values of Python by query, for each function and for types', async () => {

		// in millimetres and litres
		const file = await openIfc( modelBytes( 'take_off.ifc' ) );
		const results = new Map( [ ...quantify( file, [ ...file.byType( 'IfcElement' ), ...file.byType( 'IfcTypeProduct' ), ...file.byType( 'IfcSpace' ) ], IFC4X3QtoBaseQuantities ) ].map( ( [ element, qtos ] ) => [ element.Name, Object.values( qtos )[ 0 ] ] ) );
		const linear = { GrossSurfaceArea: 4.6501748778, GrossVolume: 21.5484762322, Length: 4000 };
		const expected: Record<string, Record<string, number>> = {
			Wall: { GrossFootPrintArea: 1, GrossSideArea: 15, GrossVolume: 3000, GrossWeight: 7200, Height: 3000, Length: 5000, NetFootPrintArea: 1, NetSideArea: 13.11, NetVolume: 2622, NetWeight: 6292.8, Width: 200 },
			Slab: { GrossArea: 18, GrossVolume: 4500, Depth: 250, Length: 6000, NetArea: 17.5, NetVolume: 4375, Perimeter: 23000, Width: 4000 },
			// by the mass per length of the profile, by the density because of its hole, by the density
			BeamByProfile: { ...linear, GrossWeight: 168800, NetSurfaceArea: 4.6501748778, NetVolume: 21.5484762322, NetWeight: 168800, OuterSurfaceArea: 2.1707742381 },
			BeamWithHole: { ...linear, GrossWeight: 169.1555384224, NetSurfaceArea: 4.6368444668, NetVolume: 21.4932541426, NetWeight: 168.7220450195, OuterSurfaceArea: 2.1552187199 },
			BeamByDensity: { ...linear, GrossWeight: 169.1555384224, NetSurfaceArea: 4.6501748778, NetVolume: 21.5484762322, NetWeight: 169.1555384224, OuterSurfaceArea: 2.1707742381 },
			Strip: { Height: 400, Length: 5000, NetVolume: 1200, Width: 600 },
			Pad: { Height: 400, Length: 2000, NetVolume: 1200, Width: 1500 },
			Pile: { Length: 9000 },
			Plate: { GrossArea: 2, GrossVolume: 20, NetArea: 2, NetVolume: 20, Width: 10 },
			Pipe: { GrossWeight: 23750, Length: 2500, NetWeight: 23750 },
			DuctRevit: { Length: 3000 },
			DuctFree: { Length: 1500 },
			CableNoLength: {},
			Space: { GrossCeilingArea: 12, GrossFloorArea: 12, GrossPerimeter: 14000, GrossVolume: 32400, Height: 2700, NetCeilingArea: 12, NetFloorArea: 12, NetVolume: 32400 },
			Roof: { GrossArea: 26.83281573, NetArea: 26.83281573 },
			WallTiles: { GrossArea: 7.5, Width: 20, NetArea: 7.5 },
			FloorTiles: { GrossArea: 6, Width: 30, NetArea: 6 },
			CoveringNoType: { GrossArea: 4, Width: 50, NetArea: 4 },
			Flight: { Length: 3000, NetVolume: 600 },
			ColumnType: { GrossSurfaceArea: 4.72, GrossVolume: 384, Length: 3200, NetSurfaceArea: 4.72, NetVolume: 384, OuterSurfaceArea: 4.48 },
			WallType: { GrossFootPrintArea: 0.3, GrossSideArea: 6.4, GrossVolume: 960, Height: 3200, Length: 2000, NetFootPrintArea: 0.3, NetSideArea: 6.4, NetVolume: 960, Width: 150 },
		};
		for ( const [ name, quantities ] of Object.entries( expected ) ) expect( results.get( name ), name ).toEqual( near( quantities ) );

	} );

} );

describe( 'the rules', () => {

	it.each( [ [ 'IFC4', IFC4QtoBaseQuantities ], [ 'IFC4X3', IFC4X3QtoBaseQuantities ] ] )( 'of %s are those of ifc5d that have a formula', ( schema, rules ) => {

		const { name, calculators } = JSON.parse( readFileSync( new URL( `../../../../ifc5d/ifc5d/${ schema }QtoBaseQuantities.json`, import.meta.url ), 'utf8' ), ( _, value ) => {

			if ( value === null ) return undefined;
			return typeof value === 'object' && ! Object.keys( value ).length ? undefined : value;

		} );
		expect( rules ).toEqual( { name, calculators } );

	} );

	it( 'give the measure of each quantity', () => {

		const measures = getQuantityMeasures( IFC4X3QtoBaseQuantities );
		expect( measures.Qto_WallBaseQuantities.Length ).toBe( 'IfcLengthMeasure' );
		expect( measures.Qto_WallBaseQuantities.NetWeight ).toBe( 'IfcMassMeasure' );

	} );

} );

describe( 'editQtos', () => {

	const edit = ( file: File, wall: EntityInstance, Length: number, options = {} ) => editQtos( file, new Map( [ [ wall, { Qto_WallBaseQuantities: { Length } } ] ] ), options );
	const lengthOf = ( wall: EntityInstance ): EntityInstance => wall.IsDefinedBy[ 0 ].RelatingPropertyDefinition.Quantities.find( ( quantity: EntityInstance ) => quantity.Name === 'Length' );

	it( 'writes a new quantity in the unit of the project', async () => {

		const file = await project();
		const wall = createEntity( file, { ifcClass: 'IfcWall' } );
		edit( file, wall, 5 );
		expect( [ lengthOf( wall ).isA(), lengthOf( wall ).LengthValue, lengthOf( wall ).Unit ] ).toEqual( [ 'IfcQuantityLength', 5, null ] );

	} );

	it( 'converts to the unit that a quantity has', async () => {

		const file = await project();
		const wall = createEntity( file, { ifcClass: 'IfcWall' } );
		const unit = millimetre( file );
		edit( file, wall, 5 );
		lengthOf( wall ).Unit = unit;
		lengthOf( wall ).LengthValue = 5000;
		edit( file, wall, 6 );
		expect( lengthOf( wall ).Unit ).toBe( unit );
		expect( lengthOf( wall ).LengthValue ).toBeCloseTo( 6000 );

	} );

	it( 'writes new quantities in a target unit, by the measure in the rules', async () => {

		const file = await project();
		const wall = createEntity( file, { ifcClass: 'IfcWall' } );
		const unit = millimetre( file );
		edit( file, wall, 5, { targetUnits: { IfcLengthMeasure: unit }, rules: LENGTH } );
		expect( lengthOf( wall ).Unit ).toBe( unit );
		expect( lengthOf( wall ).LengthValue ).toBeCloseTo( 5000 );

	} );

	it( 'ignores the target units without rules', async () => {

		const file = await project();
		const wall = createEntity( file, { ifcClass: 'IfcWall' } );
		edit( file, wall, 5, { targetUnits: { IfcLengthMeasure: millimetre( file ) } } );
		expect( [ lengthOf( wall ).LengthValue, lengthOf( wall ).Unit ] ).toEqual( [ 5, null ] );

	} );

	it( 'takes the values as SI when the project has no unit', async () => {

		const file = await project();
		file.remove( lengthUnit( file ) );
		const wall = createEntity( file, { ifcClass: 'IfcWall' } );
		edit( file, wall, 5, { targetUnits: { IfcLengthMeasure: millimetre( file ) }, rules: LENGTH } );
		expect( lengthOf( wall ).LengthValue ).toBeCloseTo( 5000 );

	} );

	it( 'gives the class of the measure to what quantify() found, in a target unit', async () => {

		await loadPlugins( [ 'kernel', 'opencascade' ] );
		const file = await project();
		const wall = extruded( file, 'IfcWall', [ 5, 0.2 ], { at: [ 0, 0, 0 ] }, [ 0, 0, 1 ], 3 );
		const unit = millimetre( file );
		editQtos( file, quantify( file, [ wall ], IFC4X3QtoBaseQuantities ), { targetUnits: { IfcLengthMeasure: unit }, rules: IFC4X3QtoBaseQuantities } );
		expect( lengthOf( wall ).isA() ).toBe( 'IfcQuantityLength' );
		expect( lengthOf( wall ).Unit ).toBe( unit );
		expect( lengthOf( wall ).LengthValue ).toBeCloseTo( 5000 );

	} );

	it( 'does not make a count of a whole number that no standard set has', async () => {

		const file = await project();
		const wall = createEntity( file, { ifcClass: 'IfcWall' } );
		editQtos( file, new Map( [ [ wall, { My_Quantities: { Run: 5, 'Skin area': 4, Volume: 2.5 } } ] ] ) );
		expect( wall.IsDefinedBy[ 0 ].RelatingPropertyDefinition.Quantities.map( ( quantity: EntityInstance ) => [ quantity.isA(), quantity[ 3 ] ] ) ).toEqual( [ [ 'IfcQuantityLength', 5 ], [ 'IfcQuantityArea', 4 ], [ 'IfcQuantityVolume', 2.5 ] ] );

	} );

} );
