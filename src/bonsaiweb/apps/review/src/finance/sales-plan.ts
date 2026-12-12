// This file was generated with the assistance of an AI coding tool.
//
// Sales rhythm: the sales that the construction needs, with the buyers' payment plan kept.
//
// Cash out  the programme: each task not complete, its budget spread over its working days,
//           plus the contingency (one amount after the last works, the same method as
//           cash-flow.ts), plus the other costs (show flat, commission at the signature of each sale).
// Cash in   the opening cash, the equity on its dates, and the payments of the buyers:
//             reservation   a fixed fee on the day of the sale
//             deposit       a share at the signature (SPA), N days after the sale, less the fee
//             stages        a share on a programme date (frame complete, finishes start, handover)
//           A buyer who signs after a stage date pays that stage at the signature: the
//           instalments are kept, late buyers catch up.
//
// solveSales()  the latest sales that keep the cash at or above the buffer every day: walk the
//               days, at the first day short of cash sell the next unit early enough that its
//               deposit is in on that day; repeat. Sales never go back in time (a rhythm).
// paceSales()   a rhythm you set: n units every week or month from a date.
// timeline()    the result by week or by month, for the chart and the table.

export const DAY = 86400000;
export const parseDay = ( day: string ): number => Date.parse( `${ day }T00:00:00Z` );
export const isoDay = ( ms: number ): string => new Date( ms ).toISOString().slice( 0, 10 );
export const addDays = ( day: string, n: number ): string => isoDay( parseDay( day ) + n * DAY );
const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];

/** A task of the review, with the fields the spend reads. Days are 'YYYY-MM-DD'. */
export interface SpendTask {
	start?: string | null;
	finish?: string | null;
	/** 0 to 1 */
	completion?: number | null;
	cost?: { budget?: number | null } | null;
}

/** The project review, with the fields the spend reads. */
export interface SpendReview {
	tasks?: SpendTask[] | null;
	statusDate?: string | null;
	today?: string | null;
	cost?: { contingency?: { remaining?: number | null } | null } | null;
}

/** The construction spend of a review. */
export interface ProgrammeSpend {
	/** day -> amount still to spend, in the cost plan's currency */
	spend: Map<string, number>;
	/** day -> amount of the work done (paid already) */
	past: Map<string, number>;
	status: string;
	/** the budget of the works still to do */
	works: number;
	contingency: number;
	/** the last day with works to do */
	worksEnd: string;
}

/** The construction spend by day (in the cost plan's currency) from a project review. */
export function programmeSpend( review: SpendReview, { calendar = null, contingencyAt = 'prorata' }: { calendar?: { isWorkday?: ( day: string ) => boolean } | null, contingencyAt?: string } = {} ): ProgrammeSpend {

	const workday = calendar?.isWorkday;
	const isWorkday = workday ? ( day: string ): boolean => workday.call( calendar, day ) : ( day: string ): boolean => new Date( parseDay( day ) ).getUTCDay() !== 0;
	const status = review.statusDate ?? review.today ?? '';
	const spend = new Map<string, number>();
	// The work done: budget x completion of each task over its working days to the status date
	// (complete tasks keep their dates in the programme). Information: it is paid already.
	const past = new Map<string, number>();
	let works = 0;
	for ( const t of review.tasks ?? [] ) {

		const budget = t.cost?.budget ?? 0;
		if ( ! budget || ! t.start || ! t.finish ) continue;
		const completion = t.completion ?? 0;
		if ( completion > 0 ) {

			const amount = budget * Math.min( 1, completion );
			const first = t.start <= status ? t.start : status;
			const last = t.finish < status ? t.finish : status;
			const days: string[] = [];
			for ( let d = parseDay( first ); d <= parseDay( last ); d += DAY ) if ( isWorkday( isoDay( d ) ) ) days.push( isoDay( d ) );
			if ( ! days.length ) days.push( last );
			for ( const day of days ) past.set( day, ( past.get( day ) ?? 0 ) + amount / days.length );

		}

		if ( completion >= 1 ) continue;
		const left = budget * ( 1 - completion );
		const from = t.start > status ? t.start : addDays( status, 1 );
		const days: string[] = [];
		for ( let d = parseDay( from ); d <= parseDay( t.finish ); d += DAY ) if ( isWorkday( isoDay( d ) ) ) days.push( isoDay( d ) );
		if ( ! days.length ) days.push( t.finish > from ? t.finish : from );
		for ( const day of days ) spend.set( day, ( spend.get( day ) ?? 0 ) + left / days.length );
		works += left;

	}

	const contingency = review.cost?.contingency?.remaining ?? 0;
	// contingencyAt 'end': the contingency is not in the spend; the caller adds it as one amount after worksEnd.
	const worksEnd = [ ...spend.keys() ].sort().at( - 1 ) ?? status;
	if ( contingencyAt !== 'end' && works && contingency ) for ( const [ day, v ] of spend ) spend.set( day, v * ( 1 + contingency / works ) );
	return { spend, past, status, works, contingency, worksEnd };

}

