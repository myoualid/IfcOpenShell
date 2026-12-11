// This file was generated with the assistance of an AI coding tool.
//
// The rows that the panels of the Construction app give to the gui widgets,
// on the sample plan (apps/construction/src/sample.ts).

import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { beforeAll, expect, it } from 'vitest';
import { samplePlan } from '../../apps/construction/src/sample.js';
import { cashFlowOf, costLinesOf, loadsOf, scheduleOf, weeksOf } from '../../apps/construction/src/shell/panels/plan-rows.js';
import { taskRows } from '../../apps/construction/src/construction/planning.js';
import { blankIfc } from '../../src/ifc/file.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

it( 'gives the schedule as a task tree, the cost plan, the loads and the cash flow of the sample plan', async () => {

	const file = await blankIfc();
	createEntity( file, { ifcClass: 'IfcSlab', name: 'Slab' } );
	createEntity( file, { ifcClass: 'IfcWall', name: 'North' } );
	createEntity( file, { ifcClass: 'IfcWall', name: 'South' } );
	createEntity( file, { ifcClass: 'IfcWindow', name: 'Window' } );
	samplePlan( file );

	const workSchedule = file.byType( 'IfcWorkSchedule' )[ 0 ]!;
	const { tasks, links } = scheduleOf( file, workSchedule );
	expect( tasks.map( ( task ) => task.name ) ).toEqual( [ 'Shell', 'Fit out', 'Handover' ] );
	expect( tasks[ 0 ]!.children!.map( ( task ) => task.name ) ).toEqual( [ 'Pour the slab', 'Cure the slab', 'Build the walls' ] );
	expect( tasks[ 2 ]!.milestone ).toBe( true );
	expect( links ).toHaveLength( 4 );
	// the walls task: actual dates live, the planned ones as its baseline, its cost after the bar
	expect( tasks[ 0 ]!.children![ 2 ] ).toMatchObject( { start: '2027-03-09', completion: 0.15, amount: '2,200' } );

	const { lines, total } = costLinesOf( file.byType( 'IfcCostSchedule' )[ 0 ]! );
	expect( lines.map( ( line ) => line.code ) ).toEqual( [ '1', '2' ] );
	expect( total ).toBe( 4120 + 450 );

	const rows = taskRows( workSchedule );
	const dated = rows.filter( ( row ) => row.start && row.finish );
	const weeks = weeksOf( dated.map( ( row ) => row.start! ).sort()[ 0 ]!, dated.map( ( row ) => row.finish! ).sort().at( - 1 )! );
	const sections = loadsOf( file, rows, weeks );
	expect( sections.map( ( section ) => section.title ) ).toEqual( [ 'Labour · hours a week', 'Materials · quantity a week', 'Equipment · hours a week' ] );
	const operatives = sections[ 0 ]!.rows.find( ( row ) => row.name === 'Operatives' )!;
	expect( operatives.load.reduce( ( sum, value ) => sum + value, 0 ) ).toBeCloseTo( 4 * 11 * 8 );

	const flow = cashFlowOf( file, file.byType( 'IfcCostSchedule' )[ 0 ]! );
	expect( flow.rows.at( - 1 )!.cumulative ).toBeCloseTo( 4570 );

} );
