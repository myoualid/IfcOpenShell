// This file was generated with the assistance of an AI coding tool.
//
// Planning (4D): work schedules, their task tree, the links between tasks,
// the products each task makes, and progress. Entities are made with
// ifcopenshell/api/sequence and read with util/sequence.
//
// What the JS port of ifcopenshell cannot do yet is here: every api
// function that writes a date or a duration (add_work_schedule,
// edit_task_time, assign_lag_time) calls datetime2ifc, which is not
// transpiled; assign_sequence, cascade_schedule and recalculate_schedule
// need util/sequence date maths and networkx. So the dates are written as
// text, IfcRelSequence is made directly, and `schedule` is the critical path
// method.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { addTask as apiAddTask, addTaskTime, assignProduct, editTask } from '@aeco-dev/ifcopenshell/api/sequence';
import { getNestedTasks, getParentTask, getRootTasks, getTaskOutputs, getTasksForProduct, getWorkScheduleTasks } from '@aeco-dev/ifcopenshell/util/sequence';
import { WEEKDAYS, calendarOf, workdayIndex, workdaysBetween } from './calendar.js';
import type { Calendar } from './calendar.js';
import { dayDuration, durationDays, text } from './ifc.js';
import type { Day } from './ifc.js';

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

/** What the critical path method gives for one task. */
export interface Timing {
	start: Day;
	finish: Day;
	lateStart: Day;
	lateFinish: Day;
	float: number;
	critical: boolean;
}

/** Where a product or a task is on a day. */
export type BuildState = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';

const day = ( value: unknown ): Day | null => text( value ).slice( 0, 10 ) || null;
const dateTime = ( value: Day, time: string ) => `${ value }T${ time }`;

// the task time of a task, made when it has none
const taskTime = ( file: File, task: EntityInstance ): EntityInstance => task.TaskTime ?? addTaskTime( file, task );

/** A work schedule that starts on `start`. */
export function addWorkSchedule( file: File, { name, start, predefinedType = 'PLANNED' }: { name: string; start: Day; predefinedType?: string } ): EntityInstance {

	const schedule = createEntity( file, { ifcClass: 'IfcWorkSchedule', name, predefinedType } );
	schedule.CreationDate = new Date().toISOString().slice( 0, 19 );
	schedule.StartTime = dateTime( start, '08:00:00' );
	return schedule;

}

/**
 * A task: a root task of `schedule`, or a task nested in `parent`
 * (api/sequence add_task, which numbers a nested task after its parent).
 * It has an IfcTaskTime with its duration in work days.
 */
export function addTask( file: File, { schedule, parent, name, identification, duration = 0, milestone = false }: {
	schedule?: EntityInstance;
	parent?: EntityInstance;
	name: string;
	identification?: string;
	duration?: number;
	milestone?: boolean;
} ): EntityInstance {

	if ( ! schedule && ! parent ) throw new Error( 'A task needs a schedule or a parent task' );
	const task = apiAddTask( file, { workSchedule: parent ? null : schedule, parentTask: parent ?? null, name, identification, predefinedType: 'CONSTRUCTION' } );
	editTask( file, task, { IsMilestone: milestone } );
	setDuration( file, task, milestone ? 0 : duration );
	return task;

}

/** Sets the duration of a task, in work days. */
export function setDuration( file: File, task: EntityInstance, days: number ): void {

	const time = taskTime( file, task );
	time.DurationType = 'WORKTIME';
	time.ScheduleDuration = dayDuration( days );

}

/** `successor` follows `predecessor`, with a lag in work days. */
export function linkTasks( file: File, predecessor: EntityInstance, successor: EntityInstance, { type = 'FINISH_START', lag = 0 }: { type?: SequenceType; lag?: number } = {} ): EntityInstance {

	const rel = createEntity( file, { ifcClass: 'IfcRelSequence' } );
	rel.RelatingProcess = predecessor;
	rel.RelatedProcess = successor;
	rel.SequenceType = type;
	if ( lag ) rel.TimeLag = file.create( 'IfcLagTime', { LagValue: file.create( 'IfcDuration', [ dayDuration( lag ) ] ), DurationType: 'WORKTIME' } );
	return rel;

}

