// This file was generated with the assistance of an AI coding tool.
//
// Planning: a calendar, a work schedule and its dates (ifcopenshell.api.sequence cascade_schedule and recalculate_schedule), the task rows and the state of each product on a day. Each result is read back from a written and opened IFC file too.

import * as ifcopenshell from 'ifcopenshell';
import type { EntityInstance, File } from 'ifcopenshell';
import { assignControl } from 'ifcopenshell/api/control';
import { addQto, editQto } from 'ifcopenshell/api/pset';
import { createEntity } from 'ifcopenshell/api/root';
import * as api from 'ifcopenshell/api/sequence';
import { ifc2datetime } from 'ifcopenshell/util/date';
import { beforeAll, expect } from 'vitest';
import { blankIfc, describe, it, loadPlugins } from './_helper';
import { addWeeklyCalendar, isWorkedDay, listTasks, plannedShare, productStates, startTasks, workDays, workedDays } from 'ifcopenshell/toolkit/schedule';

beforeAll( () => loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ] ) );

// a wall with Qto_WallBaseQuantities.NetVolume
function wall( file: File, name: string, volume: number ): EntityInstance {

	const element = createEntity( file, { ifcClass: 'IfcWall', name } );
	editQto( file, addQto( file, element, 'Qto_WallBaseQuantities' ), { properties: { NetVolume: volume } } );
	return element;

}

// a task in `parent` that lasts `days` work days from `start`
function task( file: File, parent: EntityInstance, name: string, days: number, start: string ): EntityInstance {

	const item = api.addTask( file, { parentTask: parent, name } );
	api.editTaskTime( file, api.addTaskTime( file, item ), { ScheduleStart: start, ScheduleDuration: `P${ days }D`, DurationType: 'WORKTIME' } );
	return item;

}

describe( 'calendar', () => {

	it( 'skips weekends and holidays, and reads back from its IfcWorkCalendar', async () => {

		const file = await blankIfc();
		const calendar = addWeeklyCalendar( file, { name: 'Site', weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-01-01' ] } );
		expect( isWorkedDay( calendar, '2027-01-01' ) ).toBe( false ); // a Friday holiday
		expect( isWorkedDay( calendar, '2027-01-02' ) ).toBe( false ); // a Saturday
		expect( workedDays( calendar, '2027-01-01', '2027-01-08' ) ).toEqual( [ '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08' ] );
		expect( isWorkedDay( null, '2027-01-02' ) ).toBe( true ); // with no calendar, every day
		expect( workDays( 'P5D' ) ).toBe( 5 );
		expect( workDays( 'PT4H' ) ).toBe( 0.5 );
		const reopened = ifcopenshell.File.fromString( file.toString() ).byGuid( calendar.GlobalId );
		expect( reopened.Name ).toBe( 'Site' );
		expect( workedDays( reopened, '2027-01-01', '2027-01-08' ) ).toHaveLength( 5 );

	} );

} );

describe( 'planning', () => {

	it( 'gives the dates of a schedule, parents from their children, and the state of each product on a day', async () => {

		const file = await blankIfc();
		const plan = api.addWorkSchedule( file, { name: 'Construction', predefinedType: 'PLANNED', startTime: ifc2datetime( '2027-01-01' ) } );
		const frame = api.addTask( file, { workSchedule: plan, name: 'Frame', identification: 'F' } );
		assignControl( file, addWeeklyCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-01-01' ] } ), [ frame ] );
		const walls = task( file, frame, 'Walls', 5, '2027-01-01' );
		const roof = task( file, frame, 'Roof', 3, '2027-01-01' );
		api.assignSequence( file, walls, roof );
		const north = wall( file, 'North', 2 );
		api.assignProduct( file, north, walls );

		expect( startTasks( plan ).map( ( item ) => item.Name ) ).toEqual( [ 'Walls' ] );
		for ( const item of startTasks( plan ) ) api.cascadeSchedule( file, item );
		api.recalculateSchedule( file, plan );
		const rows = listTasks( plan );
		expect( rows.map( ( row ) => [ row.name, row.depth, row.start, row.finish, row.duration, row.critical ] ) ).toEqual( [
			[ 'Frame', 0, '2027-01-04', '2027-01-13', 8, true ],
			[ 'Walls', 1, '2027-01-04', '2027-01-08', 5, true ],
			[ 'Roof', 1, '2027-01-11', '2027-01-13', 3, true ],
		] );
		expect( rows[ 2 ]!.predecessors ).toEqual( [ { task: walls.GlobalId, type: 'FINISH_START', lag: 0 } ] );
		expect( plannedShare( rows[ 1 ]!, '2027-01-05' ) ).toBeCloseTo( 2 / 5 );
		expect( productStates( plan, '2027-01-05' ) ).toEqual( { [ north.GlobalId ]: 'IN_PROGRESS' } );
		expect( productStates( plan, '2027-01-11' ) ).toEqual( { [ north.GlobalId ]: 'DONE' } );

		api.editTaskTime( file, walls.TaskTime, { ActualStart: '2027-01-06', Completion: 0.5, StatusTime: '2027-01-08' } );
		expect( productStates( plan, '2027-01-05' ) ).toEqual( { [ north.GlobalId ]: 'NOT_STARTED' } );
		expect( listTasks( plan )[ 1 ] ).toMatchObject( { actualStart: '2027-01-06', completion: 0.5 } );

		const reopened = ifcopenshell.File.fromString( file.toString() );
		expect( listTasks( reopened.byGuid( plan.GlobalId ) ).map( ( row ) => row.finish ) ).toEqual( [ '2027-01-13', '2027-01-08', '2027-01-13' ] );

	} );

} );
