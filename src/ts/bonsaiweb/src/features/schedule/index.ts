// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import { assignControl } from 'ifcopenshell/api/control';
import { addTask, addTaskTime, addWorkSchedule, assignProduct, assignSequence, cascadeSchedule, editTask, editTaskTime, recalculateSchedule, removeTask } from 'ifcopenshell/api/sequence';
import { addWeeklyCalendar, listTasks, productStates, type TaskRow } from 'ifcopenshell/toolkit/schedule';
import type { App, Feature } from '../../core/feature.js';
import { maybe, number, text, texts } from '../../core/input.js';
import { remember } from '../../core/session.js';
import { signal } from '../../core/signal.js';
import { get, selectedElements } from '../../model/find.js';
import { bring } from '../../model/links.js';
import { shapedElements } from '../../model/shapes.js';

const stateOf = remember( () => ( { current: signal( '' ), day: signal( '' ) } ) );
const rowsOf = ( file: File ) => file.byType( 'IfcWorkSchedule' ).flatMap( listTasks );
const DAY = 86_400_000;
const time = ( day: string | null ) => Date.parse( day ?? '' );
const dayAt = ( value: number ) => new Date( value ).toISOString().slice( 0, 10 );
const short = ( value: number ) => new Date( value ).toLocaleDateString( undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' } );

/** Writes the start and the days of a task, moves the ones after it, and finds the critical path. */
function plan( file: File, task: EntityInstance, start: string | undefined, days: number | undefined ): void {

	editTaskTime( file, task.TaskTime ?? addTaskTime( file, task ), { ...start && { ScheduleStart: start }, ...days !== undefined && { ScheduleDuration: `P${ days }D`, DurationType: 'WORKTIME' } } );
	cascadeSchedule( file, task );
	for ( const schedule of file.byType( 'IfcWorkSchedule' ) ) if ( listTasks( schedule ).some( ( { id } ) => id === task.GlobalId ) ) recalculateSchedule( file, schedule );

}

/** Shows the model as it is on a day: what has not started is hidden, and what is being built has a colour. */
function showDay( { session, sessions, host, colours }: App, day: string ): void {

	stateOf( session ).day.value = day;
	if ( ! day ) {

		colours.value = new Map();
		return host.only( null );

	}

	const states = Object.assign( {}, ...session.file.byType( 'IfcWorkSchedule' ).map( ( schedule ) => productStates( schedule, day ) ) ) as ReturnType<typeof productStates>;
	const ids = [ ...sessions.value.values() ].flatMap( ( { file } ) => shapedElements( file ) );
	colours.value = new Map( ids.filter( ( id ) => states[ id ] === 'IN_PROGRESS' ).map( ( id ) => [ id, '#ff9f0a' ] ) );
	host.only( ids.filter( ( id ) => states[ id ] !== 'NOT_STARTED' ) );

}

const span = ( rows: readonly TaskRow[] ) => {

	const times = rows.flatMap( ( { start, finish } ) => [ time( start ), time( finish ) ] ).filter( Number.isFinite );
	const from = Math.min( ...times );
	return { from, days: Math.round( ( Math.max( ...times ) - from ) / DAY ) + 1 };

};

export const schedule: Feature = {
	actions: [ {
		id: 'read-schedule',
		about: 'Gives the tasks of the work schedules: their dates, days, links, whether they are critical, and the elements that they make.',
		run: ( { session } ) => rowsOf( session.file ),
	}, {
		id: 'add-task',
		about: 'Adds a task to the work schedule, and the schedule too when there is none. People work from Monday to Friday. Gives its id.',
		input: { name: text( 'What is done' ), days: maybe( number( 'How many work days it takes. 5 when you leave it out' ) ), start: maybe( text( 'The first day, such as 2027-03-01' ) ), after: maybe( text( 'The id of the task that has to finish first' ) ), parent: maybe( text( 'The id of the task that it is a part of' ) ), ids: maybe( texts( 'The ids of the elements that it makes, of this model or of another one that is open' ) ) },
		run: ( app, { name, days = 5, start, after, parent, ids = [] } ) => stateOf( app.session ).current.value = app.session.edit( 'Add a task', ( file ) => {

			const where = parent ? { parentTask: get( file, parent ) } : { workSchedule: file.byType( 'IfcWorkSchedule' )[ 0 ] ?? addWorkSchedule( file, { name: 'Construction' } ) };
			const task = addTask( file, { ...where, name } );
			if ( ! parent ) assignControl( file, file.byType( 'IfcWorkCalendar' )[ 0 ] ?? addWeeklyCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ] } ), [ task ] );
			for ( const element of bring( app, file, ids ) ) assignProduct( file, element, task );
			if ( after ) assignSequence( file, get( file, after ), task );
			plan( file, task, start ?? rowsOf( file ).find( ( { id } ) => id === after )?.finish ?? dayAt( Date.now() ), days );
			if ( after ) cascadeSchedule( file, get( file, after ) );
			return task.GlobalId as string;

		} ),
	}, {
		id: 'edit-task',
		about: 'Changes the name, the first day or the work days of a task. The tasks after it move too.',
		input: { id: text( 'The id of the task' ), name: maybe( text( 'What is done' ) ), start: maybe( text( 'The first day, such as 2027-03-01' ) ), days: maybe( number( 'How many work days it takes' ) ) },
		run: ( { session }, { id, name, start, days } ) => { session.edit( 'Change a task', ( file ) => {

			const task = get( file, id );
			if ( name !== undefined ) editTask( file, task, { Name: name } );
			if ( start !== undefined || days !== undefined ) plan( file, task, start, days );

		} ); },
	}, {
		id: 'delete-task',
		about: 'Deletes a task, with its parts.',
		input: { id: text( 'The id of the task' ) },
		run: ( { session }, { id } ) => { session.edit( 'Delete a task', ( file ) => removeTask( file, get( file, id ) ) ); },
	}, {
		id: 'show-day',
		about: 'Shows the model as the schedule has it on a day. What is being built is orange.',
		input: { day: text( 'The day, such as 2027-03-01. Empty shows everything' ) },
		run: ( app, { day } ) => showDay( app, day ),
	} ],
	panel: {
		id: 'schedule', title: 'Schedule', icon: 'calendar_month', wide: true,
		show( app ) {

			const { file } = app.session;
			const state = stateOf( app.session );
			const rows = rowsOf( file );
			const current = rows.find( ( { id } ) => id === state.current.value );
			const elements = selectedElements( app ).map( ( { element } ) => element ).filter( ( element ) => element.isA( 'IfcElement' ) );
			const { from, days } = span( rows );
			const share = ( day: string | null, more = 0 ) => ( ( time( day ) - from ) / DAY + more ) / days;
			return [ {
				tag: 'ui-bar',
				set: { items: [ { id: 'add', label: elements.length ? 'Build the selection' : 'Add', icon: 'add', text: true, help: 'A task for the elements that are selected, after the marked one' }, { id: 'part', label: 'Add a part', icon: 'subdirectory_arrow_right', enabled: !! current }, { id: 'delete', label: 'Delete', icon: 'delete', enabled: !! current } ] },
				onAction( id ) {

					if ( id === 'delete' ) app.run( 'delete-task', { id: current!.id } );
					else if ( id === 'part' ) app.run( 'add-task', { name: 'New part', parent: current!.id, ...current!.start && { start: current!.start } } );
					else app.run( 'add-task', { name: elements.length ? `Build ${ elements[ 0 ].Name || elements[ 0 ].isA().slice( 3 ) }` : 'New task', ids: elements.map( ( { GlobalId } ) => GlobalId ), ...current && { after: current.id } } );

				},
			}, {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Task', edit: 'text' }, { id: 'start', label: 'Start', edit: 'date' }, { id: 'days', label: 'Days', edit: 'number', digits: 0 }, { id: 'bar', label: Number.isFinite( from ) ? `${ short( from ) } to ${ short( from + ( days - 1 ) * DAY ) }` : '', bars: true } ],
					rows: rows.map( ( { id, name, depth, start, finish, duration, children, critical } ) => ( { id, level: depth, strong: children.length > 0, mark: critical ? '#d93025' : undefined, fixed: children.length ? [ 'start', 'days' ] : [], cells: { name, start, days: duration, bar: start && finish ? [ share( start ), share( finish, 1 ) ] : null } } ) ),
					current: current?.id,
				} },
				onRow( id ) {

					state.current.value = id;
					app.run( 'select-elements', { ids: rows.find( ( row ) => row.id === id )!.outputs } );

				},
				onChange: ( { id, column, value } ) => app.run( 'edit-task', { id, [ column! ]: value } ),
			}, ...Number.isFinite( from ) ? [ {
				tag: 'ui-fields' as const,
				set: { fields: [
					{ id: 'range', label: 'Day', value: state.day.value ? ( time( state.day.value ) - from ) / DAY : days, kind: 'range' as const, min: - 1, max: days },
					{ id: 'day', label: 'Show the model on', value: state.day.value, kind: 'date' as const },
				] },
				onChange: ( { id, value }: { id: string, value: unknown } ) => showDay( app, id === 'range' ? dayAt( from + Number( value ) * DAY ) : String( value ) ),
			}, { tag: 'p' as const, set: { textContent: 'A red dot is a critical task: when it is late, the end is late.' } } ] : [] ];

		},
	},
};