/** The task makes these products. */
export function assignOutputs( file: File, task: EntityInstance, products: EntityInstance[] ): void {

	for ( const product of products ) assignProduct( file, product, task );

}

/** The root tasks of a work schedule. */
export const rootTasks = ( schedule: EntityInstance ): EntityInstance[] => getRootTasks( schedule );

/** Each task of a work schedule, depth first. */
export const tasksOf = ( schedule: EntityInstance ): EntityInstance[] => getWorkScheduleTasks( schedule );

/** A task as plain data. */
export function taskRow( task: EntityInstance ): TaskRow {

	const time = task.TaskTime;
	const completion = time?.Completion;
	const parent = getParentTask( task );
	let depth = 0;
	for ( let item = parent; item; item = getParentTask( item ) ) depth ++;
	return {
		id: task.GlobalId,
		name: text( task.Name ),
		identification: text( task.Identification ),
		parent: parent?.GlobalId ?? null,
		depth,
		children: getNestedTasks( task ).map( ( item ) => item.GlobalId ),
		milestone: Boolean( task.IsMilestone ),
		duration: durationDays( time?.ScheduleDuration ),
		start: day( time?.ScheduleStart ),
		finish: day( time?.ScheduleFinish ),
		float: time?.TotalFloat ? durationDays( time.TotalFloat ) : null,
		critical: Boolean( time?.IsCritical ),
		actualStart: day( time?.ActualStart ),
		actualFinish: day( time?.ActualFinish ),
		completion: typeof completion === 'number' ? completion : null,
		predecessors: ( task.IsSuccessorFrom ?? [] ).map( ( rel: EntityInstance ) => ( {
			task: rel.RelatingProcess.GlobalId,
			type: ( rel.SequenceType ?? 'FINISH_START' ) as SequenceType,
			lag: durationDays( rel.TimeLag?.LagValue?.wrappedValue ),
		} ) ),
		outputs: [ ...getTaskOutputs( task ) ].map( ( product ) => product.GlobalId ),
	};

}

/** The tasks of a work schedule as plain data, depth first. */
export const taskRows = ( schedule: EntityInstance ) => tasksOf( schedule ).map( taskRow );

/**
 * The critical path method on plain tasks: the earliest dates from the links
 * and the actual dates, then the latest dates back from the end, the float,
 * and the critical tasks. Durations and lags are work days of `calendar`;
 * tasks start at `start` at the earliest. A task with both actual dates lasts
 * from one to the other. A loop of links throws.
 */
