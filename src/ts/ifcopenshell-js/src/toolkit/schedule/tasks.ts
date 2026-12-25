// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as api from '../../api/sequence/index.js';
import { ifc2datetime } from '../../util/date.js';
import { deriveCalendar, deriveDate, getAllNestedTasks, getLagTime, getNestedTasks, getParentTask, getRootTasks, getSequenceAssignment, getTaskInputs, getTaskOutputs, getTasksForProduct, getWorkDayDuration, getWorkDuration, getWorkScheduleTasks, isCalendarApplicable, isWorkingDay } from '../../util/sequence.js';
import { asText } from '../shared/values.js';

/** A day as 'YYYY-MM-DD'. */
export type Day = string;

/** How a task follows another one. */
export type SequenceType = 'FINISH_START' | 'START_START' | 'FINISH_FINISH' | 'START_FINISH';

/** A predecessor of a task: its GlobalId, the link type, and the lag in work days. */
export interface Link {
	task: string;
	type: SequenceType;
	lag: number;
}

/** A task as plain data. Dates are days; durations and float are work days. */
export interface TaskRow {
	id: string;
	name: string;
	identification: string;
	parent: string | null;
	depth: number;
	/** the GlobalIds of the nested tasks */
	children: string[];
	milestone: boolean;
	duration: number;
	start: Day | null;
	finish: Day | null;
	float: number | null;
	critical: boolean;
	actualStart: Day | null;
	actualFinish: Day | null;
	/** 0 to 1, as recorded */
	completion: number | null;
	predecessors: Link[];
	/** the GlobalIds of the products the task makes */
	outputs: string[];
}

/** Where a product or a task is on a day. */
export type BuildState = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';

// a day in microseconds, as util/date counts time
const DAY = 86_400_000_000;

/**
 * The work days of an IfcDuration, as util/sequence get_work_duration counts
 * them: 'P5D' is 5, and 'PT4H' is 0.5 with a work day of 8 hours. 0 when
 * there is no duration.
 *
 * @example
 * ```ts
 * import { workDays } from 'ifcopenshell/toolkit/schedule';
 *
 * console.log( workDays( 'P5D' ), workDays( 'PT4H' ) );   // 5 0.5
 * ```
 */
export function workDays( duration: unknown, workDay = 8 * 3_600_000_000 ): number {

	return daysOfWork( duration ? getWorkDuration( asText( duration ), 'WORKTIME', { workDay } ) ?? 0 : 0, workDay );

}

// util/sequence gives work as whole work days of 24 hours, plus hours
function daysOfWork( work: number, workDay: number ): number {

	const days = Math.floor( work / DAY );
	return days + ( work - days * DAY ) / workDay;

}

/** The day of an IfcDateTime or IfcDate, or null. @internal */
export const dayOf = ( value: unknown ): Day | null => asText( value ).slice( 0, 10 ) || null;

/**
 * `day` plus `count` calendar days; back when `count` is negative.
 *
 * @example
 * ```ts
 * import { addDays } from 'ifcopenshell/toolkit/schedule';
 *
 * console.log( addDays( '2027-01-30', 3 ) );   // '2027-02-02'
 * ```
 */
export const addDays = ( day: Day, count: number ): Day => String( ifc2datetime( day.slice( 0, 10 ) ).add( { days: count } ) );

/**
 * Whether `day` is worked in an IfcWorkCalendar, as util/sequence
 * count_working_days counts it: with no calendar, or on a day that the
 * calendar does not cover, every day is worked.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { isWorkedDay } from 'ifcopenshell/toolkit/schedule';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const calendar = ifc.byType( 'IfcWorkCalendar' )[ 0 ] ?? null;
 * console.log( isWorkedDay( calendar, '2027-01-16' ) );   // false with a Monday to Friday calendar
 * ```
 */
export function isWorkedDay( calendar: EntityInstance | null, day: Day ): boolean {

	const date = ifc2datetime( day.slice( 0, 10 ) );
	return ! calendar || ! isCalendarApplicable( date, calendar ) || isWorkingDay( date, calendar );

}

/**
 * The days worked from `first` to `last`, both included, in an
 * IfcWorkCalendar (isWorkedDay). Empty when `last` is before `first`.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { workedDays } from 'ifcopenshell/toolkit/schedule';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const calendar = ifc.byType( 'IfcWorkCalendar' )[ 0 ] ?? null;
 * console.log( workedDays( calendar, '2027-01-11', '2027-01-22' ).length );   // 10 with a Monday to Friday calendar
 * ```
 */