/** A stage payment: a share of the price on a programme date. */
export interface PaymentStage {
	id: string;
	name?: string;
	share: number;
	day?: string | null;
}

/** The payment plan of the buyers. */
export interface PaymentTerms {
	/** the fixed fee on the day of the sale */
	reservation?: number | null;
	/** the days from the sale to the signature (SPA) */
	spaDays?: number | null;
	/** the share of the price at the signature, the fee included */
	deposit?: number | null;
	stages?: PaymentStage[] | null;
}

/** A payment of a buyer. stage: 'reservation', 'deposit' or the id of a stage. */
export interface Payment {
	stage: string;
	day: string;
	amount: number;
}

/** The payments of one sale. */
export function paymentsOf( price: number, saleDay: string, terms: PaymentTerms ): { spa: string, payments: Payment[] } {

	const spa = addDays( saleDay, terms.spaDays ?? 0 );
	const fee = Math.min( terms.reservation ?? 0, price * ( terms.deposit ?? 0 ) );
	const out: Payment[] = [];
	if ( fee ) out.push( { stage: 'reservation', day: saleDay, amount: fee } );
	out.push( { stage: 'deposit', day: spa, amount: price * ( terms.deposit ?? 0 ) - fee } );
	for ( const s of terms.stages ?? [] ) out.push( { stage: s.id, day: s.day && s.day > spa ? s.day : spa, amount: price * s.share } );
	return { spa, payments: out };

}

/** A unit for sale. soldOn: the day of a sale already made. */
export interface SaleUnit {
	id: string;
	price: number;
	floor: number;
	soldOn?: string | null;
}

/** The order of sale: by floor, from the top, cheapest, dearest, or the order of the list. */
export type SaleOrder = 'floor' | 'top' | 'cheap' | 'dear' | 'list';

type Queued<U> = U & { index: number };

const ORDERS: Record<SaleOrder, ( a: Queued<SaleUnit>, b: Queued<SaleUnit> ) => number> = {
	floor: ( a, b ) => a.floor - b.floor || a.price - b.price,
	top: ( a, b ) => b.floor - a.floor || b.price - a.price,
	cheap: ( a, b ) => a.price - b.price || a.floor - b.floor,
	dear: ( a, b ) => b.price - a.price || a.floor - b.floor,
	list: ( a, b ) => a.index - b.index,
};

const isOrder = ( order: string ): order is SaleOrder => Object.hasOwn( ORDERS, order );

/** Units in the order of sale; units already sold or reserved keep their day and come first. */
export function saleQueue<U extends SaleUnit>( units: U[], order: string ): Queued<U>[] {

	return queueOf( units, order );

}

function queueOf<U extends SaleUnit>( units: U[], order: string ): Queued<U>[] {

	return [ ...units ].map( ( u, index ) => ( { index, ...u } ) ).sort( isOrder( order ) ? ORDERS[ order ] : ORDERS.floor );

}

/** An amount on a day: equity of an investor, or another cost. */
export interface DatedAmount {
	name: string;
	amount?: number | null;
	day: string;
}

/** A date of the programme, to read the sales and the money in on. */
export interface SalesMark {
	id: string;
	name: string;
	day: string;
}

