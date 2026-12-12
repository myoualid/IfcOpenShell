// This file was generated with the assistance of an AI coding tool.
//
// The review window of the review app, without a DOM: the grouping of the
// task list and of the Gantt PDF, the code of the root row, the classes that
// light the rows linked to a selection, and the prefs and the currency in the
// context (one undo step each, undo puts them back).

import { attachUndo, createContext, undo } from '@aeco-dev/bonsaiweb';
import type { File } from '@aeco-dev/ifcopenshell';
import { beforeAll, describe, expect, it } from 'vitest';
import { addCostItem, addCostSchedule, addTask, addValues, addWorkSchedule, assignCostItem, cascade, linkTasks } from '../../apps/construction/src/index.js';
import { editReview, reviewData } from '../../apps/review/src/plugin.js';
import { readIfcProgramme } from '../../apps/review/src/programme/programme.js';
import { reviewOf } from '../../apps/review/src/programme/review.js';
import type { Review } from '../../apps/review/src/programme/types.js';
import { amount, shortTitle, titleOf } from '../../apps/review/src/ui/review/format.js';
import { ganttRows, groupKeys, groupMode, groupModes, rootCode } from '../../apps/review/src/ui/review/group.js';
import { fxOf, moneyNow, prefsOf, setPrefs, stateClass } from '../../apps/review/src/ui/review/state.js';
import { blankIfc } from '../../src/ifc/file.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

// a block with a phase of two tasks and one task of its own, each on a cost line
async function model(): Promise<File> {

	const file = await blankIfc();
	const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-04' } );
	const task = ( options: Parameters<typeof addTask>[ 1 ], id: string ) => {

		const made = addTask( file, options );
		made.Identification = id;
		return made;

	};

	const project = task( { schedule: plan, name: 'Project' }, 'P' );
	const block = task( { parent: project, name: 'Block A' }, 'P.A' );
	const frame = task( { parent: block, name: 'Frame' }, 'P.A.F' );
	const columns = task( { parent: frame, name: 'Columns', duration: 5 }, 'P.A.F.C' );
	const slab = task( { parent: frame, name: 'Slab', duration: 5 }, 'P.A.F.S' );
	const roof = task( { parent: block, name: 'Roof', duration: 3 }, 'P.A.R' );
	linkTasks( file, columns, slab );
	linkTasks( file, slab, roof );
	cascade( file, plan );

	const budget = addCostSchedule( file, { name: 'Budget' } );
	const top = addCostItem( file, { schedule: budget, name: 'Project', identification: 'C' } );
	const line = ( name: string, identification: string, value: number, tasks: typeof columns[] ) => {

		const item = addCostItem( file, { parent: top, name, identification } );
		addValues( file, item, [ { value } ] );
		assignCostItem( file, item, tasks );

	};

	line( 'Columns', 'C.1', 1000, [ columns ] );
	line( 'Slab', 'C.2', 2000, [ slab ] );
	line( 'Roof', 'C.3', 600, [ roof ] );
	return file;

}

describe( 'review window', () => {

	let review: Review;
	beforeAll( async () => {

		review = reviewOf( readIfcProgramme( await model() ), '2027-01-06', {} );

	} );

	it( 'groups the tasks and the rows of the Gantt PDF', () => {

		const modes = groupModes( review, null );
		expect( modes.map( ( m ) => m.id ) ).toEqual( [ 'programme', 'ifc' ] );
		expect( groupMode( review, null, 'nothing' ).id ).toBe( 'programme' );
		const project = groupModes( review, [ { label: 'Block', parts: [ 1 ] } ] );
		expect( project.at( - 1 ) ).toMatchObject( { id: 'code:1', label: 'Block', none: 'Other' } );

		const slab = review.tasks.find( ( t ) => t.id === 'P.A.F.S' )!;
		expect( groupKeys( slab, modes[ 0 ]! ) ).toEqual( [ `b:${ slab.block }`, `p:${ slab.block }|${ slab.phase }`, `k:${ slab.block }|${ slab.phase }|${ slab.workPackage }` ] );

		// the root row has the code of the root of the cost plan
		expect( rootCode( review ) ).toBe( 'C' );
		const rows = ganttRows( review, modes[ 0 ]!, 'Construction' );
		expect( rows[ 0 ] ).toMatchObject( { kind: 'sum', level: 0, name: 'Construction', code: 'C' } );
		expect( rows.filter( ( r ) => r.kind === 'task' ).map( ( r ) => r.kind === 'task' && r.task.id ) ).toEqual( [ 'P.A.F.C', 'P.A.F.S', 'P.A.R' ] );
		// with no cost plan: the first part that all the task codes share
		expect( rootCode( { ...review, cost: null } ) ).toBe( 'P' );

	} );

	it( 'lights the rows linked to a selection', () => {

		const links = review.links( 'task:P.A.F.S' );
		expect( stateClass( 'task:P.A.F.S', 'task:P.A.F.S', links ) ).toBe( ' is-selected' );
		expect( stateClass( 'cost:C.2', 'task:P.A.F.S', links ) ).toBe( ' is-linked' );
		expect( stateClass( 'task:P.A.F.C', 'task:P.A.F.S', links ) ).toBe( ' is-logic' );
		expect( stateClass( 'cost:C.3', 'task:P.A.F.S', links ) ).toBe( ' is-other' );
		expect( stateClass( 'cost:C.3', null, null ) ).toBe( '' );

	} );

	it( 'keeps the prefs and the currency in the context: one undo step each', () => {

		const context = createContext();
		attachUndo( context );
		expect( prefsOf( context ) ).toEqual( {} );
		setPrefs( context, { theme: 'day', hiddenCols: [ 'float' ] } );
		expect( reviewData( context ).prefs ).toEqual( { theme: 'day', hiddenCols: [ 'float' ] } );
		setPrefs( context, { side: 320 } );
		setPrefs( context, { side: undefined } );
		expect( reviewData( context ).prefs ).toEqual( { theme: 'day', hiddenCols: [ 'float' ] } );
		undo( context );
		expect( prefsOf( context ).side ).toBe( 320 );
		undo( context );
		undo( context );
		expect( prefsOf( context ) ).toEqual( {} );

		// a value of a wrong type is not a pref
		setPrefs( context, { theme: 'blue', unit: 'k' } );
		expect( prefsOf( context ) ).toEqual( { unit: 'k' } );

		// the money comes from the context: the currency of the model, the one shown, the unit
		const programme = { currency: 'EUR' } as Parameters<typeof moneyNow>[ 1 ];
		expect( fxOf( context, { USD: 1.1 } ) ).toEqual( { code: null, rates: { USD: 1.1 } } );
		expect( amount( moneyNow( context, programme, { USD: 1.1 } ), 12000 ) ).toBe( '€12k' );
		editReview( context, { fx: { code: 'USD', rates: { USD: 1.5 } } } );
		expect( amount( moneyNow( context, programme, { USD: 1.1 } ), 12000 ) ).toBe( '$18k' );
		undo( context );
		expect( moneyNow( context, programme, { USD: 1.1 } ).display ).toBeNull();

	} );

	it( 'shows the title of the project', () => {

		expect( titleOf( undefined ) ).toBe( 'Project review' );
		expect( titleOf( 'AB Tower' ) ).toBe( 'AB Tower' );
		expect( shortTitle( 'AB Tower' ) ).toBe( 'AB' );
		expect( shortTitle( 'Project review' ) ).toBe( 'PR' );

	} );

} );