export function workedDays( calendar: EntityInstance | null, first: Day, last: Day ): Day[] {

	const days: Day[] = [];
	for ( let day = first.slice( 0, 10 ); day <= last.slice( 0, 10 ); day = addDays( day, 1 ) ) if ( isWorkedDay( calendar, day ) ) days.push( day );
	return days;

}

/**
 * Adds an IfcWorkCalendar that works the week days `weekdays` (ISO: 1 is
 * Monday, 7 is Sunday) and not the days `holidays`: one weekly working time,
 * and one exception time per holiday. Returns the calendar.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addWeeklyCalendar } from 'ifcopenshell/toolkit/schedule';
 * import { assignControl } from 'ifcopenshell/api/control';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const calendar = addWeeklyCalendar( ifc, { name: 'Site calendar', weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-12-27' ] } );
 * assignControl( ifc, calendar, ifc.byType( 'IfcTask' ) );   // the tasks work on it
 * ```
 */
export function addWeeklyCalendar( file: File, { name = 'Work calendar', weekdays, holidays = [] }: { name?: string, weekdays: number[], holidays?: Day[] } ): EntityInstance {

	const calendar = api.addWorkCalendar( file, { name } );
	api.editWorkCalendar( file, calendar, { PredefinedType: 'FIRSTSHIFT' } );
	const pattern = api.assignRecurrencePattern( file, api.addWorkTime( file, calendar, { timeType: 'WorkingTimes' } ), { recurrenceType: 'WEEKLY' } );
	api.editRecurrencePattern( file, pattern, { WeekdayComponent: weekdays } );
	for ( const holiday of holidays ) {

		const date = ifc2datetime( holiday );
		api.editWorkTime( file, api.addWorkTime( file, calendar, { timeType: 'ExceptionTimes' } ), { Start: date, Finish: date } );

	}

	return calendar;

}

/**
 * Where a task is on a day: by its actual dates once it has one, else by its
 * planned dates.
 *
 * @example
 * ```ts
 * import { taskState } from 'ifcopenshell/toolkit/schedule';
 *
 * const task = { start: '2027-01-04', finish: '2027-01-08', actualStart: null, actualFinish: null };
 * console.log( taskState( task, '2027-01-06' ) );   // 'IN_PROGRESS'
 * ```
 */
export function taskState( row: Pick<TaskRow, 'start' | 'finish' | 'actualStart' | 'actualFinish'>, on: Day ): BuildState {

	if ( row.actualStart || row.actualFinish ) {

		if ( row.actualFinish && row.actualFinish <= on ) return 'DONE';
		return row.actualStart && row.actualStart <= on ? 'IN_PROGRESS' : 'NOT_STARTED';

	}

	if ( row.finish && row.finish < on ) return 'DONE';
	return row.start && row.start <= on ? 'IN_PROGRESS' : 'NOT_STARTED';

}

/**
 * The share of a task that the plan has done by the end of `on`: the days
 * worked so far over the days worked in all, 0 to 1. With no calendar,
 * every day is worked.
 *
 * @example
 * ```ts
 * import { plannedShare } from 'ifcopenshell/toolkit/schedule';
 *
 * console.log( plannedShare( { start: '2027-01-04', finish: '2027-01-08' }, '2027-01-05' ) );   // 0.4
 * ```
 */
export function plannedShare( row: Pick<TaskRow, 'start' | 'finish'>, on: Day, calendar: EntityInstance | null = null ): number {

	if ( ! row.start || ! row.finish || on < row.start ) return 0;
	if ( on >= row.finish ) return 1;
	return workedDays( calendar, row.start, on ).length / Math.max( 1, workedDays( calendar, row.start, row.finish ).length );

}

/** A task as plain data. A task with nested tasks and no dates of its own spans the dates of its tasks (util/sequence derive_date). @internal */
export function taskRow( task: EntityInstance ): TaskRow {

	const time = task.TaskTime;
	const completion = time?.Completion;
	const parent = getParentTask( task );
	let depth = 0;
	for ( let item = parent; item; item = getParentTask( item ) ) depth ++;
	const start = dayOf( time?.ScheduleStart ) ?? dayOf( deriveDate( task, 'ScheduleStart', { isEarliest: true } ) );
	const finish = dayOf( time?.ScheduleFinish ) ?? dayOf( deriveDate( task, 'ScheduleFinish', { isLatest: true } ) );
	const nested = getAllNestedTasks( task );
	const workDay = getWorkDayDuration( task );
	const span = start && finish && nested.length && ! time?.ScheduleDuration ? workedDays( deriveCalendar( task ), start, finish ).length : null;
	return {
		id: task.GlobalId,
		name: asText( task.Name ),
		identification: asText( task.Identification ),
		parent: parent?.GlobalId ?? null,
		depth,
		children: getNestedTasks( task ).map( ( item ) => item.GlobalId ),
		milestone: Boolean( task.IsMilestone ),
		duration: span ?? workDays( time?.ScheduleDuration, workDay ),
		start,
		finish,
		float: time?.TotalFloat ? workDays( time.TotalFloat, workDay ) : null,
		critical: Boolean( time?.IsCritical ) || nested.some( ( item: EntityInstance ) => Boolean( item.TaskTime?.IsCritical ) ),
		actualStart: dayOf( time?.ActualStart ),
		actualFinish: dayOf( time?.ActualFinish ),
		completion: typeof completion === 'number' ? completion : null,
		predecessors: ( task.IsSuccessorFrom ?? [] ).map( ( rel: EntityInstance ) => ( {
			task: rel.RelatingProcess.GlobalId,
			type: ( rel.SequenceType ?? 'FINISH_START' ) as SequenceType,
			lag: rel.TimeLag ? daysOfWork( getLagTime( rel.TimeLag, task, rel.RelatingProcess ), workDay ) : 0,
		} ) ),
		outputs: [ ...getTaskOutputs( task ) ].map( ( product ) => product.GlobalId ),
	};

}

