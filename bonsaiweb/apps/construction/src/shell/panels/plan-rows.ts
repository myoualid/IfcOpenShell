// This file was generated with the assistance of an AI coding tool.
//
// What the planning panels show, as the rows of the gui widgets: the task
// tree of a work schedule (schedule), the item tree of a cost schedule
// (costs), the load of each resource week by week (loads), and the cash
// flow. Each one reads the IFC file with the construction functions.

import { liveFile } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import type { CashFlow, CostLine, LoadSection, ScheduleLink, ScheduleTask } from '@aeco-dev/bonsaiweb/gui';
import { WEEKDAYS, addDays, calendarOf, isWorkday } from '../../construction/calendar.js';
import { cashFlow, costRows } from '../../construction/costing.js';
import { taskRows } from '../../construction/planning.js';
import type { TaskRow } from '../../construction/planning.js';
import { resourceRows } from '../../construction/resources.js';
import type { Day } from '../../construction/ifc.js';

const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];

/** An amount as text: 4,120. */
export const money = ( value: number ): string => Math.round( value ).toLocaleString( 'en-GB' );

/** The symbol of the currency of the file (its IfcMonetaryUnit), or ''. */
export function currencyOf( file: File ): string {

	const code = String( file.byType( 'IfcMonetaryUnit' )[ 0 ]?.Currency ?? '' );
	return ( { GBP: '£', EUR: '€', USD: '$', GHS: 'GH₵' } as Record<string, string> )[ code ] ?? ( code ? `${ code } ` : '' );

}

/** The cost of each task: the totals of the cost items that control it, shared between their tasks. */
function taskCosts( file: File ): Map<string, number> {

	const costs = new Map<string, number>();
	for ( const schedule of file.byType( 'IfcCostSchedule' ) ) {

		for ( const row of costRows( schedule ) ) {

			if ( ! row.tasks.length || row.values.length === 0 ) continue;
			for ( const task of row.tasks ) costs.set( task, ( costs.get( task ) ?? 0 ) + row.total / row.tasks.length );

		}

	}

	return costs;

}

/** The tasks of a work schedule as a tree, and the links between them. */
export function scheduleOf( file: File, workSchedule: EntityInstance ): { tasks: ScheduleTask[], links: ScheduleLink[], rows: TaskRow[] } {

	const rows = taskRows( workSchedule );
	const costs = taskCosts( file );
	const byId = new Map<string, ScheduleTask>();
	for ( const row of rows ) {

		const cost = costs.get( row.id );
		byId.set( row.id, {
			key: row.id,
			name: row.name || row.identification || 'Task',
			code: row.identification,
			start: row.actualStart ?? row.start,
			finish: row.actualFinish ?? row.finish,
			// the planned dates are the baseline once the task has actual dates
			baselineStart: row.actualStart || row.actualFinish ? row.start : null,
			baselineFinish: row.actualStart || row.actualFinish ? row.finish : null,
			duration: row.duration,
			float: row.float,
			critical: row.critical,
			completion: row.completion ?? ( row.actualFinish ? 1 : 0 ),
			milestone: row.milestone,
			amount: cost ? money( cost ) : undefined,
			children: [],
		} );

	}

	const roots: ScheduleTask[] = [];
	for ( const row of rows ) {

		const task = byId.get( row.id )!;
		const parent = row.parent ? byId.get( row.parent ) : undefined;
		if ( parent ) parent.children!.push( task );
		else roots.push( task );

	}

	const links = rows.flatMap( ( row ) => row.predecessors.map( ( link ) => ( { from: link.task, to: row.id, type: link.type } ) ) );
	return { tasks: roots, links, rows };

}

/** The items of a cost schedule as a tree, with the budget of each one. */
export function costLinesOf( costSchedule: EntityInstance ): { lines: CostLine[], total: number } {

	const rows = costRows( costSchedule );
	const byId = new Map<string, CostLine>();
	for ( const row of rows ) {

		byId.set( row.id, {
			key: row.id,
			code: row.identification || '·',
			name: row.name,
			amounts: { quantity: row.quantity?.value ?? null, rate: row.rate || null, budget: row.total },
			tags: row.tasks.length ? [ 'task' ] : [],
			children: [],
		} );

	}

	const lines: CostLine[] = [];
	for ( const row of rows ) {

		const line = byId.get( row.id )!;
		const parent = row.parent ? byId.get( row.parent ) : undefined;
		if ( parent ) parent.children!.push( line );
		else lines.push( line );

	}

	return { lines, total: lines.reduce( ( sum, line ) => sum + ( line.amounts.budget ?? 0 ), 0 ) };

}

