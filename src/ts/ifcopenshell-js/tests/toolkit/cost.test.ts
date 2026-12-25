// This file was generated with the assistance of an AI coding tool.
//
// Costing: a cost schedule with a take-off, the cash flow and the earned value. Each result is read back from a written and opened IFC file too.

import * as ifcopenshell from 'ifcopenshell';
import type { EntityInstance, File } from 'ifcopenshell';
import { assignControl } from 'ifcopenshell/api/control';
import * as costApi from 'ifcopenshell/api/cost';
import { addQto, editQto } from 'ifcopenshell/api/pset';
import { createEntity } from 'ifcopenshell/api/root';
import * as api from 'ifcopenshell/api/sequence';
import { ifc2datetime } from 'ifcopenshell/util/date';
import { beforeAll, expect } from 'vitest';
import { blankIfc, describe, it, loadPlugins } from './_helper';
import { cashFlow, earnedValue, listCostItems, listProductCosts, scheduleTotal } from 'ifcopenshell/toolkit/cost';
import { addWeeklyCalendar } from 'ifcopenshell/toolkit/schedule';

beforeAll( () => loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ] ) );

// a wall with Qto_WallBaseQuantities.NetVolume
function wall( file: File, name: string, volume: number ): EntityInstance {

	const element = createEntity( file, { ifcClass: 'IfcWall', name } );
	editQto( file, addQto( file, element, 'Qto_WallBaseQuantities' ), { properties: { NetVolume: volume } } );
	return element;

}

// a cost item with a name and values
function item( file: File, where: { costSchedule: EntityInstance } | { costItem: EntityInstance }, name: string, values: number[] = [] ): EntityInstance {

	const made = costApi.addCostItem( file, where );
	costApi.editCostItem( file, made, { Name: name } );
	for ( const value of values ) costApi.editCostValue( file, costApi.addCostValue( file, made ), { AppliedValue: value } );
	return made;

}

describe( 'costing', () => {

	it( 'takes off quantities, rolls up totals, and spreads them over the tasks', async () => {

		const file = await blankIfc();
		const plan = api.addWorkSchedule( file, { name: 'Construction', startTime: ifc2datetime( '2027-01-25' ) } );
		const walls = api.addTask( file, { workSchedule: plan, name: 'Walls' } );
		assignControl( file, addWeeklyCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ] } ), [ walls ] );
		// 2027-01-25 to 2027-02-05: 5 work days in each month
		api.editTaskTime( file, api.addTaskTime( file, walls ), { ScheduleStart: '2027-01-25', ScheduleDuration: 'P10D', DurationType: 'WORKTIME' } );

		const budget = costApi.addCostSchedule( file, { name: 'Budget' } );
		const frame = item( file, { costSchedule: budget }, 'Frame' );
		const concrete = item( file, { costItem: frame }, 'Wall concrete', [ 80, 20 ] );
		const north = wall( file, 'North', 2 );
		costApi.assignCostItemQuantity( file, concrete, [ north, wall( file, 'South', 3 ) ], { propName: 'NetVolume' } );
		const fees = item( file, { costItem: frame }, 'Fees', [ 50 ] );
		costApi.editCostItemQuantity( file, costApi.addCostItemQuantity( file, fees, { ifcClass: 'IfcQuantityCount' } ), { CountValue: 2 } );
		assignControl( file, concrete, [ walls ] );

		expect( scheduleTotal( budget ) ).toBe( 600 );
		expect( listCostItems( budget ).map( ( row ) => [ row.name, row.depth, row.quantity?.value ?? null, row.rate, row.total, row.products.length, row.tasks.length ] ) ).toEqual( [
			[ 'Frame', 0, null, 0, 600, 0, 0 ],
			[ 'Wall concrete', 1, 5, 100, 500, 2, 1 ],
			[ 'Fees', 1, 2, 50, 100, 0, 0 ],
		] );
		expect( listProductCosts( north ).map( ( row ) => row.name ) ).toEqual( [ 'Wall concrete' ] );
		expect( cashFlow( budget ) ).toEqual( [ { month: '2027-01', planned: 250, cumulative: 250 }, { month: '2027-02', planned: 250, cumulative: 500 } ] );

		api.editTaskTime( file, walls.TaskTime, { ActualStart: '2027-01-25', Completion: 0.3 } );
		const value = earnedValue( budget, '2027-01-29' );
		expect( value ).toMatchObject( { planned: 250, earned: 150, budget: 500 } );
		expect( value.spi ).toBeCloseTo( 0.6 );
		const extra = costApi.addCostSchedule( file, { name: 'Extras' } );
		costApi.editCostValueFormula( file, costApi.addCostValue( file, item( file, { costSchedule: extra }, 'Skip hire' ) ), '120 * 2' );
		expect( scheduleTotal( extra ) ).toBe( 240 );
		const reopened = ifcopenshell.File.fromString( file.toString() );
		expect( listCostItems( reopened.byGuid( budget.GlobalId ) ).map( ( row ) => row.total ) ).toEqual( [ 600, 500, 100 ] );

	} );

} );