/**
 * The tasks of a work schedule as plain data, depth first: names, dates,
 * durations, float, links, progress and the products they make.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listTasks } from 'ifcopenshell/toolkit/schedule';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcWorkSchedule' )[ 0 ];
 * if ( schedule ) for ( const task of listTasks( schedule ) ) console.log( '  '.repeat( task.depth ), task.name, task.start, task.finish );
 * ```
 */
export const listTasks = ( schedule: EntityInstance ): TaskRow[] => getWorkScheduleTasks( schedule ).map( taskRow );

/**
 * The tasks that make a product, as plain data.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listProductTasks } from 'ifcopenshell/toolkit/schedule';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const column = ifc.byType( 'IfcColumn' )[ 0 ];
 * if ( column ) for ( const task of listProductTasks( column ) ) console.log( task.name, task.start );
 * ```
 */
export const listProductTasks = ( product: EntityInstance ): TaskRow[] => getTasksForProduct( product )[ 1 ].map( taskRow );

/**
 * The tasks of a work schedule that start the plan: the tasks with no
 * nested task and no predecessor. Give each one to
 * ifcopenshell.api.sequence cascade_schedule to move all the tasks that
 * follow, then call recalculate_schedule for the float and the critical
 * path.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { startTasks } from 'ifcopenshell/toolkit/schedule';
 * import * as api from 'ifcopenshell/api/sequence';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcWorkSchedule' )[ 0 ]!;
 * for ( const task of startTasks( schedule ) ) api.cascadeSchedule( ifc, task );
 * api.recalculateSchedule( ifc, schedule );
 * ```
 */
export const startTasks = ( schedule: EntityInstance ): EntityInstance[] => getWorkScheduleTasks( schedule ).filter( ( task: EntityInstance ) => ! task.IsNestedBy?.length && ! getSequenceAssignment( task, { sequence: 'predecessor' } ).length );

/**
 * The products that the tasks of a work schedule make or use, as
 * bonsai.tool.Sequence get_work_schedule_products gives them.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { workScheduleProducts } from 'ifcopenshell/toolkit/schedule';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcWorkSchedule' )[ 0 ];
 * if ( schedule ) console.log( workScheduleProducts( schedule ).length );
 * ```
 */
export const workScheduleProducts = ( schedule: EntityInstance ): EntityInstance[] => getRootTasks( schedule ).flatMap( ( task ) => [ ...getTaskInputs( task, { isRecursive: true } ), ...getTaskOutputs( task, { isRecursive: true } ) ] );

/**
 * The state on a day of each product that a task of the schedule makes, by
 * GlobalId: done when all its tasks are done, not started when none started.
 * Use it to colour a 4D view.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { productStates } from 'ifcopenshell/toolkit/schedule';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcWorkSchedule' )[ 0 ];
 * if ( schedule ) console.log( productStates( schedule, '2027-02-01' ) );   // { '2O2Fr$t4X7Zf8NOew3FLOH': 'DONE', … }
 * ```
 */
export function productStates( schedule: EntityInstance, on: Day ): Record<string, BuildState> {

	const states: Record<string, BuildState[]> = {};
	for ( const row of listTasks( schedule ) ) for ( const id of row.outputs ) ( states[ id ] ??= [] ).push( taskState( row, on ) );
	return Object.fromEntries( Object.entries( states ).map( ( [ id, list ] ) => [ id, list.every( ( state ) => state === 'DONE' ) ? 'DONE' : list.every( ( state ) => state === 'NOT_STARTED' ) ? 'NOT_STARTED' : 'IN_PROGRESS' ] ) );

}