/** The cash flow of a cost schedule, month by month, for cashFlowChart. */
export function cashFlowOf( file: File, costSchedule: EntityInstance ): CashFlow {

	const rows = cashFlow( costSchedule ).map( ( row ) => ( {
		key: row.month,
		label: `${ MONTHS[ Number( row.month.slice( 5, 7 ) ) - 1 ] } ${ row.month.slice( 2, 4 ) }`,
		works: row.planned,
		contingency: 0,
		total: row.planned,
		cumulative: row.cumulative,
	} ) );
	return { currency: currencyOf( file ), total: rows.at( - 1 )?.cumulative ?? 0, rows };

}

/** The Mondays from the week of `first` to the week of `last`. */
export function weeksOf( first: Day, last: Day ): Day[] {

	const start = Date.parse( `${ first }T00:00:00Z` );
	const monday = start - ( ( new Date( start ).getUTCDay() + 6 ) % 7 ) * 86400000;
	const weeks: Day[] = [];
	for ( let ms = monday; ms <= Date.parse( `${ last }T00:00:00Z` ); ms += 7 * 86400000 ) weeks.push( new Date( ms ).toISOString().slice( 0, 10 ) );
	return weeks;

}

const SECTION: Record<string, string> = {
	IfcCrewResource: 'Crews · hours a week',
	IfcLaborResource: 'Labour · hours a week',
	IfcConstructionEquipmentResource: 'Equipment · hours a week',
	IfcSubContractResource: 'Subcontracts · hours a week',
	IfcConstructionMaterialResource: 'Materials · quantity a week',
	IfcConstructionProductResource: 'Products · quantity a week',
};

/**
 * The load of each resource, week by week: its work (or its base quantity,
 * for a material) spread over the work days of its tasks.
 */
export function loadsOf( file: File, tasks: TaskRow[], weeks: Day[] ): LoadSection[] {

	const byId = new Map( tasks.map( ( task ) => [ task.id, task ] ) );
	const calendar = tasks[ 0 ] ? calendarOf( file.byGuid( tasks[ 0 ].id ) ) : WEEKDAYS;
	const weekOf = ( day: Day ) => Math.floor( ( Date.parse( `${ day }T00:00:00Z` ) - Date.parse( `${ weeks[ 0 ] }T00:00:00Z` ) ) / ( 7 * 86400000 ) );
	const sections = new Map<string, LoadSection>();
	for ( const row of resourceRows( file ) ) {

		const own = row.tasks.map( ( id ) => byId.get( id ) ).filter( ( task ): task is TaskRow => Boolean( task?.start && task.finish ) );
		if ( ! own.length ) continue;
		const material = row.ifcClass === 'IfcConstructionMaterialResource' || row.ifcClass === 'IfcConstructionProductResource';
		const amount = material ? row.quantity?.value ?? 0 : row.hours ?? own.reduce( ( sum, task ) => sum + task.duration * 8, 0 );
		const days = own.flatMap( ( task ) => {

			const list: Day[] = [];
			for ( let day = task.start!; day <= task.finish!; day = addDays( day, 1 ) ) if ( isWorkday( calendar, day ) ) list.push( day );
			return list;

		} );
		const load = weeks.map( () => 0 );
		for ( const day of days ) {

			const week = weekOf( day );
			if ( week >= 0 && week < load.length ) load[ week ]! += amount / days.length;

		}

		const title = SECTION[ row.ifcClass ] ?? row.ifcClass;
		const section = sections.get( title ) ?? sections.set( title, { title, rows: [] } ).get( title )!;
		section.rows.push( {
			key: row.id,
			name: row.name,
			meta: `${ own.length } task${ own.length > 1 ? 's' : '' } · ${ Math.round( amount ).toLocaleString( 'en-GB' ) } ${ material ? row.quantity?.ifcClass.replace( 'IfcQuantity', '' ).toLowerCase() ?? '' : 'h' } · ${ money( row.cost ) }`,
			load,
			unit: material ? '' : 'h',
		} );

	}

	return [ ...sections.values() ];

}

/** The first live file with a work schedule or a cost schedule, and its model. */
export function planFile( context: Context ): { modelId: string, file: File } | null {

	for ( const model of context.models ) {

		const file = model.live ? liveFile( context, model.id ) : null;
		if ( file && ( file.byType( 'IfcWorkSchedule' ).length || file.byType( 'IfcCostSchedule' ).length ) ) return { modelId: model.id, file };

	}

	return null;

}

/** Changes when a model opens or closes its live file, or when its IFC file is edited: the panels draw again. */
export const liveRevision = ( context: Context ): string => context.models.map( ( model ) => `${ model.id }:${ model.live }:${ model.revision }` ).join( '|' );
