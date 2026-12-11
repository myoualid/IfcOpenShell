// This file was generated with the assistance of an AI coding tool.
//
// The Construction app, headless: a calendar, a work schedule and its
// dates, the resources and their cost, a cost schedule with a take-off,
// the cash flow and the earned value. Each result is read back from a
// written and opened IFC file too.

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { addQto, editQto } from '@aeco-dev/ifcopenshell/api/pset';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { beforeAll, describe, expect, it } from 'vitest';
import {
	WEEKDAYS, addCostItem, addFormula, addCostSchedule, addResource, addTask, addWorkCalendar, addWorkSchedule, assignCalendar, assignCostItem, assignObjects,
	assignOutputs, assignToTask, calendarOf, cascade, cashFlow, costRows, earnedValue, linkTasks, nextWorkday, productCosts, productStates,
	readCalendar, recordProgress, resourceCost, resourceRows, schedule, scheduleTotal, addQuantity, addValues, setRates,
	setResourceQuantity, setWork, takeOff, taskRows, workdaysBetween,
} from '../../apps/construction/src/index.js';
import { blankIfc } from '../../src/ifc/file.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

// a wall with Qto_WallBaseQuantities.NetVolume
function wall( file: File, name: string, volume: number ): EntityInstance {

	const element = createEntity( file, { ifcClass: 'IfcWall', name } );
	editQto( file, addQto( file, element, 'Qto_WallBaseQuantities' ), { properties: { NetVolume: volume } } );
	return element;

}

