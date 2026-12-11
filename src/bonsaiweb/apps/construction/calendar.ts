// This file was generated with the assistance of an AI coding tool.
//
// Work calendars: the week days that are worked and the holidays. Plain
// data for the date maths, and its IfcWorkCalendar: a weekly
// IfcRecurrencePattern for the working times, one IfcWorkTime per holiday
// for the exception times.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { addRoot, assignControl, controlsOf, parentOf, text } from './ifc.js';
import type { Day } from './ifc.js';

/** The days that are worked. Week days are ISO: 1 is Monday, 7 is Sunday. */
export interface Calendar {
	weekdays: number[];
	holidays: Day[];
}

/** Monday to Friday, no holidays. */
export const WEEKDAYS: Calendar = { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [] };

const MS = 86_400_000;

/** Days since 1970-01-01, in UTC. */
export const dayNumber = ( day: Day ) => Math.round( Date.parse( `${ day.slice( 0, 10 ) }T00:00:00Z` ) / MS );

/** The day of a day number. */
export const dayOf = ( number: number ): Day => new Date( number * MS ).toISOString().slice( 0, 10 );

/** `day` plus `count` calendar days. */
export const addDays = ( day: Day, count: number ) => dayOf( dayNumber( day ) + count );

/** Whether `day` is worked. */
export function isWorkday( calendar: Calendar, day: Day ): boolean {

	const weekday = ( ( dayNumber( day ) + 3 ) % 7 + 7 ) % 7 + 1;
	return calendar.weekdays.includes( weekday ) && ! calendar.holidays.includes( day.slice( 0, 10 ) );

}

/** `day` when it is worked, else the next day that is. */
export function nextWorkday( calendar: Calendar, day: Day ): Day {

	if ( ! calendar.weekdays.length ) throw new Error( 'The calendar has no work days' );
	let found = day.slice( 0, 10 );
	while ( ! isWorkday( calendar, found ) ) found = addDays( found, 1 );
	return found;

}

/** The work days from `first` to `last`, both counted. */
export function workdaysBetween( calendar: Calendar, first: Day, last: Day ): number {

	let count = 0;
	for ( let day = first.slice( 0, 10 ); day <= last.slice( 0, 10 ); day = addDays( day, 1 ) ) if ( isWorkday( calendar, day ) ) count ++;
	return count;

}

/**
 * The work days from a start, by index: index 0 is the first work day on or
 * after `start`. Each day is worked out once.
 */
export function workdayIndex( calendar: Calendar, start: Day ) {

	const days = [ nextWorkday( calendar, start ) ];
	const at = ( index: number ): Day => {

		while ( days.length <= index ) days.push( nextWorkday( calendar, addDays( days[ days.length - 1 ]!, 1 ) ) );
		return days[ Math.max( 0, index ) ]!;

	};

	// the index of the first work day on or after `day`
	const indexOf = ( day: Day ): number => {

		const target = nextWorkday( calendar, day );
		let index = 0;
		while ( at( index ) < target ) index ++;
		return index;

	};

	return { at, indexOf };

}

// IfcWorkTime has Start and Finish in IFC4, StartDate and FinishDate in IFC4X3.
const startOf = ( time: EntityInstance ) => text( time.attributes().includes( 'Start' ) ? time.Start : time.StartDate );

function addWorkTime( file: File, day: Day | null, pattern: EntityInstance | null ): EntityInstance {

	const time = file.create( 'IfcWorkTime', { RecurrencePattern: pattern } );
	if ( day ) time.set( time.attributes().includes( 'Start' ) ? 'Start' : 'StartDate', day );
	if ( day ) time.set( time.attributes().includes( 'Finish' ) ? 'Finish' : 'FinishDate', day );
	return time;

}

/** An IfcWorkCalendar of a calendar. */
export function addWorkCalendar( file: File, calendar: Calendar, name = 'Work calendar' ): EntityInstance {

	const pattern = file.create( 'IfcRecurrencePattern', { RecurrenceType: 'WEEKLY', WeekdayComponent: calendar.weekdays } );
	return addRoot( file, 'IfcWorkCalendar', {
		Name: name,
		WorkingTimes: [ addWorkTime( file, null, pattern ) ],
		ExceptionTimes: calendar.holidays.length ? calendar.holidays.map( ( day ) => addWorkTime( file, day, null ) ) : null,
		PredefinedType: 'FIRSTSHIFT',
	} );

}

/** The calendar of an IfcWorkCalendar. With no weekly working time, Monday to Friday. */
export function readCalendar( workCalendar: EntityInstance ): Calendar {

	const weekdays = ( workCalendar.WorkingTimes ?? [] )
		.map( ( time: EntityInstance ) => time.RecurrencePattern )
		.filter( ( pattern: EntityInstance | null ) => pattern?.RecurrenceType === 'WEEKLY' )
		.flatMap( ( pattern: EntityInstance ) => pattern.WeekdayComponent ?? [] );
	const holidays = ( workCalendar.ExceptionTimes ?? [] ).map( startOf ).filter( Boolean );
	return { weekdays: weekdays.length ? [ ...new Set<number>( weekdays ) ].sort() : WEEKDAYS.weekdays, holidays };

}

/** The calendar controls these tasks (and the tasks nested in them). */
export const assignCalendar = ( file: File, workCalendar: EntityInstance, tasks: EntityInstance[] ) => assignControl( file, workCalendar, tasks );

/**
 * The calendar of a task: the one assigned to it, or to the nearest task it
 * is nested in; else Monday to Friday.
 */
export function calendarOf( task: EntityInstance ): Calendar {

	for ( let item: EntityInstance | null = task; item; item = parentOf( item ) ) {

		const found = controlsOf( item ).find( ( control ) => control.isA( 'IfcWorkCalendar' ) );
		if ( found ) return readCalendar( found );

	}

	return WEEKDAYS;

}
