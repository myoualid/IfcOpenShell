// This file was generated with the assistance of an AI coding tool.
//
// Cost over time: what the work has incurred, what the orders have committed
// and what has been spent, cumulated from the first day of the programme,
// with the budget and the forecast final cost. Built from the project review.
// The chart of these curves is in ui/cost-curve.ts.
//
//   incurred   the value of the work on plan: each task's budget spread over its live dates;
//              it reaches the total of the priced work as the construction finishes
//   committed  each order's value from its date (or the start of its first task)
//   spent      cash paid: the cost recorded to the status date, then the work done
//              after it valued at each month end and paid 30 days later (the
//              last valuation at the end of the month the works finish in)
//   forecast   the forecast final cost; budget: the cost plan with contingency

import { shown, shownSymbol } from './money.js';
import type { Money } from './money.js';

const DAY = 86400000;
const parse = ( day: string ): number => Date.parse( `${ day }T00:00:00Z` );
const PAYMENT_DAYS = 30; // a month-end valuation is paid this many days later

/** A task of the review, with the fields the curves read. Days are 'YYYY-MM-DD'. */
export interface CostCurvesTask {
	id: string;
	wbs?: string | null;
	start?: string | null;
	finish?: string | null;
	cost?: { budget?: number | null } | null;
}

/** An order of the review, with the fields the curves read. */
export interface CostCurvesOrder {
	value?: number | null;
	/** 'YYYY-MM-DD…' */
	date?: string | null;
	lines?: { task?: string | null, wbs?: string | null }[] | null;
}

/** The project review, with the fields the curves read. */
export interface CostCurvesReview {
	tasks?: CostCurvesTask[] | null;
	orders?: CostCurvesOrder[] | null;
	statusDate?: string | null;
	today?: string | null;
	cost?: { total?: { actual?: number | null, budget?: number | null, forecast?: number | null } | null } | null;
}

/** The values of the curves on one day. */
export interface CostValues {
	incurred: number;
	committed: number;
	spent: number;
	forecast: number;
	budget: number;
	works: number;
}

/** The cumulative curves: one value per calendar day, from start (ms) for n days. */
export interface CostCurves {
	start: number;
	finish: number;
	/** the day after the last works (ms) */
	worksEnd: number;
	n: number;
	incurred: Float64Array;
	committed: Float64Array;
	spent: Float64Array;
	works: number;
	budget: number;
	forecast: number;
	statusDay: string | null;
	/** The values on a date (ms). */
	valuesAt: ( ms: number ) => CostValues;
}

