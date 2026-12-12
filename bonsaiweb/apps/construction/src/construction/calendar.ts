// This file was generated with the assistance of an AI coding tool.
//
// Work calendars: the week days that are worked and the holidays. The
// IfcWorkCalendar is made with ifcopenshell/api/sequence and found with
// util/sequence. The day maths of util/sequence (is_working_day,
// offset_date, count_working_days) is not transpiled in the JS port, so it
// is here, on 'YYYY-MM-DD' strings.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { addWorkCalendar as apiAddWorkCalendar, addWorkTime, assignRecurrencePattern, editRecurrencePattern, editWorkCalendar } from '@aeco-dev/ifcopenshell/api/sequence';
import { assignControl } from '@aeco-dev/ifcopenshell/api/control';
import { deriveCalendar } from '@aeco-dev/ifcopenshell/util/sequence';
import { text } from './ifc.js';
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

// IfcWorkTime has Start and Finish in IFC4, StartDate and FinishDate in
// IFC4X3. api/sequence/edit_work_time writes dates with datetime2ifc, which
// is not transpiled: the day goes in as text.
const dateNames = ( time: EntityInstance ) => ( time.attributes().includes( 'Start' ) ? [ 'Start', 'Finish' ] : [ 'StartDate', 'FinishDate' ] ) as [ string, string ];

/** An IfcWorkCalendar: a weekly working time of the week days, and one exception time per holiday. */
export function addWorkCalendar( file: File, calendar: Calendar, name = 'Work calendar' ): EntityInstance {

	const workCalendar = apiAddWorkCalendar( file, { name } );
	editWorkCalendar( file, workCalendar, { PredefinedType: 'FIRSTSHIFT' } );
	const pattern = assignRecurrencePattern( file, addWorkTime( file, workCalendar, { timeType: 'WorkingTimes' } ), { recurrenceType: 'WEEKLY' } );
	editRecurrencePattern( file, pattern, { WeekdayComponent: calendar.weekdays } );
	for ( const day of calendar.holidays ) {

		const time = addWorkTime( file, workCalendar, { timeType: 'ExceptionTimes' } );
		for ( const attribute of dateNames( time ) ) time.set( attribute, day );

	}

	return workCalendar;

}

/** The calendar of an IfcWorkCalendar. With no weekly working time, Monday to Friday. */
export function readCalendar( workCalendar: EntityInstance ): Calendar {

	const weekdays: number[] = ( workCalendar.WorkingTimes ?? [] )
		.map( ( time: EntityInstance ) => time.RecurrencePattern )
		.filter( ( pattern: EntityInstance | null ) => pattern?.RecurrenceType === 'WEEKLY' )
		.flatMap( ( pattern: EntityInstance ) => pattern.WeekdayComponent ?? [] );
	const holidays = ( workCalendar.ExceptionTimes ?? [] ).map( ( time: EntityInstance ) => text( time.get( dateNames( time )[ 0 ] ) ) ).filter( Boolean );
	return { weekdays: weekdays.length ? [ ...new Set( weekdays ) ].sort() : WEEKDAYS.weekdays, holidays };

}

/** The calendar controls these tasks (and the tasks nested in them). */
export const assignCalendar = ( file: File, workCalendar: EntityInstance, tasks: EntityInstance[] ) => assignControl( file, workCalendar, tasks );

/** The calendar of a task, or of the nearest task it is nested in (util/sequence derive_calendar); else Monday to Friday. */
export function calendarOf( task: EntityInstance ): Calendar {

	const found = deriveCalendar( task );
	return found ? readCalendar( found ) : WEEKDAYS;

}
