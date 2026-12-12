// This file was generated with the assistance of an AI coding tool.
//
// The working days of an IFC model: the weekdays and the exception times of
// its first IfcWorkCalendar, else Monday to Friday. Counts and steps in
// working days.

import type { File } from '@aeco-dev/ifcopenshell';
import { DAY, dayOf, entities, field, iso, list, parse } from './ifc.js';
import type { Calendar, Day } from './types.js';

/** Working days from the model's IfcWorkCalendar (Monday to Friday without one). */
export function readCalendar( file: File ): Calendar {

	const calendar = file.byType( 'IfcWorkCalendar' )[ 0 ] ?? null;
	let found: Set<number> | null = null; // ISO 1 = Monday … 7 = Sunday
	const off = new Set<Day>();
	for ( const time of entities( field( calendar, 'WorkingTimes' ) ) ) {

		const pattern = field( time, 'RecurrencePattern' );
		const wd = list( field( pattern, 'WeekdayComponent' ) ).map( Number ).filter( Number.isFinite );
		if ( wd.length ) found = new Set( [ ...( found ?? [] ), ...wd ] );

	}

	for ( const time of entities( field( calendar, 'ExceptionTimes' ) ) ) {

		const from = dayOf( field( time, 'Start' ) );
		const to = dayOf( field( time, 'Finish' ) ) ?? from;
		if ( ! from || ! to ) continue;
		for ( let t = parse( from ); t <= parse( to ); t += DAY ) off.add( iso( t ) );

	}

	const weekdays = found ?? new Set( [ 1, 2, 3, 4, 5 ] );
	const isWorkday = ( day: Day ): boolean => {

		const wd = ( new Date( parse( day ) ).getUTCDay() + 6 ) % 7 + 1;
		return weekdays.has( wd ) && ! off.has( day );

	};

	const nextWorkday = ( day: Day ): Day => {

		let t = parse( day );
		for ( let i = 0; i < 400 && ! isWorkday( iso( t ) ); i ++ ) t += DAY;
		return iso( t );

	};

	const prevWorkday = ( day: Day ): Day => {

		let t = parse( day );
		for ( let i = 0; i < 400 && ! isWorkday( iso( t ) ); i ++ ) t -= DAY;
		return iso( t );

	};

	const add = ( day: Day, n: number ): Day => {

		let t = parse( day );
		let left = Math.abs( n );
		const step = n < 0 ? - DAY : DAY;
		for ( let guard = 0; left > 0 && guard < 20000; guard ++ ) {

			t += step;
			if ( isWorkday( iso( t ) ) ) left --;

		}

		return iso( t );

	};

	const between = ( a: Day | null, b: Day | null ): number => {

		if ( ! a || ! b ) return 0;
		const sign = b < a ? - 1 : 1;
		const [ lo, hi ] = b < a ? [ b, a ] : [ a, b ];
		let n = 0;
		for ( let t = parse( lo ) + DAY; t <= parse( hi ); t += DAY ) if ( isWorkday( iso( t ) ) ) n ++;
		return sign * n;

	};

	const span = ( a: Day, b: Day ): number => {

		let n = 0;
		for ( let t = parse( a ); t <= parse( b ); t += DAY ) if ( isWorkday( iso( t ) ) ) n ++;
		return n;

	};

	const name = field( calendar, 'Name' );
	return { name: typeof name === 'string' ? name : 'Monday to Friday', isWorkday, nextWorkday, prevWorkday, add, between, span, holidays: [ ...off ].sort() };

}