export function schedule( tasks: Pick<TaskRow, 'id' | 'duration' | 'predecessors' | 'actualStart' | 'actualFinish'>[], calendar: Calendar, start: Day ): Map<string, Timing> {

	const days = workdayIndex( calendar, start );
	const byId = new Map( tasks.map( ( task ) => [ task.id, task ] ) );
	const spans = new Map( tasks.map( ( task ) => [ task.id, task.actualStart && task.actualFinish ? Math.max( 0, days.indexOf( task.actualFinish ) + 1 - days.indexOf( task.actualStart ) ) : Math.ceil( task.duration ) ] ) );
	const length = ( id: string ) => spans.get( id )!;
	const links = tasks.flatMap( ( task ) => task.predecessors.filter( ( link ) => byId.has( link.task ) ).map( ( link ) => ( { ...link, from: link.task, to: task.id } ) ) );

	// order: each task after its predecessors
	const waiting = new Map( tasks.map( ( task ) => [ task.id, 0 ] ) );
	for ( const link of links ) waiting.set( link.to, waiting.get( link.to )! + 1 );
	const order = tasks.filter( ( task ) => waiting.get( task.id ) === 0 ).map( ( task ) => task.id );
	for ( let index = 0; index < order.length; index ++ ) {

		for ( const link of links ) {

			if ( link.from !== order[ index ] ) continue;
			waiting.set( link.to, waiting.get( link.to )! - 1 );
			if ( waiting.get( link.to ) === 0 ) order.push( link.to );

		}

	}

	if ( order.length < tasks.length ) throw new Error( `The links make a loop: ${ tasks.filter( ( task ) => waiting.get( task.id )! > 0 ).map( ( task ) => task.id ).join( ', ' ) }` );

	// forward: the earliest start of each task, by work-day index; its end is start + length
	const early = new Map<string, number>();
	for ( const id of order ) {

		const task = byId.get( id )!;
		let first = 0;
		for ( const link of links.filter( ( item ) => item.to === id ) ) {

			const from = early.get( link.from )!;
			const fromEnd = from + length( link.from );
			first = Math.max( first, {
				FINISH_START: fromEnd + link.lag,
				START_START: from + link.lag,
				FINISH_FINISH: fromEnd + link.lag - length( id ),
				START_FINISH: from + link.lag - length( id ),
			}[ link.type ] );

		}

		if ( task.actualStart ) first = days.indexOf( task.actualStart );
		else if ( task.actualFinish ) first = days.indexOf( task.actualFinish ) + 1 - length( id );
		early.set( id, Math.max( 0, first ) );

	}

	// backward: the latest end of each task
	const end = Math.max( 0, ...order.map( ( id ) => early.get( id )! + length( id ) ) );
	const late = new Map<string, number>();
	for ( const id of [ ...order ].reverse() ) {

		let last = end;
		for ( const link of links.filter( ( item ) => item.from === id ) ) {

			const toEnd = late.get( link.to )!;
			const toStart = toEnd - length( link.to );
			last = Math.min( last, {
				FINISH_START: toStart - link.lag,
				START_START: toStart - link.lag + length( id ),
				FINISH_FINISH: toEnd - link.lag,
				START_FINISH: toEnd - link.lag + length( id ),
			}[ link.type ] );

		}

		late.set( id, last );

	}

	const finishDay = ( first: number, id: string ) => days.at( first + Math.max( 0, length( id ) - 1 ) );
	return new Map( order.map( ( id ) => {

		const first = early.get( id )!;
		const lateFirst = late.get( id )! - length( id );
		const float = lateFirst - first;
		return [ id, { start: days.at( first ), finish: finishDay( first, id ), lateStart: days.at( lateFirst ), lateFinish: finishDay( lateFirst, id ), float, critical: float <= 0 } ];

	} ) );

}

/**
 * Calculates the dates of a work schedule and writes them to each
 * IfcTaskTime: the leaf tasks by the critical path method, each parent from
 * the first start to the last finish of its children. Links to a parent task
 * have no effect. The calendar is the one of the first task. Gives the tasks
 * as plain data.
 */