/** The input of a sales plan. Amounts in one currency; days 'YYYY-MM-DD'. */
export interface SalesInput<U extends SaleUnit = SaleUnit> {
	start: string;
	end: string;
	/** day -> construction spend */
	spend: Map<string, number>;
	opening?: number | null;
	/** the least cash to keep */
	buffer?: number | null;
	/** the investors, in order */
	equity?: DatedAmount[] | null;
	/** the most equity the plan uses, taken from the investors in their order */
	equityCap?: number | null;
	/** 'needed': each draw only when the cash would go below the buffer; else on its date */
	equityMode?: string | null;
	/** equityMode 'needed': each draw keeps the cash above the buffer for this many months; 0: only the shortfall */
	coverMonths?: number | null;
	/** when the investor money is paid back: 'month' | 'quarter' | 'end' | 'none' */
	repay?: string | null;
	/** the capital each shareholder put in before the start: paid back by the same rule */
	owedStart?: Record<string, number> | null;
	/** the capital of a shareholder that is settled in residences, never paid back in cash */
	kindCapital?: Record<string, number> | null;
	costs?: DatedAmount[] | null;
	/** the share of the price paid at the signature of each sale */
	commission?: number | null;
	terms: PaymentTerms;
	units: U[];
	/** the first day of a new sale */
	salesFrom?: string | null;
	marks?: SalesMark[] | null;
	/** the equity paid before the start */
	equityIn?: number | null;
	/** the value of the residences handed to shareholders on kindDay (list price) */
	kindValue?: number | null;
	kindDay?: string | null;
}

/** A cash event. kind: works, costs, equity, repay, commission, reservation, deposit or the id of a stage. */
export interface CashEvent {
	day: string;
	kind: string;
	amount: number;
	name?: string;
	unit?: string;
}

/** A sale: the unit, the day of the sale and of the signature, its payments. */
export interface Sale<U extends SaleUnit = SaleUnit> {
	unit: U;
	day: string;
	spa: string;
	payments: Payment[];
	/** a sale already made */
	fixed: boolean;
}

/** The cash of a plan. */
export interface CashResult {
	events: CashEvent[];
	/** the cash at the end of each day with an event */
	days: { day: string, cash: number }[];
	equityUsed: number;
	repaid: number;
	/** the day the investors have all their money back, else null */
	repayDone: string | null;
	equityAvailable: number;
}

const byDay = ( a: CashEvent, b: CashEvent ): number => ( a.day < b.day ? - 1 : a.day > b.day ? 1 : b.amount - a.amount );

