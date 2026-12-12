// This file was generated with the assistance of an AI coding tool.
//
// The programme of the review app, read from an IFC file made with the
// Construction app: the tasks, the links, the calendar, the cost rows and an
// order. The review of a day shows the progress the user entered without a
// change of the file; writeProgress writes it into the file.

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { assignControl } from '@aeco-dev/ifcopenshell/api/control';
import { addPset, editPset } from '@aeco-dev/ifcopenshell/api/pset';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { beforeAll, describe, expect, it } from 'vitest';
import {
	addCostItem, addCostSchedule, addTask, addValues, addWorkCalendar, addWorkSchedule, assignCalendar, assignCostItem, cascade, linkTasks, recordProgress,
} from '../../apps/construction/src/index.js';
import { readIfcProgramme } from '../../apps/review/src/programme/programme.js';
import { hydrateReview, keyOf, reviewDay, reviewOf, splitKey } from '../../apps/review/src/programme/review.js';
import { blankIfc } from '../../src/ifc/file.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

// one project task, a block with a phase of two tasks and one task of its own;
// a budget with a contingency line; a subcontract for the slab, on its line
async function model(): Promise<{ file: File, slab: EntityInstance, roof: EntityInstance }> {

	const file = await blankIfc();
	const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-04' } );
	// api/sequence add_task numbers a nested task after its parent: the ids are set after
	const task = ( options: Parameters<typeof addTask>[ 1 ], id: string ) => {

		const made = addTask( file, options );
		made.Identification = id;
		return made;

	};

	const project = task( { schedule: plan, name: 'Project' }, 'P' );
	const block = task( { parent: project, name: 'Block A' }, 'A' );
	const frame = task( { parent: block, name: 'Frame' }, 'A.F' );
	const columns = task( { parent: frame, name: 'Columns', duration: 5 }, 'A.F.C' );
	const slab = task( { parent: frame, name: 'Slab', duration: 5 }, 'A.F.S' );
	const roof = task( { parent: block, name: 'Roof', duration: 3 }, 'A.R' );
	linkTasks( file, columns, slab );
	linkTasks( file, slab, roof );
	assignCalendar( file, addWorkCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-01-15' ] } ), [ project ] );
	cascade( file, plan );
	recordProgress( file, columns, { actualStart: '2027-01-04', completion: 0.6, statusDate: '2027-01-06' } );

	const budget = addCostSchedule( file, { name: 'Budget' } );
	const top = addCostItem( file, { schedule: budget, name: 'Project', identification: 'P' } );
	const works = addCostItem( file, { parent: top, name: 'Frame', identification: 'P.1' } );
	const line = ( parent: EntityInstance, name: string, identification: string, value: number, tasks: EntityInstance[], actual?: number ) => {

		const item = addCostItem( file, { parent, name, identification } );
		addValues( file, item, [ { value } ] );
		if ( tasks.length ) assignCostItem( file, item, tasks );
		if ( actual !== undefined ) editPset( file, addPset( file, item, 'LOG_CostControl' ), { properties: { ActualCost: actual } } );
		return item;

	};

	line( works, 'Columns', 'P.1.1', 1000, [ columns ], 400 );
	const slabLine = line( works, 'Slab', 'P.1.2', 2000, [ slab ], 0 );
	line( top, 'Roof', 'P.2', 600, [ roof ] );
	line( top, 'Contingency', 'P.3', 500, [] );

	const order = createEntity( file, { ifcClass: 'IfcProjectOrder', name: 'Slab subcontract', predefinedType: 'PURCHASEORDER' } );
	order.Identification = 'SC1';
	order.ObjectType = 'SUBCONTRACT';
	editPset( file, addPset( file, order, 'LOG_Commitment' ), { properties: { OrderValue: 1800, Supplier: 'Slab Ltd' } } );
	assignControl( file, order, [ slabLine, slab ] );
	return { file, slab, roof };

}

const plain = ( value: unknown ): unknown => JSON.parse( JSON.stringify( value ) );

describe( 'review programme', () => {

	it( 'reads the tasks, the links, the calendar, the cost rows and the orders', async () => {

		const { file } = await model();
		const programme = readIfcProgramme( file );
		expect( programme.calendar.holidays ).toEqual( [ '2027-01-15' ] );
		expect( programme.calendar.isWorkday( '2027-01-15' ) ).toBe( false );
		expect( programme.calendar.add( '2027-01-14', 1 ) ).toBe( '2027-01-18' );
		expect( programme.calendar.between( '2027-01-11', '2027-01-18' ) ).toBe( 4 );
		expect( programme.tasks.map( ( t ) => [ t.id, t.phase, t.block, t.start, t.finish, t.duration, t.wbs ] ) ).toEqual( [
			[ 'A.F.C', 'Frame', 'A', '2027-01-04', '2027-01-08', 5, 'P.1.1' ],
			[ 'A.F.S', 'Frame', 'A', '2027-01-11', '2027-01-18', 5, 'P.1.2' ],
			[ 'A.R', 'Block A', 'A', '2027-01-19', '2027-01-21', 3, 'P.2' ],
		] );
		expect( programme.links ).toEqual( [
			{ from: 'A.F.C', to: 'A.F.S', type: 'FINISH_START', lag: 0 },
			{ from: 'A.F.S', to: 'A.R', type: 'FINISH_START', lag: 0 },
		] );
		expect( programme.statusDate ).toBe( '2027-01-06' );
		expect( reviewDay( programme ) ).toBe( '2027-01-06' );
		expect( programme.task( 'A.F.C' ) ).toMatchObject( { measured: true, progress: 0.6 } );

		const data = programme.review( '2027-01-06' );
		expect( data.cost?.rows.map( ( r ) => [ r.code, r.level, r.leaf, r.budget, r.committed, r.actual ] ) ).toEqual( [
			[ 'P', 0, false, 4100, 1800, 400 ],
			[ 'P.1', 1, false, 3000, 1800, 400 ],
			[ 'P.1.1', 2, true, 1000, 0, 400 ],
			[ 'P.1.2', 2, true, 2000, 1800, 0 ],
			[ 'P.2', 1, true, 600, 0, 0 ],
			[ 'P.3', 1, true, 500, 0, 0 ],
		] );
		expect( data.cost?.contingency ).toEqual( { code: 'P.3', original: 500, remaining: 500, drawn: 0 } );
		expect( data.orders ).toEqual( [ expect.objectContaining( { key: 'order:SC1', type: 'SUBCONTRACT', supplier: 'Slab Ltd', value: 1800, lines: [ { wbs: 'P.1.2', amount: 1800, task: 'A.F.S' } ] } ) ] );
		expect( data.crews ).toEqual( [ expect.objectContaining( { id: 'Construction', order: 'SC1', supplier: 'Slab Ltd', tasks: [ 'A.F.C', 'A.F.S', 'A.R' ] } ) ] );
		expect( data.tasks.map( ( t ) => [ t.id, t.completion, t.savedProgress, t.edited, t.running ] ) ).toEqual( [
			[ 'A.F.C', 0.6, 0.6, false, true ],
			[ 'A.F.S', 0, 0, false, false ],
			[ 'A.R', 0, 0, false, false ],
		] );

		const review = hydrateReview( data );
		expect( splitKey( keyOf( 'cost', 'P.1.2' ) ) ).toEqual( { kind: 'cost', id: 'P.1.2' } );
		expect( review.label( 'cost:P.1.2' ) ).toBe( 'P.1.2 Slab' );
		expect( review.label( 'order:SC1' ) ).toBe( 'SC1 Slab Ltd' );
		const links = review.links( 'task:A.F.S' );
		expect( links ).toMatchObject( { cost: [ 'P.1.2' ], orders: [ 'SC1' ], before: [ 'A.F.C' ], after: [ 'A.R' ], costPath: [ 'P.1.2', 'P.1', 'P' ] } );
		expect( review.item( 'cost:P' ) ).toMatchObject( { budget: 4100, leaf: false } );
		expect( review.weekOf( '2027-01-20' ) ).toBe( 2 );

	} );

	it( 'shows the progress entered without a change of the file', async () => {

		const { file, slab } = await model();
		const programme = readIfcProgramme( file );
		const before = file.toString();
		const saved = plain( programme.review( '2027-01-06' ) );
		const progress = { 'A.F.S': 0.5 };
		const data = programme.review( '2027-01-06', progress );
		const row = data.tasks.find( ( t ) => t.id === 'A.F.S' );
		expect( row ).toMatchObject( { edited: true, completion: 0.5, savedProgress: 0, cost: { budget: 2000, actual: 1000 } } );
		expect( data.cost?.total ).toMatchObject( { actual: 1400 } );
		expect( programme.status( 'P.1.2', progress ) ).toMatchObject( { actual: 1000 } );
		expect( programme.status( 'P.1.2' ) ).toMatchObject( { actual: 0 } );
		// the same progress again: the same edit; a value of the file is no edit
		expect( programme.review( '2027-01-06', { 'A.F.S': 0.5 } ).tasks[ 1 ] ).toEqual( row );
		expect( programme.review( '2027-01-06', { 'A.F.C': 0.6 } ).tasks[ 0 ]!.edited ).toBe( false );
		expect( reviewOf( programme, '2027-01-06', progress ) ).toMatchObject( { statusDate: '2027-01-06', today: '2027-01-06' } );

		expect( file.toString() ).toBe( before );
		expect( slab.TaskTime.Completion ).toBeNull();
		expect( plain( programme.review( '2027-01-06' ) ) ).toEqual( saved );
		expect( plain( readIfcProgramme( file ).review( '2027-01-06' ) ) ).toEqual( saved );

	} );

	it( 'writes the progress entered into the file', async () => {

		const { file, slab, roof } = await model();
		const programme = readIfcProgramme( file );
		expect( programme.writeProgress( { 'A.F.S': 0.5, 'A.R': 1, 'A.F.C': 0.6 } ) ).toBe( 2 );
		expect( slab.TaskTime ).toMatchObject( { Completion: 0.5, DataOrigin: 'MEASURED', ActualStart: '2027-01-11T07:00:00', ActualFinish: null } );
		expect( roof.TaskTime ).toMatchObject( { Completion: 1, ActualFinish: '2027-01-21T17:00:00' } );

		const reopened = readIfcProgramme( ifcopenshell.File.fromString( file.toString() ) );
		const data = reopened.review( '2027-01-06' );
		expect( data.tasks.map( ( t ) => [ t.id, t.measured, t.savedProgress, t.edited ] ) ).toEqual( [
			[ 'A.F.C', true, 0.6, false ],
			[ 'A.F.S', true, 0.5, false ],
			[ 'A.R', true, 1, false ],
		] );
		// the cost to date of the slab line (LOG_CostControl.ActualCost) follows the progress
		expect( data.cost?.rows.find( ( r ) => r.code === 'P.1.2' ) ).toMatchObject( { actual: 1000 } );
		// the reader has the values written
		expect( plain( programme.review( '2027-01-06' ) ) ).toEqual( plain( data ) );

	} );

} );