export function cascade( file: File, workSchedule: EntityInstance ): TaskRow[] {

	const tasks = tasksOf( workSchedule );
	const calendar = tasks[ 0 ] ? calendarOf( tasks[ 0 ] ) : WEEKDAYS;
	const timings = schedule( tasks.map( taskRow ).filter( ( row ) => ! row.children.length ), calendar, text( workSchedule.StartTime ).slice( 0, 10 ) );

	type Dates = Omit<Timing, 'lateStart' | 'lateFinish'> & Partial<Timing>;
	const write = ( task: EntityInstance, timing: Dates, duration?: number ) => {

		const time = taskTime( file, task );
		time.ScheduleStart = time.EarlyStart = dateTime( timing.start, '08:00:00' );
		time.ScheduleFinish = time.EarlyFinish = dateTime( timing.finish, '17:00:00' );
		if ( timing.lateStart ) time.LateStart = dateTime( timing.lateStart, '08:00:00' );
		if ( timing.lateFinish ) time.LateFinish = dateTime( timing.lateFinish, '17:00:00' );
		time.TotalFloat = dayDuration( timing.float );
		time.IsCritical = timing.critical;
		if ( duration !== undefined ) time.ScheduleDuration = dayDuration( duration );

	};

	// children first, so that each parent reads their dates
	const timed = new Map<string, Dates>( timings );
	for ( const task of [ ...tasks ].reverse() ) {

		const kids = getNestedTasks( task ).map( ( item ) => timed.get( item.GlobalId ) ).filter( ( item ) => item !== undefined );
		if ( ! kids.length ) {

			const timing = timings.get( task.GlobalId );
			if ( timing ) write( task, timing );
			continue;

		}

		const start = kids.map( ( kid ) => kid.start ).sort()[ 0 ]!;
		const finish = kids.map( ( kid ) => kid.finish ).sort().at( - 1 )!;
		const summary = { start, finish, float: Math.min( ...kids.map( ( kid ) => kid.float ) ), critical: kids.some( ( kid ) => kid.critical ) };
		timed.set( task.GlobalId, summary );
		write( task, summary, workdaysBetween( calendar, start, finish ) );

	}

	return tasks.map( taskRow );

}

/**
 * Records progress on a task: its actual dates, its completion (0 to 1) and
 * the day it was measured. Sets the Status of the task.
 */
export function recordProgress( file: File, task: EntityInstance, { actualStart, actualFinish, completion, statusDate }: { actualStart?: Day; actualFinish?: Day; completion?: number; statusDate?: Day } ): void {

	const time = taskTime( file, task );
	if ( actualStart ) time.ActualStart = dateTime( actualStart, '08:00:00' );
	if ( actualFinish ) time.ActualFinish = dateTime( actualFinish, '17:00:00' );
	if ( actualFinish ) time.Completion = 1;
	else if ( completion !== undefined ) time.Completion = completion;
	if ( statusDate ) time.StatusTime = dateTime( statusDate, '17:00:00' );
	time.DataOrigin = 'MEASURED';
	editTask( file, task, { Status: time.ActualFinish ? 'COMPLETED' : time.ActualStart ? 'STARTED' : 'NOT STARTED' } );

}

/**
 * Where a task is on a day: by its actual dates once it has one, else by its
 * planned dates.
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
 * The state on a day of each product a task of the schedule makes, by
 * GlobalId: done when all its tasks are done, not started when none started.
 */
export function productStates( workSchedule: EntityInstance, on: Day ): Record<string, BuildState> {

	const states: Record<string, BuildState[]> = {};
	for ( const row of taskRows( workSchedule ) ) for ( const id of row.outputs ) ( states[ id ] ??= [] ).push( taskState( row, on ) );
	return Object.fromEntries( Object.entries( states ).map( ( [ id, list ] ) => [ id, list.every( ( state ) => state === 'DONE' ) ? 'DONE' : list.every( ( state ) => state === 'NOT_STARTED' ) ? 'NOT_STARTED' : 'IN_PROGRESS' ] ) );

}

/** The tasks that make a product, as plain data. */
export const productTasks = ( product: EntityInstance ) => getTasksForProduct( product )[ 1 ].map( taskRow );

/**
 * The share of a task that the plan has done by the end of `on`: work days
 * passed over its duration, 0 to 1.
 */
export function plannedShare( row: Pick<TaskRow, 'start' | 'finish'>, on: Day, calendar: Calendar = WEEKDAYS ): number {

	if ( ! row.start || ! row.finish || on < row.start ) return 0;
	if ( on >= row.finish ) return 1;
	return workdaysBetween( calendar, row.start, on ) / Math.max( 1, workdaysBetween( calendar, row.start, row.finish ) );

}