/** The plan: every cash event and the cash by day. */
export function cashOf( input: SalesInput, sales: Sale[] ): CashResult {

	const events: CashEvent[] = [];
	for ( const [ day, amount ] of input.spend ) events.push( { day, kind: 'works', amount: - amount } );
	for ( const c of input.costs ?? [] ) if ( c.amount ) events.push( { day: c.day < input.start ? input.start : c.day, kind: 'costs', name: c.name, amount: - c.amount } );
	// Equity: on its dates, or drawn only when the cash would go below the buffer ('needed').
	// cap: the most equity the plan uses, taken from the investors in their order.
	let capLeft = input.equityCap ?? Infinity;
	const pots = ( input.equity ?? [] ).map( ( e ) => {

		const amount = Math.max( 0, Math.min( e.amount ?? 0, capLeft ) );
		capLeft -= amount;
		return { ...e, amount, left: amount };

	} );
	if ( input.equityMode !== 'needed' ) for ( const e of pots ) if ( e.amount ) events.push( { day: e.day < input.start ? input.start : e.day, kind: 'equity', name: e.name, amount: e.amount } );
	for ( const s of sales ) {

		for ( const p of s.payments ) events.push( { day: p.day < input.start ? input.start : p.day, kind: p.stage, unit: s.unit.id, amount: p.amount } );
		if ( input.commission ) events.push( { day: s.spa < input.start ? input.start : s.spa, kind: 'commission', unit: s.unit.id, amount: - s.unit.price * input.commission } );

	}

	events.sort( byDay );
	// The cash at the end of each day with an event.
	const days: { day: string, cash: number }[] = [];
	const draws: CashEvent[] = [];
	let cash = input.opening ?? 0;
	const buffer = input.buffer ?? 0;
	const owed = new Map( pots.map( ( p ) => [ p.name, 0 ] ) );
	// owedStart: the capital each shareholder put in before the start. It is paid back by the same rule.
	for ( const [ name, amount ] of Object.entries( input.owedStart ?? {} ) ) owed.set( name, ( owed.get( name ) ?? 0 ) + amount );
	const repay = input.repay ?? 'none';
	let lastCheck: string | null = null;
	for ( let i = 0; i < events.length; ) {

		const day = ( events[ i ] as CashEvent ).day;
		for ( ; i < events.length && ( events[ i ] as CashEvent ).day === day; i ++ ) {

			const e = events[ i ] as CashEvent;
			cash += e.amount;
			if ( e.kind === 'equity' ) owed.set( e.name as string, ( owed.get( e.name as string ) ?? 0 ) + e.amount );

		}

		if ( input.equityMode === 'needed' && cash < buffer ) {

			// Lump sum: the lowest cash in the next months (works and costs less the buyer payments) back to the buffer.
			let need = buffer - cash;
			const coverMonths = input.coverMonths ?? 0;
			if ( coverMonths > 0 ) {

				const end = addDays( day, Math.round( coverMonths * 30.44 ) );
				let p = cash;
				for ( let j = i; j < events.length && ( events[ j ] as CashEvent ).day < end; j ++ ) {

					p += ( events[ j ] as CashEvent ).amount;
					need = Math.max( need, buffer - p );

				}

			}

			for ( const pot of pots ) {

				if ( need <= 0.5 ) break;
				const take = Math.min( pot.left, need );
				if ( take <= 0 ) continue;
				pot.left -= take;
				cash += take;
				need -= take;
				owed.set( pot.name, ( owed.get( pot.name ) ?? 0 ) + take );
				draws.push( { day, kind: 'equity', name: pot.name, amount: take } );

			}

		}

		// Pay back the investors: only the cash that the rest of the project does not need, so no new draw follows.
		const period = repay === 'month' ? day.slice( 0, 7 ) : repay === 'quarter' ? `${ day.slice( 0, 4 ) }Q${ Math.floor( ( Number( day.slice( 5, 7 ) ) - 1 ) / 3 ) }` : repay === 'end' && i >= events.length ? 'end' : null;
		// kindCapital: the capital of a shareholder that is settled in residences, never paid back in cash.
		const cashOwed = ( name: string, amount: number ): number => Math.max( 0, amount - ( input.kindCapital?.[ name ] ?? 0 ) );
		const totalOwed = [ ...owed ].reduce( ( a, [ name, amount ] ) => a + cashOwed( name, amount ), 0 );
		if ( period && period !== lastCheck && totalOwed > 0.5 ) {

			lastCheck = period;
			let low = cash;
			let p = cash;
			for ( let j = i; j < events.length; j ++ ) {

				p += ( events[ j ] as CashEvent ).amount;
				low = Math.min( low, p );

			}

			const back = Math.min( totalOwed, low - buffer );
			if ( back >= Math.min( 1000, totalOwed ) ) {

				for ( const [ name, amount ] of owed ) {

					const part = back * cashOwed( name, amount ) / totalOwed;
					if ( part <= 0 ) continue;
					owed.set( name, amount - part );
					cash -= part;
					draws.push( { day, kind: 'repay', name, amount: - part } );

				}

			}

		}

		days.push( { day, cash } );

	}

	if ( draws.length ) {

		events.push( ...draws );
		events.sort( byDay );

	}

	const equityUsed = events.filter( ( e ) => e.kind === 'equity' ).reduce( ( a, e ) => a + e.amount, 0 );
	const repaid = - events.filter( ( e ) => e.kind === 'repay' ).reduce( ( a, e ) => a + e.amount, 0 );
	const lastRepay = events.filter( ( e ) => e.kind === 'repay' ).at( - 1 )?.day ?? null;
	const owedAtStart = Object.values( input.owedStart ?? {} ).reduce( ( a, b ) => a + b, 0 );
	const inKindCapital = Object.values( input.kindCapital ?? {} ).reduce( ( a, b ) => a + b, 0 );
	const repayDone = repaid > 0.5 && repaid >= equityUsed + owedAtStart - inKindCapital - 0.5 ? lastRepay : null;
	return { events, days, equityUsed, repaid, repayDone, equityAvailable: pots.reduce( ( a, p ) => a + p.amount, 0 ) };

}