describe( 'calendar', () => {

	it( 'skips weekends and holidays, and reads back from its IfcWorkCalendar', async () => {

		const calendar = { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-01-01' ] };
		expect( nextWorkday( calendar, '2027-01-01' ) ).toBe( '2027-01-04' ); // a Friday holiday, then a weekend
		expect( workdaysBetween( calendar, '2027-01-01', '2027-01-08' ) ).toBe( 5 );
		const file = await blankIfc();
		expect( readCalendar( addWorkCalendar( file, calendar ) ) ).toEqual( calendar );

	} );

} );

describe( 'planning', () => {

	it( 'computes the critical path: FS with a lag, SS, FF, and float', () => {

		const timings = schedule( [
			{ id: 'dig', duration: 3, predecessors: [], actualStart: null, actualFinish: null },
			{ id: 'pour', duration: 2, predecessors: [ { task: 'dig', type: 'FINISH_START', lag: 1 } ], actualStart: null, actualFinish: null },
			{ id: 'survey', duration: 1, predecessors: [ { task: 'dig', type: 'START_START', lag: 0 } ], actualStart: null, actualFinish: null },
			{ id: 'cure', duration: 4, predecessors: [ { task: 'pour', type: 'FINISH_FINISH', lag: 2 } ], actualStart: null, actualFinish: null },
		], WEEKDAYS, '2027-01-04' );
		expect( timings.get( 'dig' ) ).toMatchObject( { start: '2027-01-04', finish: '2027-01-06', critical: true } );
		expect( timings.get( 'pour' ) ).toMatchObject( { start: '2027-01-08', finish: '2027-01-11', critical: true } );
		expect( timings.get( 'survey' ) ).toMatchObject( { start: '2027-01-04', finish: '2027-01-04', critical: false, float: 7 } );
		expect( timings.get( 'cure' ) ).toMatchObject( { start: '2027-01-08', finish: '2027-01-13', critical: true } );
		const progressed = schedule( [
			{ id: 'dig', duration: 3, predecessors: [], actualStart: '2027-01-04', actualFinish: '2027-01-08' },
			{ id: 'pour', duration: 2, predecessors: [ { task: 'dig', type: 'FINISH_START', lag: 0 } ], actualStart: null, actualFinish: null },
		], WEEKDAYS, '2027-01-04' );
		expect( progressed.get( 'dig' ) ).toMatchObject( { start: '2027-01-04', finish: '2027-01-08' } );
		expect( progressed.get( 'pour' ) ).toMatchObject( { start: '2027-01-11', finish: '2027-01-12' } );
		expect( () => schedule( [
			{ id: 'a', duration: 1, predecessors: [ { task: 'b', type: 'FINISH_START', lag: 0 } ], actualStart: null, actualFinish: null },
			{ id: 'b', duration: 1, predecessors: [ { task: 'a', type: 'FINISH_START', lag: 0 } ], actualStart: null, actualFinish: null },
		], WEEKDAYS, '2027-01-04' ) ).toThrow( /loop/ );

	} );

	it( 'writes the dates of a schedule, parents from their children, and the state of each product on a day', async () => {

		const file = await blankIfc();
		const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-01' } );
		const frame = addTask( file, { schedule: plan, name: 'Frame', identification: 'F' } );
		const walls = addTask( file, { parent: frame, name: 'Walls', duration: 5 } );
		const roof = addTask( file, { parent: frame, name: 'Roof', duration: 3 } );
		linkTasks( file, walls, roof );
		assignCalendar( file, addWorkCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-01-01' ] } ), [ frame ] );
		const north = wall( file, 'North', 2 );
		assignOutputs( file, walls, [ north ] );
		expect( calendarOf( walls ).holidays ).toEqual( [ '2027-01-01' ] );

		const rows = cascade( file, plan );
		expect( rows.map( ( row ) => [ row.name, row.depth, row.start, row.finish, row.duration ] ) ).toEqual( [
			[ 'Frame', 0, '2027-01-04', '2027-01-13', 8 ],
			[ 'Walls', 1, '2027-01-04', '2027-01-08', 5 ],
			[ 'Roof', 1, '2027-01-11', '2027-01-13', 3 ],
		] );
		expect( rows[ 2 ]!.predecessors ).toEqual( [ { task: walls.GlobalId, type: 'FINISH_START', lag: 0 } ] );
		expect( productStates( plan, '2027-01-05' ) ).toEqual( { [ north.GlobalId ]: 'IN_PROGRESS' } );
		expect( productStates( plan, '2027-01-11' ) ).toEqual( { [ north.GlobalId ]: 'DONE' } );

		recordProgress( file, walls, { actualStart: '2027-01-06', completion: 0.5, statusDate: '2027-01-08' } );
		expect( walls.Status ).toBe( 'STARTED' );
		expect( productStates( plan, '2027-01-05' ) ).toEqual( { [ north.GlobalId ]: 'NOT_STARTED' } );
		expect( cascade( file, plan ).find( ( row ) => row.name === 'Roof' ) ).toMatchObject( { start: '2027-01-13', finish: '2027-01-15' } );

		const reopened = ifcopenshell.File.fromString( file.toString() );
		expect( taskRows( reopened.byType( 'IfcWorkSchedule' )[ 0 ]! ).map( ( row ) => row.finish ) ).toEqual( [ '2027-01-15', '2027-01-12', '2027-01-15' ] );

	} );

} );

describe( 'resources', () => {

	it( 'prices labour by the hours of its tasks, and material by its quantity', async () => {

		const file = await blankIfc();
		const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-04' } );
		const pour = addTask( file, { schedule: plan, name: 'Pour', duration: 2 } );
		const crew = addResource( file, { ifcClass: 'IfcCrewResource', name: 'Concrete gang' } );
		const labour = addResource( file, { name: 'Operative', parent: crew } );
		setWork( file, labour, 48 ); // 3 operatives for the 2 days
		setRates( file, labour, [ { value: 40, per: 'hour', category: 'Labour' } ] );
		const concrete = addResource( file, { ifcClass: 'IfcConstructionMaterialResource', name: 'C30 concrete', parent: crew } );
		setResourceQuantity( file, concrete, { ifcClass: 'IfcQuantityVolume', value: 10 } );
		setRates( file, concrete, [ { value: 120, per: 'unit' } ] );
		const pump = addResource( file, { ifcClass: 'IfcConstructionEquipmentResource', name: 'Pump' } );
		setRates( file, pump, [ { value: 100, per: 'day' } ] );
		assignToTask( file, pour, [ labour, pump ] );
		assignObjects( file, pump, [ wall( file, 'Pump', 0 ) ] );

		expect( resourceCost( labour ) ).toBe( 48 * 40 );
		expect( resourceCost( pump ) ).toBe( 100 * 16 / 8 );
		expect( resourceCost( crew ) ).toBe( 1920 + 1200 );
		const rows = resourceRows( ifcopenshell.File.fromString( file.toString() ) );
		expect( rows.map( ( row ) => [ row.name, row.depth, row.cost ] ) ).toEqual( [[ 'Concrete gang', 0, 3120 ], [ 'Operative', 1, 1920 ], [ 'C30 concrete', 1, 1200 ], [ 'Pump', 0, 200 ]] );
		expect( rows[ 1 ]!.rates ).toEqual( [ { value: 40, per: 'hour', category: 'Labour' } ] );
		expect( rows[ 3 ]!.objects ).toHaveLength( 1 );

	} );

} );

describe( 'costing', () => {

	it( 'takes off quantities, rolls up totals, and spreads them over the tasks', async () => {

		const file = await blankIfc();
		const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-25' } );
		const walls = addTask( file, { schedule: plan, name: 'Walls', duration: 10 } );
		cascade( file, plan ); // 2027-01-25 to 2027-02-05: 5 work days in each month

		const budget = addCostSchedule( file, { name: 'Budget' } );
		const frame = addCostItem( file, { schedule: budget, name: 'Frame', identification: '1' } );
		const concrete = addCostItem( file, { parent: frame, name: 'Wall concrete', identification: '1.1' } );
		const north = wall( file, 'North', 2 );
		expect( takeOff( file, concrete, [ north, wall( file, 'South', 3 ) ], 'NetVolume' ) ).toEqual( { ifcClass: 'IfcQuantityVolume', value: 5 } );
		addValues( file, concrete, [ { value: 80, category: 'Material' }, { value: 20, category: 'Labour' } ] );
		const fees = addCostItem( file, { parent: frame, name: 'Fees' } );
		addQuantity( file, fees, { ifcClass: 'IfcQuantityCount', value: 2 } );
		addValues( file, fees, [ { value: 50 } ] );
		assignCostItem( file, concrete, [ walls ] );

		expect( scheduleTotal( budget ) ).toBe( 600 );
		expect( costRows( budget ).map( ( row ) => [ row.identification, row.depth, row.rate, row.total, row.products.length, row.tasks.length ] ) ).toEqual( [
			[ '1', 0, 0, 600, 0, 0 ],
			[ '1.1', 1, 100, 500, 2, 1 ],
			[ '', 1, 50, 100, 0, 0 ],
		] );
		expect( productCosts( north ).map( ( row ) => row.name ) ).toEqual( [ 'Wall concrete' ] );
		expect( cashFlow( budget ) ).toEqual( [ { month: '2027-01', planned: 250, cumulative: 250 }, { month: '2027-02', planned: 250, cumulative: 500 } ] );

		recordProgress( file, walls, { actualStart: '2027-01-25', completion: 0.3 } );
		const value = earnedValue( budget, '2027-01-29' );
		expect( value ).toMatchObject( { planned: 250, earned: 150, budget: 500 } );
		expect( value.spi ).toBeCloseTo( 0.6 );
		const extra = addCostSchedule( file, { name: 'Extras' } );
		addFormula( file, addCostItem( file, { schedule: extra, name: 'Skip hire' } ), '120 * 2' );
		expect( scheduleTotal( extra ) ).toBe( 240 );
		expect( costRows( ifcopenshell.File.fromString( file.toString() ).byType( 'IfcCostSchedule' )[ 0 ]! ).map( ( row ) => row.total ) ).toEqual( [ 600, 500, 100 ] );

	} );

} );
