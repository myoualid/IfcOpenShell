// This file was generated with the assistance of an AI coding tool.
//
// Progress against the plan and a baseline, on the plain task rows of
// tool.Sequence.taskRows. Times are epoch ms; a status date is the day
// progress was measured, read at the end of its working day (17:00).

export const DAY = 86400000;

// ISO date or date-time string → epoch ms. A date-only string would parse
// as UTC, so it is read as local midnight like the rest.
export function toTime( value ) {

	if ( ! value ) return NaN;
	return Date.parse( /^\d{4}-\d{2}-\d{2}$/.test( value ) ? `${ value }T00:00:00` : value );

}

// 'YYYY-MM-DD' of a time, in local time.
export function isoDay( time ) {

	const date = new Date( time );
	const pad = ( n ) => String( n ).padStart( 2, '0' );
	return `${ date.getFullYear() }-${ pad( date.getMonth() + 1 ) }-${ pad( date.getDate() ) }`;

}

// The status date as a time: the end of its working day.
export function statusTime( day ) {

	return day ? toTime( `${ day }T17:00:00` ) : NaN;

}

const finite = Number.isFinite;

// How far a work task is, 0 to 1, at the status time: 1 once it finished,
// its recorded completion, or else the share of its planned span that has
// passed since it started. `estimated` marks the last case.
export function taskCompletion( row, status ) {

	if ( row.actualFinish ) return { value: 1, estimated: false };
	if ( typeof row.completion === 'number' ) return { value: row.completion, estimated: false };
	const started = toTime( row.actualStart );
	if ( ! finite( started ) || ! finite( status ) ) return { value: 0, estimated: false };
	const span = toTime( row.finish ) - toTime( row.start );
	if ( ! ( span > 0 ) ) return { value: 0, estimated: true };
	return { value: Math.min( 0.99, Math.max( 0, ( status - started ) / span ) ), estimated: true };

}

// Done: an actual finish, or measured complete without one.
export function isDone( row ) {

	return Boolean( row.actualFinish ) || row.completion >= 1;

}

// Running: started, or measured part done, and not done.
export function isRunning( row ) {

	return ! isDone( row ) && ( Boolean( row.actualStart ) || row.completion > 0 );

}

// When a work task will finish, seen from the status time: its actual
// finish (its planned one when it is complete without one); for a running
// task, the status time plus the work left at its planned pace; for a
// task that should have started, the status time plus its whole planned
// span; otherwise its planned finish.
export function forecastFinish( row, status ) {

	const finished = toTime( row.actualFinish );
	if ( finite( finished ) ) return finished;
	const plannedStart = toTime( row.start );
	const plannedFinish = toTime( row.finish );
	if ( row.completion >= 1 || ! finite( status ) ) return plannedFinish;
	const span = finite( plannedStart ) && finite( plannedFinish ) ? Math.max( 0, plannedFinish - plannedStart ) : 0;
	if ( row.completion > 0 ) return status + span * ( 1 - row.completion );
	const started = toTime( row.actualStart );
	if ( finite( started ) ) return Math.max( started + span, status );

	if ( finite( plannedStart ) && plannedStart < status ) return status + span;
	return plannedFinish;

}

// Forecast finish of every row: work tasks by forecastFinish, summary
// tasks by the latest of their subtasks. Map id → time.
export function forecasts( rows, status ) {

	const result = new Map();
	for ( let i = rows.length - 1; i >= 0; i -- ) {

		const row = rows[ i ];
		if ( ! row.hasChildren ) result.set( row.id, forecastFinish( row, status ) );
		const own = result.get( row.id );
		if ( row.parentId && finite( own ) ) {

			const parent = result.get( row.parentId );
			if ( ! finite( parent ) || own > parent ) result.set( row.parentId, own );

		}

	}

	return result;

}

// Days between two finishes, late positive. null when either is missing.
export function varianceDays( current, reference ) {

	if ( ! finite( current ) || ! finite( reference ) ) return null;
	return Math.round( ( current - reference ) / DAY );

}

// The schedule at the status time: overall completion weighted by planned
// span (a day at least), and the work tasks finished, running, behind
// (should have started or finished by now) and not started.
export function progressSummary( rows, status ) {

	let weight = 0;
	let done = 0;
	let estimated = false;
	const counts = { finished: 0, running: 0, behind: 0, notStarted: 0 };
	for ( const row of rows ) {

		if ( row.hasChildren ) continue;
		const start = toTime( row.start );
		const finish = toTime( row.finish );
		const span = finite( start ) && finite( finish ) ? Math.max( DAY, finish - start ) : DAY;
		const completion = taskCompletion( row, status );
		weight += span;
		done += span * completion.value;
		if ( completion.estimated ) estimated = true;
		const complete = isDone( row );
		const running = isRunning( row );
		if ( complete ) counts.finished ++;
		else if ( running ) counts.running ++;
		else counts.notStarted ++;
		if ( ! complete && finite( status ) && (
			( finite( finish ) && finish < status ) || ( ! running && finite( start ) && start < status )
		) ) counts.behind ++;

	}

	return { completion: weight ? done / weight : 0, estimated, ...counts };

}

// The schedule against a baseline: work tasks that finish later or
// earlier than in the baseline (by `finishOf`, the planned finish unless
// given), the worst slip, and how far the last finish moved.
export function baselineSummary( rows, baseline, finishOf = ( row ) => toTime( row.finish ) ) {

	let late = 0;
	let early = 0;
	let worst = 0;
	let worstRow = null;
	let added = 0;
	let currentEnd = - Infinity;
	let baselineEnd = - Infinity;
	for ( const row of rows ) {

		if ( row.hasChildren ) continue;
		const current = finishOf( row );
		const reference = baseline[ row.id ];
		if ( finite( current ) ) currentEnd = Math.max( currentEnd, current );
		if ( ! reference ) {

			added ++;
			continue;

		}

		const was = toTime( reference.finish );
		if ( finite( was ) ) baselineEnd = Math.max( baselineEnd, was );
		const days = varianceDays( current, was );
		if ( days === null ) continue;
		if ( days > 0 ) late ++;
		if ( days < 0 ) early ++;
		if ( days > worst ) {

			worst = days;
			worstRow = row;

		}

	}

	return { late, early, worst, worstRow, added, finishShift: varianceDays( currentEnd, baselineEnd ) };

}