function saleOf<U extends SaleUnit>( unit: U, day: string, terms: PaymentTerms ): Sale<U> {

	const { spa, payments } = paymentsOf( unit.price, day, terms );
	return { unit, day, spa, payments, fixed: Boolean( unit.soldOn ) };

}

/** The cash short of the buffer that the sales do not cover. */
export interface SalesGap {
	day: string;
	amount: number;
	reason: string;
}

/** A sales plan: the sales, the cash, the net position of the investors. */
export interface SalesPlan<U extends SaleUnit = SaleUnit> extends CashResult {
	sales: Sale<U>[];
	gap: SalesGap | null;
	/** the day of the lowest cash */
	low: { day: string, cash: number };
	/** the value of all the units at their price */
	gdv: number;
	/** the cash less all the equity in, by day */
	net: { day: string, net: number }[];
	/** the day from which the net stays at or above zero */
	breakEven: string | null;
	lastDay: string;
	/** the net after the last payment of the last buyer */
	profit: number;
	equityTotal: number;
	/** the money of the buyers in by a day */
	collected: ( before: string ) => number;
	/** the units sold by a day */
	soldBy: ( before: string ) => number;
	milestones: ( SalesMark & { collected: number, sold: number } )[];
}

/** The latest sales that keep the cash at or above the buffer. */
export function solveSales<U extends SaleUnit>( input: SalesInput<U>, { order = 'floor', maxPerMonth = Infinity }: { order?: string, maxPerMonth?: number } = {} ): SalesPlan<Queued<U>> {

	const queue = queueOf( input.units, order );
	const sales = queue.filter( ( u ) => u.soldOn ).map( ( u ) => saleOf( u, u.soldOn as string, input.terms ) );
	const free = queue.filter( ( u ) => ! u.soldOn );
	const buffer = input.buffer ?? 0;
	let last = input.salesFrom ?? input.start;
	let gap: SalesGap | null = null;
	for ( let guard = 0; guard < 500; guard ++ ) {

		const { days } = cashOf( input, sales );
		const short = days.find( ( d ) => d.cash < buffer - 0.5 );
		if ( ! short ) break;
		const unit = free.shift();
		if ( ! unit ) {

			gap = { day: short.day, amount: buffer - short.cash, reason: 'All units are sold and the cash is still short.' };
			break;

		}

		// Sell so that the deposit is in on the short day; never before the last sale or the start.
		let day = addDays( short.day, - ( input.terms.spaDays ?? 0 ) );
		if ( day < last ) day = last;
		// The cap: at most n sales in a 30-day window.
		while ( Number.isFinite( maxPerMonth ) && sales.filter( ( s ) => ! s.fixed && s.day > addDays( day, - 30 ) && s.day <= day ).length >= maxPerMonth ) day = addDays( day, 1 );
		last = day;
		sales.push( saleOf( unit, day, input.terms ) );

	}

	return finish( input, sales, gap );

}

/**
 * The most equity (cap) that still needs a first sale on or before the day: less equity makes
 * the first sale earlier. Bisection on the cap, between 0 and all the investors' money.
 */
export function equityForFirstSale<U extends SaleUnit>( input: SalesInput<U>, day: string, options: { order?: string, maxPerMonth?: number } = {} ): number {

	const total = ( input.equity ?? [] ).reduce( ( a, e ) => a + ( e.amount ?? 0 ), 0 );
	const first = ( cap: number ): string => solveSales( { ...input, equityCap: cap }, options ).sales.find( ( x ) => ! x.fixed )?.day ?? '9999-12-31';
	if ( first( total ) <= day ) return total;
	let lo = 0;
	let hi = total;
	for ( let i = 0; i < 40 && hi - lo > 500; i ++ ) {

		const mid = ( lo + hi ) / 2;
		if ( first( mid ) <= day ) lo = mid;
		else hi = mid;

	}

	return Math.floor( lo / 1000 ) * 1000;

}