/** The cumulative curves of a review, one value per calendar day; null with no task. */
export function costCurves( review: CostCurvesReview | null | undefined ): CostCurves | null {

	if ( ! review?.tasks?.length ) return null;
	const tasks = review.tasks.filter( ( t ): t is CostCurvesTask & { start: string, finish: string } => Boolean( t.start && t.finish ) );
	const t0 = tasks[ 0 ] as { start: string, finish: string };
	const start = parse( tasks.reduce( ( m, t ) => ( t.start < m ? t.start : m ), t0.start ) );
	const worksEnd = parse( tasks.reduce( ( m, t ) => ( t.finish > m ? t.finish : m ), t0.finish ) ) + DAY;
	// Month-end valuations up to the end of the month the works finish in; the graph runs to its payment.
	const firstOfMonth = ( ms: number, k = 1 ): number => {

		const d = new Date( ms );
		return Date.UTC( d.getUTCFullYear(), d.getUTCMonth() + k, 1 );

	};

	const valuations: number[] = [];
	for ( let m = firstOfMonth( start ); m <= firstOfMonth( worksEnd - DAY ); m = firstOfMonth( m ) ) valuations.push( m );
	const finish = ( valuations[ valuations.length - 1 ] as number ) + PAYMENT_DAYS * DAY + DAY;
	const n = Math.max( 1, Math.round( ( finish - start ) / DAY ) );
	const at = ( ms: number ): number => Math.max( 0, Math.min( n, Math.round( ( ms - start ) / DAY ) ) );
	// a typed array keeps numbers: an index out of range reads undefined, as before
	const get = ( a: Float64Array, i: number ): number => a[ i ] as number;

	// Incurred: each task's budget, evenly over its days (a difference array, then summed).
	const rate = new Float64Array( n + 2 );
	for ( const t of tasks ) {

		const budget = t.cost?.budget ?? 0;
		if ( ! budget ) continue;
		const a = at( parse( t.start ) );
		const b = Math.max( a + 1, at( parse( t.finish ) + DAY ) );
		const per = budget / ( b - a );
		rate[ a ] = get( rate, a ) + per;
		rate[ b ] = get( rate, b ) - per;

	}

	const incurred = new Float64Array( n + 1 );
	let flow = 0;
	for ( let i = 0; i < n; i ++ ) {

		flow += get( rate, i );
		incurred[ i + 1 ] = get( incurred, i ) + flow;

	}

	// Committed: each order from its date, or the start of the first task it is for.
	type Started = CostCurvesTask & { start: string };
	const byId = new Map<string | null | undefined, Started>( tasks.map( ( t ) => [ t.id, t ] ) );
	const byWbs = new Map<string | null | undefined, Started[]>();
	for ( const t of tasks ) {

		if ( ! t.wbs ) continue;
		let list = byWbs.get( t.wbs );
		if ( ! list ) byWbs.set( t.wbs, list = [] );
		list.push( t );

	}

	const placed = new Float64Array( n + 2 );
	for ( const o of review.orders ?? [] ) {

		if ( ! o.value ) continue;
		let day = o.date && /^\d{4}-\d{2}-\d{2}/.test( o.date ) ? o.date.slice( 0, 10 ) : null;
		if ( ! day ) {

			const linked = ( o.lines ?? [] ).flatMap( ( l ) => [ byId.get( l.task ), ...( byWbs.get( l.wbs ) ?? [] ) ] ).filter( ( t ): t is Started => Boolean( t ) );
			const l0 = linked[ 0 ];
			day = l0 ? linked.reduce( ( m, t ) => ( t.start < m ? t.start : m ), l0.start ) : null;

		}

		const i = day ? at( parse( day ) ) : 0;
		placed[ i ] = get( placed, i ) + o.value;

	}

	const committed = new Float64Array( n + 1 );
	committed[ 0 ] = get( placed, 0 );
	for ( let i = 1; i <= n; i ++ ) committed[ i ] = get( committed, i - 1 ) + get( placed, i );

	// Spent: cash paid. Each month end values the work done in the month (from the
	// status date on, the cost before it is the recorded actual); it is paid 30 days later.
	const total = review.cost?.total ?? null;
	const actual = total?.actual ?? 0;
	const statusDay = review.statusDate ?? review.today ?? null;
	const s = actual && statusDay ? at( parse( statusDay ) + DAY ) : 0;
	const paid = new Float64Array( n + 2 );
	paid[ s ] = get( paid, s ) + actual;
	let valued = s; // index the work is valued to
	for ( const ms of valuations ) {

		const m = at( ms );
		if ( m <= valued ) continue;
		const p = Math.min( n, m + PAYMENT_DAYS );
		paid[ p ] = get( paid, p ) + get( incurred, m ) - get( incurred, valued );
		valued = m;

	}

	const spent = new Float64Array( n + 1 );
	spent[ 0 ] = get( paid, 0 );
	for ( let i = 1; i <= n; i ++ ) spent[ i ] = get( spent, i - 1 ) + get( paid, i );

	const works = get( incurred, n );
	const budget = total?.budget ?? works;
	const forecast = total?.forecast ?? works;
	return {
		start, finish, worksEnd, n, incurred, committed, spent, works, budget, forecast, statusDay,
		valuesAt( ms ) {

			const i = at( ms );
			return { incurred: get( incurred, i ), committed: get( committed, i ), spent: get( spent, i ), forecast, budget, works };

		},
	};

}

/** An amount of the model as the chart shows it: in the currency shown, in k or M when large. */
export function costText( money: Money, value: number ): string {

	const a = Math.abs( shown( money, value ) );
	const c = shownSymbol( money );
	return a >= 1e6 ? `${ c }${ ( a / 1e6 ).toFixed( 2 ) }M` : a >= 1e3 ? `${ c }${ ( a / 1e3 ).toFixed( 0 ) }k` : `${ c }${ Math.round( a ) }`;

}