/** A rhythm you set: count units each period ('week' | 'month') from a day. */
export function paceSales<U extends SaleUnit>( input: SalesInput<U>, { order = 'floor', count = 1, every = 'month', from = null }: { order?: string, count?: number, every?: string, from?: string | null } = {} ): SalesPlan<Queued<U>> {

	const queue = queueOf( input.units, order );
	const sales = queue.filter( ( u ) => u.soldOn ).map( ( u ) => saleOf( u, u.soldOn as string, input.terms ) );
	let day = from ?? input.salesFrom ?? input.start;
	// A sale each month on the 15th: the SPA (about 30 days later) then falls in the next month every time,
	// so each month has one reservation and one deposit. On the 1st, 31-day months put the SPA in the same month.
	if ( every !== 'week' ) day = `${ day.slice( 0, 8 ) }15`;
	let n = 0;
	const step = every === 'week' ? 7 : null;
	for ( const unit of queue.filter( ( u ) => ! u.soldOn ) ) {

		sales.push( saleOf( unit, day, input.terms ) );
		if ( ++ n % Math.max( 1, count ) === 0 ) day = step ? addDays( day, step ) : nextMonth( day );

	}

	return finish( input, sales, null );

}

function nextMonth( day: string ): string {

	const d = new Date( parseDay( day ) );
	d.setUTCMonth( d.getUTCMonth() + 1 );
	return isoDay( d.getTime() );

}

function finish<V extends SaleUnit>( input: SalesInput, sales: Sale<V>[], gap: SalesGap | null ): SalesPlan<V> {

	sales.sort( ( a, b ) => ( a.day < b.day ? - 1 : 1 ) );
	const cash = cashOf( input, sales );
	const low = cash.days.reduce( ( a, d ) => ( d.cash < a.cash ? d : a ), cash.days[ 0 ] ?? { day: input.start, cash: input.opening ?? 0 } );
	const collected = ( before: string ): number => cash.events.filter( ( e ) => e.unit && e.amount > 0 && e.day <= before ).reduce( ( s, e ) => s + e.amount, 0 );
	const soldBy = ( before: string ): number => sales.filter( ( s ) => s.day <= before ).length;
	const gdv = input.units.reduce( ( s, u ) => s + u.price, 0 );
	if ( ! gap && low.cash < ( input.buffer ?? 0 ) - 0.5 ) gap = { day: low.day, amount: ( input.buffer ?? 0 ) - low.cash, reason: 'The rhythm does not keep the cash above the buffer.' };
	// Net position: the cash less all the equity in (equityIn: paid before the start, plus the draws).
	// Break-even: the day from which the net stays at or above zero, so every investor can have
	// their money back. Profit: the net after the last payment of the last buyer.
	const equityByDay = new Map<string, number>();
	for ( const e of cash.events ) if ( e.kind === 'equity' || e.kind === 'repay' ) equityByDay.set( e.day, ( equityByDay.get( e.day ) ?? 0 ) + e.amount );
	let equity = input.equityIn ?? 0;
	// kindValue: residences handed to shareholders on kindDay (at list price): value, not cash.
	const kind = ( day: string ): number => ( input.kindValue && input.kindDay && day >= input.kindDay ? input.kindValue : 0 );
	const net = cash.days.map( ( d ) => {

		equity += equityByDay.get( d.day ) ?? 0;
		return { day: d.day, net: d.cash - equity + kind( d.day ) };

	} );
	let lastBelow = - 1;
	for ( let i = net.length - 1; i >= 0; i -- ) if ( ( net[ i ] as { net: number } ).net < - 0.5 ) {

		lastBelow = i;
		break;

	}

	const breakEven = lastBelow < 0 ? net[ 0 ]?.day ?? null : net[ lastBelow + 1 ]?.day ?? null;
	const lastDay = cash.days.at( - 1 )?.day ?? input.end;
	return {
		sales, gap, low, gdv, net, breakEven, lastDay, profit: net.at( - 1 )?.net ?? 0, equityTotal: equity,
		...cash,
		collected, soldBy,
		milestones: ( input.marks ?? [] ).map( ( m ) => ( { ...m, collected: collected( m.day ), sold: soldBy( m.day ) } ) ),
	};

}

// --- By week or by month --------------------------------------------------------------------

/** The period of a day: 'YYYY-MM' or the Monday of its week. */
export function periodOf( day: string, zoom: string ): string {

	if ( zoom === 'month' ) return day.slice( 0, 7 );
	const d = new Date( parseDay( day ) );
	const back = ( d.getUTCDay() + 6 ) % 7;
	return isoDay( d.getTime() - back * DAY );

}

export function periodLabel( key: string, zoom: string ): string {

	if ( zoom === 'month' ) return `${ MONTHS[ Number( key.slice( 5, 7 ) ) - 1 ] } ${ key.slice( 2, 4 ) }`;
	return `${ Number( key.slice( 8, 10 ) ) } ${ MONTHS[ Number( key.slice( 5, 7 ) ) - 1 ] } ${ key.slice( 2, 4 ) }`;

}

/** One period of the timeline: out, in by kind, cash at the end, units sold. */
export interface TimelineRow<U extends SaleUnit = SaleUnit> {
	key: string;
	label: string;
	works: number;
	costs: number;
	commission: number;
	equity: number;
	repay: number;
	reservation: number;
	deposit: number;
	/** stage id -> amount */
	stages: Record<string, number>;
	sold: Sale<U>[];
	cash: number;
	out: number;
	sales: number;
	in: number;
	kind: number;
	net: number;
	soldTotal: number;
}

/** Rows by period from start to end: out, in by kind, cash at the end, units sold. */
export function timeline<U extends SaleUnit>( input: SalesInput<U>, plan: { events: CashEvent[], sales: Sale<U>[] }, zoom = 'month' ): TimelineRow<U>[] {

	const keys: string[] = [];
	for ( let d = parseDay( input.start ); d <= parseDay( input.end ); d += DAY ) {

		const k = periodOf( isoDay( d ), zoom );
		if ( keys.at( - 1 ) !== k ) keys.push( k );

	}

	const rows = new Map( keys.map( ( key ) => [ key, { key, label: periodLabel( key, zoom ), works: 0, costs: 0, commission: 0, equity: 0, repay: 0, reservation: 0, deposit: 0, stages: {} as Record<string, number>, sold: [] as Sale<U>[], cash: 0 } ] ) );
	type Row = NonNullable<ReturnType<typeof rows.get>>;
	const rowOf = ( day: string ): Row => rows.get( periodOf( day < input.start ? input.start : day > input.end ? input.end : day, zoom ) ) as Row;
	for ( const e of plan.events ) {

		const r = rowOf( e.day );
		switch ( e.kind ) {

			case 'works': case 'costs': case 'commission': r[ e.kind ] -= e.amount; break;
			case 'repay': r.repay -= e.amount; break;
			case 'equity': case 'reservation': case 'deposit': r[ e.kind ] += e.amount; break;
			default: r.stages[ e.kind ] = ( r.stages[ e.kind ] ?? 0 ) + e.amount;

		}

	}

	for ( const s of plan.sales ) rowOf( s.day ).sold.push( s );
	let cash = input.opening ?? 0;
	let sold = 0;
	let equity = input.equityIn ?? 0;
	return [ ...rows.values() ].map( ( r ) => {

		const out = r.works + r.costs + r.commission;
		const sales = r.reservation + r.deposit + Object.values( r.stages ).reduce( ( a, b ) => a + b, 0 );
		const inflow = r.equity + sales;
		cash += inflow - out - r.repay;
		sold += r.sold.length;
		r.cash = cash;
		equity += r.equity - r.repay;
		const kind = input.kindValue && input.kindDay && periodOf( input.kindDay, zoom ) <= r.key ? input.kindValue : 0;
		return Object.assign( r, { out, sales, in: inflow, kind, net: cash - equity + kind, soldTotal: sold } );

	} );

}
