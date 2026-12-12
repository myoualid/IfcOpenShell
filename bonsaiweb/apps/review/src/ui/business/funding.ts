// This file was generated with the assistance of an AI coding tool.
//
// The Funding tab: the minimum required funding, the shareholders (drag the
// money of a month; keep residences for a shareholder), the residences to
// sell and to give back, and the first sale in another month. A drag or a
// choice of residences is one undo step.

import { addDays, paceSales, periodLabel, saleQueue, timeline } from '../../finance/sales-plan.js';
import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { C, chartGrid, hoverChart, legendOf, miniChart, rowOfDay, ticksOf } from './charts.js';
import type { ChartOptions } from './charts.js';
import { add, drawer, gapNote, tile } from './controls.js';
import { dayText } from './format.js';
import type { BusinessData } from './inputs.js';
import { rowsOf } from './model.js';
import type { Business, Holder, Kind, PlanInput, Row, SalesView, Unit } from './model.js';

const HOLDER_COLOURS = [ 'var(--sr-st5)', 'var(--sr-st2)', 'var(--sr-st4)', 'var(--sr-st1)', 'var(--sr-st3)' ];

/** The yearly rate that makes the money in and the money back equal; null when it has no root. */
const irrOf = ( flows: { day: string, a: number }[] ): number | null => {

	const f = flows.filter( ( x ) => Math.abs( x.a ) > 0.5 ).sort( ( a, b ) => ( a.day < b.day ? - 1 : 1 ) );
	if ( ! f.some( ( x ) => x.a > 0 ) || ! f.some( ( x ) => x.a < 0 ) ) return null;
	const t0 = Date.parse( ( f[ 0 ] as { day: string } ).day );
	const npv = ( r: number ): number => f.reduce( ( a, x ) => a + x.a / ( 1 + r ) ** ( ( Date.parse( x.day ) - t0 ) / ( 365.25 * 86400000 ) ), 0 );
	let lo = - 0.99;
	let hi = 50;
	if ( npv( lo ) * npv( hi ) > 0 ) return null;
	for ( let i = 0; i < 120; i ++ ) {

		const mid = ( lo + hi ) / 2;
		if ( npv( lo ) * npv( mid ) <= 0 ) hi = mid;
		else lo = mid;

	}

	return ( lo + hi ) / 2;

};

/** The minimum required funding: the tiles, the formulas, the two charts and the month table. */
function fundingCard( b: Business, { input: base, result }: SalesView ): HTMLElement {

	const { s, usd, short } = b;
	const input: PlanInput = { ...base, zoomKey: ( day ) => day.slice( 0, 7 ) };
	const need = b.fundingNeed( input, result );
	const rows = rowsOf( timeline<Unit>( input, result, 'month' ) );
	// By month: the gap, its running total at the end of the month, and the highest day of the month.
	const hiBy = new Map<string, number>();
	for ( const d of need.days ) {

		const k2 = input.zoomKey( d.day > input.end ? input.end : d.day );
		hiBy.set( k2, Math.max( hiBy.get( k2 ) ?? - Infinity, d.need ) );

	}

	let total = 0;
	for ( const r of rows ) {

		r.gap = r.out - r.sales;
		total += r.gap;
		r.need = total;
		r.needHi = Math.max( hiBy.get( r.key ) ?? - Infinity, total );

	}

	const inPlan = input.holders.reduce( ( a, e ) => a + ( e.plan || 0 ), 0 );
	const short2 = need.minimum - inPlan;
	const split = input.holders.filter( ( e ) => e.key && e.plan > 0.5 ).map( ( e ) => `${ e.name } ${ usd( e.plan ) }${ e.cap != null && e.plan >= e.cap - 0.5 ? ' (its limit)' : '' }` ).join( ' + ' );
	const peakRow = rows[ rowOfDay( rows, input, need.peak.day ) ];
	const rhythm = s.mode === 'pace' ? `${ s.count } sale${ s.count > 1 ? 's' : '' } a ${ s.every } from ${ dayText( result.sales.find( ( x ) => ! x.fixed )?.day ) }` : 'the latest sale dates that keep the cash above the minimum';
	const chart = ( def: ChartOptions<Row>, tipOf: ( r: Row ) => string ): HTMLElement[] => {

		const { svg, geo } = miniChart( rows, input, { fmt: short, ...def, wide: true, labels: true, ends: true }, short );
		return hoverChart( svg, geo, rows, 'Move the pointer on the chart to see the values of a month.', tipOf );

	};

	const GAP = 'color-mix(in srgb, var(--sr-spend) 35%, transparent)';
	const OVER = 'color-mix(in srgb, var(--sr-buyers) 35%, transparent)';
	const formula = ( name: string, html: string, values: string ): HTMLElement => el( 'div', { className: 'cp-bp-formula' }, el( 'span', {}, name ), el( 'code', { innerHTML: html } ), el( 'small', {}, values ) );
	const table = el( 'table', { className: 'cp-cf-table cp-sr-table' },
		el( 'thead', {}, el( 'tr', {}, ...[ 'Month', 'Planned spending S', 'Money from sales B', 'Gap S − B', 'Funding required F = Σ gap (end of month)', 'Highest day of the month' ].map( ( h ) => el( 'th', {}, h ) ) ) ),
		el( 'tbody', {}, ...rows.map( ( r ) => el( 'tr', { className: r === peakRow ? 'cp-sr-pick is-on' : '' },
			el( 'td', {}, r.label ), el( 'td', {}, r.out > 0.5 ? usd( r.out ) : '' ), el( 'td', {}, r.sales > 0.5 ? usd( r.sales ) : '' ),
			el( 'td', { className: r.gap > 0 ? '' : 'is-pos' }, usd( r.gap ) ), el( 'td', {}, el( 'b', {}, usd( r.need ) ) ), el( 'td', {}, usd( r.needHi ) ) ) ) ) );
	return el( 'section', { className: 'cp-bp-card cp-bp-fund' },
		el( 'div', { className: 'cp-sr-mini-head' }, el( 'h3', {}, 'Minimum required funding' ), el( 'small', {}, `From today (${ dayText( input.start ) }) to the last buyer payment (${ dayText( result.lastDay ) }). Sales: ${ rhythm } (Sales pace tab).` ) ),
		el( 'div', { className: 'cp-sr-kpis' },
			tile( 'Minimum required funding', usd( need.minimum ), `highest point of the funding required, on ${ dayText( need.peak.day ) }` ),
			tile( 'Shareholder money from today', usd( inPlan ), short2 > 0.5 ? `short by ${ usd( short2 ) }: ${ split }` : `the minimum: ${ split }`, short2 > 0.5 ),
			tile( 'Gap closed', need.closed ? dayText( need.closed ) : 'not closed', need.closed ? 'from this day, the buyers have paid all the spend' : 'the buyers do not pay all the spend' ),
			tile( 'All funding of the project', usd( input.equityIn + need.minimum ), `${ usd( input.equityIn ) } funded before today + the minimum` ),
		),
		el( 'div', { className: 'cp-bp-formulas' },
			formula( 'Planned spending', 'S(t) = works + contingencies + other costs + sales commission; both contingencies pro rata to the works to come', `month t; ${ usd( need.spend ) } from today to the end` ),
			formula( 'Money from sales', 'B(t) = reservations + deposits + stage payments of the buyers', `month t; ${ usd( need.sales ) } from today to the end` ),
			formula( 'Gap', 'g(t) = S(t) − B(t)', 'above zero: funding goes in; below zero: sales give the funding back' ),
			formula( 'Funding required', 'F(t) = Σ<sub>i = today … t</sub> g(i) = Σ S − Σ B', 'the area between the two curves from today to t' ),
			formula( 'Minimum required funding', 'F<sub>min</sub> = max<sub>t</sub> F(t) + minimum cash − opening cash', `${ usd( need.peak.spend ) } − ${ usd( need.peak.sales ) } = ${ usd( need.peak.need ) } on ${ dayText( need.peak.day ) }; + ${ usd( need.buffer ) } − ${ usd( need.opening ) } = ${ usd( need.minimum ) }` ),
		),
		el( 'h4', { className: 'cp-sr-h' }, 'Spending and sales each month: the area between the curves is the funding' ),
		legendOf( [[ 'Planned spending S', C.spend ], [ 'Money from sales B', C.buyers ], [ 'Area S above B: funding goes in', GAP ], [ 'Area B above S: funding comes back', OVER ]] ),
		...chart( { height: 250, series: [
			{ type: 'band', top: ( r ) => r.out, bottom: ( r ) => Math.min( r.out, r.sales ), color: C.spend },
			{ type: 'band', top: ( r ) => r.sales, bottom: ( r ) => Math.min( r.out, r.sales ), color: C.buyers },
			{ v: ( r ) => r.sales, color: C.buyers, width: 2.2, name: 'sales' },
			{ v: ( r ) => r.out, color: C.spend, width: 2.2, name: 'spending' },
		] }, ( r ) => `spending ${ short( r.out ) } − sales ${ short( r.sales ) } = gap ${ short( r.gap ) }` ),
		el( 'h4', { className: 'cp-sr-h' }, 'Funding required over time: the sum of the gaps' ),
		legendOf( [[ 'Funding required F(t) = Σ gap', C.equity ], ...( inPlan ? [ [ 'Shareholder money from today', 'var(--rv-dim)', true ] as [ string, string, boolean ] ] : [] ) ] ),
		...chart( { height: 250, series: [
			{ v: ( r ) => r.need, color: C.equity, area: true, width: 2.4, name: 'funding required' },
			...( inPlan ? [ { v: () => inPlan, color: 'var(--rv-dim)', dash: '5 3', name: 'in the plan' } ] : [] ),
		], after: ( g ) => {

			const X = g.cx( rowOfDay( g.rows, input, need.peak.day ) );
			const Y = g.y( need.peak.need );
			const left = X > g.W / 2;
			return `<circle cx="${ X }" cy="${ Y }" r="5" fill="${ C.equity }" stroke="var(--rv-solid)" stroke-width="2"/><text x="${ X + ( left ? - 9 : 9 ) }" y="${ Y - 7 }" text-anchor="${ left ? 'end' : 'start' }" font-size="11.5" font-weight="700" fill="var(--rv-ink)">Minimum required funding ${ usd( need.minimum ) } · ${ dayText( need.peak.day ) }</text>`;

		} }, ( r ) => `funding required at the end of the month ${ short( r.need ) } · highest day ${ short( r.needHi ) } · gap of the month ${ short( r.gap ) }` ),
		el( 'details', { className: 'cp-sr-details' }, el( 'summary', {}, 'Month table: S, B, gap and Σ' ), table ),
		el( 'p', { className: 'cp-bp-note' }, `The sum is made by day; the charts and the table show it by month, so the highest day of a month can be above the value at the end of that month. Shareholder money is not in S or B: it is the result. The ${ usd( input.equityIn ) } funded before today paid the land, the fees and the works to date (${ usd( input.paidToDate ) }); the rest (${ usd( input.opening ) }) is the opening cash. Spending: the programme cost to complete at 1 ${ b.modelSymbol } = ${ b.planSymbol }${ input.rate }, the show residence and ${ ( input.commission * 100 ).toFixed( 1 ) }% commission at each SPA. Sales: the payment plan (Payment plan tab) and the sales rhythm (Sales pace tab).` ),
	);

}

/** Residences to sell and residences to give back: the money of each residence, from the bottom: costs, capital back, profit. */
function ladderCard( b: Business, v: SalesView ): HTMLElement {

	const { s, usd } = b;
	const { input } = v;
	const lad = b.ladderOf( input );
	const n = lad.rows.length;
	const timed = b.timedMinimum( input, lad );
	const COLORS = [ 'var(--sr-sp1)', 'var(--sr-paid)', 'var(--sr-net)' ];
	const NAMES = [ 'pays the costs', 'pays the capital back', 'profit' ];
	const cells = lad.rows.map( ( r ) => {

		const stops: string[] = [];
		let at = 0;
		r.parts.forEach( ( p, i ) => {

			if ( p < 0.5 ) return;
			const w = 100 * p / ( r.net || 1 );
			stops.push( `${ COLORS[ i ] } ${ at.toFixed( 1 ) }% ${ ( at + w ).toFixed( 1 ) }%` );
			at += w;

		} );
		const what = r.parts.map( ( p, i ) => ( p > 0.5 ? `${ usd( p ) } ${ NAMES[ i ] }` : null ) ).filter( Boolean ).join( ' · ' );
		const when = r.kept ? `kept: its price at the keys (${ dayText( lad.keysDay ) })` : `${ usd( r.early ) } comes in by the last works (${ dayText( lad.lastCost ) }), ${ usd( r.net - r.early ) } after`;
		const i = lad.rows.indexOf( r );
		const forDates = i >= lad.toCosts && i < ( timed ?? 0 );
		return el( 'div', { className: `cp-lad-cell${ r.kept ? ' is-kept' : '' }${ r.u.soldOn ? ' is-sold' : '' }${ forDates ? ' is-dates' : '' }`, title: `${ forDates ? 'Must be sold for the dates. ' : '' }${ r.u.id } ${ r.u.type }, floor ${ r.u.floor }: ${ usd( r.u.price ) }${ r.kept ? ' (kept, no commission)' : r.u.soldOn ? ' (sold)' : '' }. Brings ${ usd( r.net ) }; ${ when }. ${ what }` },
			el( 'i', { style: { background: `linear-gradient(to top, ${ stops.join( ', ' ) })` } } ),
			el( 'b', {}, r.u.id.replace( /^No\.?\s*/, '' ) ), el( 'small', {}, usd( r.u.price ) ) );

	} );
	// The residences that must be sold: by the dates when that is more than by the money.
	const mustSell = Math.max( lad.toCosts, timed ?? n );
	const handBack = n - mustSell;
	const backValue = lad.rows.slice( mustSell ).reduce( ( a, r ) => a + r.u.price, 0 );
	const ORDER_TEXT: Record<string, string> = { floor: 'lowest floor first', top: 'top floor first', cheap: 'lowest price first', dear: 'highest price first', list: 'unit number' };
	return el( 'section', { className: 'cp-bp-card cp-lad' },
		el( 'div', { className: 'cp-sr-mini-head' }, el( 'h3', {}, 'Residences to sell and residences to give back' ),
			el( 'small', {}, `Together the shareholders own the ${ n } residences. In the sale order, the money of each residence pays the costs first, then the capital back, then the profit.` ) ),
		el( 'div', { className: 'cp-sr-kpis' },
			tile( 'Residences to sell: the money', lad.short > 0.5 ? 'not enough' : `${ lad.toCosts } of ${ n }`, `their installments up to the last works pay the ${ usd( lad.fund ) } of costs that the shareholder capital (${ usd( lad.capital ) }) does not pay`, lad.short > 0.5 ),
			tile( 'Residences to sell: the dates', timed == null ? 'not possible' : `${ timed } of ${ n }`, timed == null ? 'with the shareholder money of this plan, the cash goes below the minimum' : 'with the shareholder money of this plan, on its dates, the cash stays above the minimum', timed == null ),
			tile( 'Can go back to the shareholders', `${ handBack } residences`, `at most, ${ usd( backValue ) } at list price, in place of capital + profit` ),
			tile( 'Profit', usd( lad.profit ), lad.capitalDay ? `all the capital is back on ${ dayText( lad.capitalDay ) } (money of ${ lad.capitalUnit?.id }); the money after it is profit` : 'the capital does not all come back' ),
		),
		el( 'div', { className: 'cp-lad-row' }, ...cells ),
		legendOf( [[ 'Pays the costs: must be sold', COLORS[ 0 ] as string ], [ 'Pays the capital back: sell or give back', COLORS[ 1 ] as string ], [ 'Profit: sell or give back', COLORS[ 2 ] as string ]] ),
		timed != null && timed > lad.toCosts ? el( 'p', { className: 'cp-bp-note' }, `Marked "dates": residences ${ lad.rows.slice( lad.toCosts, timed ).map( ( r ) => r.u.id.replace( /^No\.?\s*/, '' ) ).join( ', ' ) } must also be sold, because their buyer payments pay the works while the building is built. Their money then pays the capital back.` ) : null,
		lad.short > 0.5 ? el( 'p', { className: 'cp-bp-note is-bad' }, `The residences kept for shareholders take ${ usd( lad.short ) } of the money that must pay the costs. Keep fewer residences, or put in more capital.` ) : null,
		el( 'p', { className: 'cp-bp-note' }, `Costs without the commission ${ usd( lad.costs ) } (the business plan). A residence sold brings its installments on the dates of this plan, less ${ ( lad.rate * 100 ).toFixed( 1 ) }% commission at the SPA; a kept one brings its price at the keys (no commission). Only money that comes in by the last works (${ dayText( lad.lastCost ) }) can pay the costs: ${ usd( lad.lateShare ) } of the buyer money comes after (mostly the handover and keys installments), so it can only pay the capital back and the profit. Each bar: its money, from the bottom: costs, capital back, profit. Sale order: ${ ORDER_TEXT[ s.order ] ?? s.order } (Sales pace tab). "The money" adds up the installments in time; "the dates" also needs the cash to stay above the minimum each day. Hover a residence for its amounts.` ) );

}

/** The money of one shareholder by month, and what it gets back. */
interface Lane {
	h: Holder;
	past: number[];
	fut: number[];
	back: number[];
	profit: number[];
	kindArr: number[];
	kind: Kind | undefined;
	stillIn: number[];
	share: number;
	fraction: number;
	sp: { name: string, cap: number, fraction: number, profit: number } | undefined;
	backDone: string | null;
	got: number;
	irr: number | null;
	colour: string;
}

const nextMonth = ( k: string ): string => ( k.endsWith( '-12' ) ? `${ Number( k.slice( 0, 4 ) ) + 1 }-01` : `${ k.slice( 0, 5 ) }${ String( Number( k.slice( 5, 7 ) ) + 1 ).padStart( 2, '0' ) }` );

/**
 * Shareholders: one lane per shareholder on one time axis (months). Above zero: the money it puts in
 * each month (drag a bar of this month or later up or down to change it; grey: paid before today).
 * Below zero: what it gets back (capital back, then its profit share). Line: its capital still in.
 * Table: capital, share, profit and ROI of the plan, and the return per year that the dates give.
 * All shareholders follow the same rules; a drag switches the plan to "As dragged" and every tab follows.
 */
function shareholdersCard( b: Business, v: SalesView ): HTMLElement {

	const { s } = b;
	const { input, result, rows } = v;
	const holders = input.holders;
	const shortC = b.short;
	const money2 = ( x: number ): string => b.usd( x );
	const startMonth = input.start.slice( 0, 7 );
	const mo = ( day: string ): string => day.slice( 0, 7 );
	const first = [ startMonth, ...holders.filter( ( h ) => h.pastDay ).map( ( h ) => mo( h.pastDay as string ) ) ].sort()[ 0 ] as string;
	const lastMonth = mo( [ result.lastDay ?? input.end, input.end ].sort().at( - 1 ) as string );
	const months: string[] = [];
	for ( let k = first; k <= lastMonth; k = nextMonth( k ) ) months.push( k );
	const at = new Map( months.map( ( k, i ) => [ k, i ] ) );
	const capital = ( h: Holder ): number => h.pastAmount + h.future;
	const total = holders.reduce( ( a, h ) => a + capital( h ), 0 ) || 1;
	// The profit paid out each month (all shareholders), from the cash flow of the charts.
	const paidOut = months.map( () => 0 );
	const outDay = new Map<number, string>();
	for ( const r of rows ) {

		const i = at.get( mo( r.key ) );
		const p = ( r.div ?? 0 ) + ( r.divMs ?? 0 ) + ( r.close ?? 0 );
		if ( i == null || p < 0.5 ) continue;
		paidOut[ i ] = ( paidOut[ i ] as number ) + p;
		outDay.set( i, r.key.length === 7 ? `${ r.key }-28` : addDays( r.key, 6 ) );

	}

	// The profit paid in cash: what each is owed in profit, less the part paid in residences.
	const cashProfit = holders.map( ( h ) => Math.max( 0, ( input.split?.of( h.name )?.profit ?? 0 ) - ( input.kinds?.[ h.name ]?.profitInKind ?? 0 ) ) );
	const cashProfitAll = cashProfit.reduce( ( a, c ) => a + c, 0 );
	const lanes: Lane[] = holders.map( ( h, hi ) => {

		const z = (): number[] => months.map( () => 0 );
		const kindArr = z();
		const kind = input.kinds?.[ h.name ];
		const past = z();
		const fut = z();
		const back = z();
		const profit = z();
		const flows: { day: string, a: number }[] = [];
		const addAt = ( list: number[], i: number, x: number ): void => {

			list[ i ] = ( list[ i ] as number ) + x;

		};

		if ( h.pastAmount > 0.5 ) {

			addAt( past, at.get( mo( h.pastDay as string ) ) as number, h.pastAmount );
			flows.push( { day: h.pastDay as string, a: - h.pastAmount } );

		}

		let backDone: string | null = null;
		// Capital paid in residences counts as paid back on the day of the keys.
		let backSum = 0;
		const inKindCap = kind?.capitalInKind ?? 0;
		for ( const e of result.events ) {

			if ( e.name !== h.name ) continue;
			const i = at.get( mo( e.day < input.start ? input.start : e.day ) );
			if ( i == null ) continue;
			if ( e.kind === 'equity' ) {

				addAt( fut, i, e.amount );
				flows.push( { day: e.day, a: - e.amount } );

			} else if ( e.kind === 'repay' ) {

				addAt( back, i, - e.amount );
				backSum -= e.amount;
				flows.push( { day: e.day, a: - e.amount } );
				if ( ! backDone && backSum + inKindCap >= capital( h ) - Math.max( 0.5, inKindCap ? 200 : 0 ) ) backDone = e.day;

			}

		}

		if ( inKindCap > 0.5 && input.kindDay && ( ! backDone || backDone < input.kindDay ) && backSum + inKindCap >= capital( h ) - Math.max( 0.5, inKindCap ? 200 : 0 ) ) backDone = input.kindDay;
		const share = capital( h ) / total;
		const sp = input.split?.of( h.name );
		const fraction = sp?.fraction ?? share;
		const cashFraction = cashProfitAll > 0.5 ? ( cashProfit[ hi ] as number ) / cashProfitAll : fraction;
		if ( kind && kind.value > 0.5 && input.kindDay ) {

			addAt( kindArr, at.get( mo( input.kindDay ) ) ?? months.length - 1, kind.value );
			flows.push( { day: input.kindDay, a: kind.value } );

		}

		paidOut.forEach( ( p, i ) => {

			profit[ i ] = p * cashFraction;
			if ( p > 0.5 ) flows.push( { day: outDay.get( i ) as string, a: p * cashFraction } );

		} );
		let still = 0;
		const stillIn = months.map( ( _k, i ) => ( still += ( past[ i ] as number ) + ( fut[ i ] as number ) - ( back[ i ] as number ) ) );
		const got = back.reduce( ( a, c ) => a + c, 0 ) + profit.reduce( ( a, c ) => a + c, 0 ) + ( kind?.value ?? 0 );
		return { h, past, fut, back, profit, kindArr, kind, stillIn, share, fraction, sp, backDone, got, irr: irrOf( flows ), colour: HOLDER_COLOURS[ h.index % HOLDER_COLOURS.length ] as string };

	} );

	// One scale for all the lanes, so that the amounts compare.
	const hiV = Math.max( 50000, ...lanes.flatMap( ( l ) => [ ...l.stillIn, ...months.map( ( _k, i ) => ( l.past[ i ] as number ) + ( l.fut[ i ] as number ) ) ] ) ) * 1.18;
	const loV = - Math.max( 1, ...lanes.flatMap( ( l ) => months.map( ( _k, i ) => ( l.back[ i ] as number ) + ( l.profit[ i ] as number ) + ( l.kindArr[ i ] as number ) ) ) ) * 1.1;
	const W = 1140;
	const H = 230;
	const pad = { l: 60, r: 170, t: 14, b: 22 };
	const iw = W - pad.l - pad.r;
	const ih = H - pad.t - pad.b;
	const slot = iw / months.length;
	const bw = Math.max( 3, slot * 0.66 );
	const y = ( val2: number ): number => pad.t + ih * ( hiV - val2 ) / ( hiV - loV );
	const cx = ( i: number ): number => pad.l + ( i + 0.5 ) * slot;
	const ticks = ticksOf( loV, hiV, 4 );
	const startIndex = at.get( startMonth ) ?? 0;
	const snap = ( a: number ): number => Math.round( a / ( a >= 50000 ? 5000 : 1000 ) ) * ( a >= 50000 ? 5000 : 1000 );
	const label = ( k: string ): string => periodLabel( k, 'month' );
	const NS = 'http://www.w3.org/2000/svg';

	// A drag: auto mode becomes "as dragged", from the amounts by month of this plan.
	const commit = ( name: string, month: string, amount: number ): void => {

		let tranches = s.tranches;
		const change: BusinessData = {};
		if ( s.fundMode !== 'manual' ) {

			tranches = Object.fromEntries( lanes.map( ( l ) => [ l.h.name, Object.fromEntries( months.map( ( k, i ): [ string, number ] => [ k, Math.round( l.fut[ i ] as number ) ] ).filter( ( [ k, a ] ) => a > 0.5 && k >= startMonth ) ) ] ) );
			change.fundMode = 'manual';

		}

		const next = { ...( tranches[ name ] ?? {} ) };
		if ( amount > 0.5 ) next[ month ] = amount;
		else delete next[ month ];
		b.edit( { ...change, tranches: { ...tranches, [ name ]: next } } );

	};

	const idle = 'Drag a bar of this month or later up or down to change the money of that month. Every tab follows.';
	const tip = el( 'p', { className: 'cp-sr-tip' }, idle );
	const laneSvg = ( l: Lane, last: boolean ): HTMLElement => {

		const p: string[] = [];
		for ( let t2 = ticks.lo; t2 <= ticks.hi + ticks.step / 2; t2 += ticks.step ) {

			if ( t2 < loV - 1 || t2 > hiV + 1 ) continue;
			p.push( `<line x1="${ pad.l }" x2="${ W - pad.r }" y1="${ y( t2 ) }" y2="${ y( t2 ) }" stroke="var(--rv-line)"${ Math.abs( t2 ) < ticks.step / 2 ? ' stroke-width="1.6"' : '' }/>` );
			p.push( `<text x="${ pad.l - 6 }" y="${ y( t2 ) + 3.5 }" text-anchor="end" font-size="9.5" fill="var(--rv-dim)">${ shortC( t2 ) }</text>` );

		}

		// Before today: a light band (not draggable).
		if ( startIndex > 0 ) p.push( `<rect x="${ pad.l }" y="${ pad.t }" width="${ startIndex * slot }" height="${ ih }" fill="rgba(var(--rv-tint),0.04)"/>` );
		for ( const mk of input.marks ) {

			const i = at.get( mo( mk.day ) );
			if ( i != null ) p.push( `<line x1="${ cx( i ) }" x2="${ cx( i ) }" y1="${ pad.t }" y2="${ H - pad.b }" stroke="var(--rv-dim)" stroke-dasharray="2 3" opacity="0.5"/>` );

		}

		months.forEach( ( _k, i ) => {

			const x = cx( i ) - bw / 2;
			const pa = l.past[ i ] as number;
			const fu = l.fut[ i ] as number;
			if ( pa > 0.5 ) p.push( `<rect x="${ x }" width="${ bw }" y="${ y( pa ) }" height="${ y( 0 ) - y( pa ) }" rx="2" fill="color-mix(in srgb, ${ l.colour } 35%, var(--rv-solid))" stroke="var(--rv-solid)" stroke-width="1.2"/>` );
			if ( fu > 0.5 ) p.push( `<rect class="cp-sh-bar" x="${ x }" width="${ bw }" y="${ y( pa + fu ) }" height="${ y( pa ) - y( pa + fu ) }" rx="2" fill="${ l.colour }" stroke="var(--rv-solid)" stroke-width="1.2"/>` );
			if ( pa + fu > 0.5 && slot >= 26 ) p.push( `<text x="${ cx( i ) }" y="${ y( pa + fu ) - 4 }" text-anchor="middle" font-size="9.5" font-weight="650" fill="var(--rv-ink)">${ shortC( pa + fu ) }</text>` );
			const bk = l.back[ i ] as number;
			const pr = l.profit[ i ] as number;
			if ( bk > 0.5 ) p.push( `<rect x="${ x }" width="${ bw }" y="${ y( 0 ) }" height="${ y( - bk ) - y( 0 ) }" rx="2" fill="var(--sr-paid)" stroke="var(--rv-solid)" stroke-width="1.2"/>` );
			if ( pr > 0.5 ) p.push( `<rect x="${ x }" width="${ bw }" y="${ y( - bk ) }" height="${ y( - bk - pr ) - y( - bk ) }" rx="2" fill="var(--sr-net)" stroke="var(--rv-solid)" stroke-width="1.2"/>` );
			const kv = l.kindArr[ i ] as number;
			if ( kv > 0.5 ) {

				p.push( `<rect x="${ x }" width="${ bw }" y="${ y( - bk - pr ) }" height="${ y( - bk - pr - kv ) - y( - bk - pr ) }" rx="2" fill="var(--sr-units)" stroke="var(--rv-solid)" stroke-width="1.2"/>` );
				p.push( `<text x="${ cx( i ) }" y="${ y( - bk - pr - kv ) + 12 }" text-anchor="middle" font-size="9.5" font-weight="650" fill="var(--rv-ink)">${ l.kind?.units.length } res.</text>` );

			}

		} );
		// The capital still in: a step line.
		const pts = l.stillIn.map( ( val2, i ) => `${ cx( i ) - slot / 2 },${ y( i ? l.stillIn[ i - 1 ] as number : 0 ) } ${ cx( i ) - slot / 2 },${ y( val2 ) } ${ cx( i ) + slot / 2 },${ y( val2 ) }` ).join( ' ' );
		p.push( `<polyline points="${ pts }" fill="none" stroke="var(--rv-ink)" stroke-width="1.8" opacity="0.85"/>` );
		const every = Math.max( 1, Math.ceil( months.length / ( iw / 46 ) ) );
		if ( last ) months.forEach( ( k, i ) => {

			if ( i % every === 0 ) p.push( `<text x="${ cx( i ) }" y="${ H - 6 }" text-anchor="middle" font-size="9.5" fill="var(--rv-dim)">${ label( k ) }</text>` );

		} );
		const X = W - pad.r + 14;
		p.push( `<text x="${ X }" y="${ pad.t + 16 }" font-size="13" font-weight="700" fill="var(--rv-ink)">${ l.h.name }</text>` );
		p.push( `<text x="${ X }" y="${ pad.t + 34 }" font-size="11" fill="var(--rv-dim)">in <tspan font-weight="700" fill="var(--rv-ink)">${ shortC( capital( l.h ) ) }</tspan> · ${ ( l.share * 100 ).toFixed( 1 ) }%</text>` );
		p.push( `<text x="${ X }" y="${ pad.t + 50 }" font-size="11" fill="var(--rv-dim)">back <tspan font-weight="700" fill="var(--rv-ink)">${ shortC( l.got ) }</tspan></text>` );
		if ( l.h.cap != null && s.fundMode !== 'manual' ) p.push( `<text x="${ X }" y="${ pad.t + 66 }" font-size="10.5" fill="var(--rv-dim)">${ l.h.cap > 0.5 ? `limit ${ shortC( l.h.cap ) }` : 'no more money' }</text>` );
		p.push( `<rect class="cp-sh-live" x="0" y="0" width="0" height="0" rx="2" fill="${ l.colour }" stroke="var(--rv-ink)" stroke-width="1.5" visibility="hidden"/><text class="cp-sh-live-t" font-size="11" font-weight="700" fill="var(--rv-ink)" text-anchor="middle" visibility="hidden"></text>` );
		p.push( `<line class="cp-sr-hl" x1="0" x2="0" y1="${ pad.t }" y2="${ H - pad.b }" stroke="var(--rv-ink)" stroke-width="1" opacity="0.4" visibility="hidden"/>` );
		const holder = el( 'div', { className: 'cp-sr-svg cp-sh-lane' } );
		holder.innerHTML = `<svg viewBox="0 0 ${ W } ${ last ? H : H - pad.b + 6 }" width="100%" xmlns="${ NS }" font-family="inherit">${ p.join( '' ) }</svg>`;
		const svg = holder.firstElementChild as SVGSVGElement;
		const live = svg.querySelector( '.cp-sh-live' ) as SVGRectElement;
		const liveT = svg.querySelector( '.cp-sh-live-t' ) as SVGTextElement;
		const hl = svg.querySelector( '.cp-sr-hl' ) as SVGLineElement;
		const toSvg = ( e: PointerEvent ): { x: number, y: number } => {

			const r = svg.getBoundingClientRect();
			return { x: ( e.clientX - r.left ) * W / r.width, y: ( e.clientY - r.top ) * W / r.width };

		};

		const colOf = ( x: number ): number => Math.max( 0, Math.min( months.length - 1, Math.floor( ( x - pad.l ) / slot ) ) );
		const amountAt = ( yy: number, i: number ): number => Math.max( 0, snap( loV + ( hiV - loV ) * ( pad.t + ih - yy ) / ih - ( l.past[ i ] as number ) ) );
		let drag: { i: number } | null = null;
		const show = ( i: number, a: number ): void => {

			const base = l.past[ i ] as number;
			const top = y( base + a );
			live.setAttribute( 'x', String( cx( i ) - bw / 2 ) );
			live.setAttribute( 'width', String( bw ) );
			live.setAttribute( 'y', String( Math.min( top, y( base ) ) ) );
			live.setAttribute( 'height', String( Math.max( 1, Math.abs( y( base ) - top ) ) ) );
			live.setAttribute( 'visibility', 'visible' );
			liveT.setAttribute( 'x', String( cx( i ) ) );
			liveT.setAttribute( 'y', String( Math.max( 11, top - 6 ) ) );
			liveT.textContent = `${ label( months[ i ] as string ) } ${ shortC( a ) }`;
			liveT.setAttribute( 'visibility', 'visible' );

		};

		svg.addEventListener( 'pointerdown', ( e ) => {

			const q = toSvg( e );
			const i = colOf( q.x );
			if ( q.x < pad.l || q.x > W - pad.r || ( months[ i ] as string ) < startMonth ) return;
			drag = { i };
			svg.setPointerCapture( e.pointerId );
			show( i, amountAt( q.y, i ) );
			e.preventDefault();

		} );
		svg.addEventListener( 'pointermove', ( e ) => {

			const q = toSvg( e );
			if ( drag ) return show( drag.i, amountAt( q.y, drag.i ) );
			const i = colOf( q.x );
			const inside = q.x >= pad.l && q.x <= W - pad.r;
			hl.setAttribute( 'x1', String( cx( i ) ) );
			hl.setAttribute( 'x2', String( cx( i ) ) );
			hl.setAttribute( 'visibility', inside ? 'visible' : 'hidden' );
			svg.style.cursor = inside && ( months[ i ] as string ) >= startMonth ? 'ns-resize' : 'default';
			tip.textContent = inside ? `${ l.h.name }, ${ label( months[ i ] as string ) }: in ${ shortC( ( l.past[ i ] as number ) + ( l.fut[ i ] as number ) ) }${ ( l.past[ i ] as number ) > 0.5 ? ' (before today)' : '' } · capital back ${ shortC( l.back[ i ] as number ) } · profit ${ shortC( l.profit[ i ] as number ) }${ ( l.kindArr[ i ] as number ) > 0.5 ? ` · residences ${ l.kind?.units.map( ( u ) => u.id ).join( ', ' ) } (${ shortC( l.kindArr[ i ] as number ) })` : '' } · capital still in ${ shortC( l.stillIn[ i ] as number ) }` : idle;

		} );
		const end = ( e: PointerEvent, ok: boolean ): void => {

			if ( ! drag ) return;
			const { i } = drag;
			drag = null;
			live.setAttribute( 'visibility', 'hidden' );
			liveT.setAttribute( 'visibility', 'hidden' );
			if ( ! ok ) return;
			const a = amountAt( toSvg( e ).y, i );
			if ( Math.abs( a - ( l.fut[ i ] as number ) ) > 0.5 ) commit( l.h.name, months[ i ] as string, a );

		};

		svg.addEventListener( 'pointerup', ( e ) => end( e, true ) );
		svg.addEventListener( 'pointercancel', ( e ) => end( e, false ) );
		svg.addEventListener( 'pointerleave', () => {

			if ( ! drag ) {

				hl.setAttribute( 'visibility', 'hidden' );
				tip.textContent = idle;

			}

		} );
		return holder;

	};

	const plain = b.shareholders();
	const pct = ( x: number | null | undefined ): string => ( x == null ? '—' : `${ ( x * 100 ).toFixed( 1 ) }%` );
	const fromToday = holders.reduce( ( a, h ) => a + h.future, 0 );
	const status = result.gap
		? el( 'span', { className: 'cp-bp-badge is-bad' }, `Cash short by ${ money2( result.gap.amount ) } on ${ dayText( result.gap.day ) }` )
		: el( 'span', { className: 'cp-bp-badge is-ok' }, `✓ The money pays the works all the time · ${ money2( fromToday ) } from today (minimum ${ money2( input.target ?? 0 ) })` );

	const modeSeg = el( 'div', { className: 'cp-review-seg' },
		...[[ 'auto', 'Fit to the funding need' ], [ 'manual', 'As dragged' ]].map( ( [ id, text ] ) => el( 'button', { type: 'button', className: ( s.fundMode ?? 'auto' ) === id ? 'is-on' : '', title: id === 'auto' ? 'Each shareholder pays when the cash would go below the minimum, in the draw order, up to its limit (⚙ Settings)' : 'The amounts by month that you drag', onclick: () => {

			if ( id === 'manual' && s.fundMode !== 'manual' ) commit( lanes[ 0 ]?.h.name ?? '', '0000-00', 0 );
			else b.edit( { fundMode: id } );

		} }, text ) ) );
	const table = el( 'table', { className: 'cp-cf-table cp-sr-table cp-sh-table' },
		el( 'thead', {}, el( 'tr', {}, ...[ 'Shareholder', 'Before today', 'From today', 'Capital', 'Share', 'Profit', 'ROI', 'Capital back by', 'Paid out in total', 'Return per year' ].map( ( x, i ) => el( 'th', { className: i ? 'is-num' : '' }, x ) ) ) ),
		el( 'tbody', {}, ...lanes.map( ( l ) => {

			const row = plain.find( ( r ) => r.name.trim() === l.h.name );
			return el( 'tr', {},
				el( 'td', {}, el( 'span', { className: 'cp-pp-dot', style: { background: l.colour } } ), el( 'b', {}, l.h.name ) ),
				el( 'td', { className: 'is-num' }, l.h.pastAmount > 0.5 ? money2( l.h.pastAmount ) : '—' ),
				el( 'td', { className: 'is-num' }, l.h.future > 0.5 ? money2( l.h.future ) : '—' ),
				el( 'td', { className: 'is-num' }, el( 'b', {}, money2( capital( l.h ) ) ) ),
				el( 'td', { className: 'is-num' }, pct( l.share ) ),
				el( 'td', { className: 'is-num' }, money2( row?.profit ?? 0 ) ),
				el( 'td', { className: 'is-num' }, pct( row?.roi ) ),
				el( 'td', { className: 'is-num' }, l.backDone ? dayText( l.backDone ) : s.repay === 'none' ? '—' : 'at the end' ),
				el( 'td', { className: 'is-num' }, money2( l.got ) ),
				el( 'td', { className: 'is-num', title: 'The yearly rate that makes the money in and the money back (capital and profit, on their dates) equal. Money that stays in longer earns less per year.' }, el( 'b', {}, pct( l.irr ) ) ) );

		} ) ) );

	/**
	 * The popup to keep residences for one shareholder: each residence with its number and price, a tick to keep
	 * it, the running total of the ticked ones, and what is left in cash. A residence sold or kept for another
	 * shareholder cannot be ticked; the total cannot go above what the shareholder is owed.
	 */
	function reservePicker( l: Lane, limit: number, lanesAll: Lane[], all: Unit[] ): void {

		const name = l.h.name;
		const keptBy = new Map<string, string>();
		for ( const o of lanesAll ) if ( o.h.name !== name ) for ( const u of o.kind?.units ?? [] ) keptBy.set( u.id, o.h.name );
		const chosen = new Set( ( s.reserve[ name ] ?? [] ).filter( ( id ) => all.some( ( u ) => u.id === id ) ) );
		const free = ( u: Unit ): boolean => ! u.soldOn && ! keptBy.has( u.id );
		const dlg = el( 'dialog', { className: 'cp-sh-dlg' } );
		const body = el( 'tbody' );
		const summary = el( 'p', { className: 'cp-sh-sum' } );
		const apply = el( 'button', { type: 'button', className: 'cp-review-icon is-on' }, 'Apply' );
		const draw = (): void => {

			let run = 0;
			body.replaceChildren( ...all.map( ( u ) => {

				const on = chosen.has( u.id );
				if ( on ) run += u.price;
				const status = u.soldOn ? `Sold ${ dayText( u.soldOn ) }` : keptBy.has( u.id ) ? `Kept for ${ keptBy.get( u.id ) }` : '';
				const box = el( 'input', { type: 'checkbox', checked: on, disabled: ! free( u ), 'aria-label': `Keep ${ u.id } for ${ name }`, onchange: ( e: Event ) => {

					if ( ( e.target as HTMLInputElement ).checked ) chosen.add( u.id );
					else chosen.delete( u.id );
					draw();

				} } );
				return el( 'tr', { className: `${ on ? 'is-on' : '' }${ free( u ) ? '' : ' is-off' }`, onclick: ( e: Event ) => {

					if ( e.target !== box && free( u ) ) box.click();

				} },
				el( 'td', {}, box ), el( 'td', {}, el( 'b', {}, u.id ) ), el( 'td', {}, u.type ), el( 'td', { className: 'is-num' }, String( u.floor ) ),
				el( 'td', { className: 'is-num' }, u.area ? `${ Math.round( u.area ) } m²` : '' ), el( 'td', { className: 'is-num' }, money2( u.price ) ),
				el( 'td', { className: 'is-num' }, on ? el( 'b', {}, money2( run ) ) : '' ), el( 'td', { className: 'cp-sh-st' }, status ) );

			} ) );
			const over = run - limit;
			const used = limit > 0.5 ? Math.min( 1, run / limit ) : 0;
			summary.className = `cp-sh-sum${ over > 0.5 ? ' is-bad' : '' }`;
			summary.replaceChildren(
				el( 'b', {}, `${ chosen.size } residence${ chosen.size === 1 ? '' : 's' } · ${ money2( run ) }` ),
				` of ${ money2( limit ) } capital + profit · `,
				over > 0.5 ? el( 'b', {}, `${ money2( over ) } above what ${ name } gets back` ) : el( 'b', {}, `${ pct( used ) } of the payback in residences` ),
				over > 0.5 ? '' : ` · rest in cash ${ money2( limit - run ) }` );
			// The residences still for sale must pay the costs that the shareholder capital does not pay.
			const fund = b.ladderOf( input, [ ...keptBy.keys(), ...chosen ] );
			if ( fund.short > 0.5 ) summary.append( el( 'br' ), el( 'b', { className: 'is-bad' }, `The residences left for sale do not pay the costs: ${ money2( fund.short ) } short. Keep fewer residences.` ) );
			summary.classList.toggle( 'is-bad', over > 0.5 || fund.short > 0.5 );
			apply.disabled = over > 0.5 || fund.short > 0.5;

		};

		const close = (): void => {

			dlg.close();
			dlg.remove();

		};

		apply.addEventListener( 'click', () => {

			const reserve = { ...s.reserve, [ name ]: [ ...chosen ] };
			if ( ! chosen.size ) delete reserve[ name ];
			close();
			b.edit( { reserve } );

		} );
		dlg.append(
			el( 'div', { className: 'cp-sh-dlg-head' }, el( 'h3', {}, `Residences kept for ${ name }` ),
				el( 'small', {}, `${ name } gets back ${ money2( limit ) }: capital ${ money2( capital( l.h ) ) } + profit ${ money2( limit - capital( l.h ) ) }, in cash or in residences. Each residence counts as sold at its list price, so it settles that much of the payback; the rest is paid in cash. The residences left for sale must still pay the costs. Handed over at the keys (${ dayText( input.marks.find( ( x ) => x.id === 'keys' )?.day ?? input.end ) }).` ) ),
			el( 'div', { className: 'cp-sh-dlg-list' }, el( 'table', { className: 'cp-cf-table cp-sr-table' },
				el( 'thead', {}, el( 'tr', {}, ...[ '', 'Residence', 'Type', 'Floor', 'Area', 'Price', 'Running total', '' ].map( ( h2, i ) => el( 'th', { className: i >= 3 && i <= 6 ? 'is-num' : '' }, h2 ) ) ) ), body ) ),
			summary,
			el( 'div', { className: 'cp-sh-dlg-foot' },
				el( 'button', { type: 'button', className: 'cp-review-icon', title: 'Tick residences from the end of the sale order, while the total stays within the payback and the residences left for sale pay the costs', onclick: () => {

					chosen.clear();
					let sum = 0;
					for ( const u of saleQueue( all.filter( free ), s.order ).reverse() ) if ( sum + u.price <= limit + 0.5 && b.ladderOf( input, [ ...keptBy.keys(), ...chosen, u.id ] ).short <= 0.5 ) {

						chosen.add( u.id );
						sum += u.price;

					}

					draw();

				} }, 'Fill up to the payback' ),
				el( 'button', { type: 'button', className: 'cp-review-icon', onclick: () => {

					chosen.clear();
					draw();

				} }, 'Clear' ),
				el( 'span', { className: 'cp-review-spacer' } ),
				el( 'button', { type: 'button', className: 'cp-review-icon', onclick: close }, 'Cancel' ),
				apply ) );
		dlg.addEventListener( 'cancel', ( e ) => {

			e.preventDefault();
			close();

		} );
		draw();
		( document.querySelector( '.cp-review' ) ?? document.body ).append( dlg );
		dlg.showModal();

	}

	// Value and residences: what each share is worth in the project, in residences of the average price.
	const all = input.allUnits ?? input.units;
	const gdv = all.reduce( ( a, u ) => a + u.price, 0 );
	const avgPrice = gdv / ( all.length || 1 );
	const resText = ( x: number ): string => `${ ( x / avgPrice ).toFixed( 1 ) }`;
	const owedOf = ( l: Lane ): number => capital( l.h ) + Math.max( 0, l.sp?.profit ?? 0 );
	const owedAll = lanes.reduce( ( a, l ) => a + owedOf( l ), 0 );
	const valueTable = el( 'table', { className: 'cp-cf-table cp-sr-table cp-sh-table' },
		el( 'thead', {}, el( 'tr', {}, ...( [
			[ 'Shareholder' ], [ 'Share of capital' ],
			[ 'Share of project value', `Share of capital × the sales value of all ${ all.length } residences (${ money2( gdv ) })` ],
			[ '≈ residences', `At the average price ${ money2( avgPrice ) }` ],
			[ 'Owed: capital + profit', 'What the shareholder gets out of the project: its capital back and its share of the profit' ],
			[ '≈ residences', `At the average price ${ money2( avgPrice ) }` ],
			[ 'Residences kept', 'Residences kept from the sale for this shareholder, handed over at the keys in place of cash' ], [ 'Value', 'List price of the residences kept' ],
			[ 'Payback in residences', 'Value kept ÷ (capital + profit)' ], [ 'Paid in cash', 'Capital back and profit in cash, from the cash flow: capital + profit less the residences kept' ],
		] as [ string, string? ][] ).map( ( [ x, tip2 ], i ) => el( 'th', { className: i ? 'is-num' : '', title: tip2 ?? '' }, x ) ) ) ),
		el( 'tbody', {}, ...lanes.map( ( l ) => {

			const pv = l.share * gdv;
			const owed = owedOf( l );
			const k = l.kind;
			return el( 'tr', {},
				el( 'td', {}, el( 'span', { className: 'cp-pp-dot', style: { background: l.colour } } ), el( 'b', {}, l.h.name ) ),
				el( 'td', { className: 'is-num' }, pct( l.share ) ),
				el( 'td', { className: 'is-num' }, money2( pv ) ),
				el( 'td', { className: 'is-num' }, resText( pv ) ),
				el( 'td', { className: 'is-num' }, el( 'b', {}, money2( owed ) ) ),
				el( 'td', { className: 'is-num' }, el( 'b', {}, resText( owed ) ) ),
				el( 'td', { className: 'is-num' }, el( 'span', { className: 'cp-sh-kept' },
					k ? k.units.map( ( u ) => u.id.replace( /^No\.?\s*/, '' ) ).join( ', ' ) : '',
					el( 'button', { type: 'button', className: 'cp-review-icon', title: `Choose the residences kept for ${ l.h.name }`, onclick: () => reservePicker( l, owedOf( l ), lanes, all ) }, k ? 'Change' : 'Reserve…' ) ) ),
				el( 'td', { className: 'is-num' }, k ? money2( k.value ) : '—' ),
				el( 'td', { className: 'is-num' }, k ? pct( k.used ) : '—' ),
				el( 'td', { className: 'is-num' }, money2( l.got - ( k?.value ?? 0 ) ) ) );

		} ) ),
		el( 'tfoot', {}, el( 'tr', {},
			el( 'td', {}, el( 'b', {}, 'All shareholders' ) ), el( 'td', { className: 'is-num' }, '100%' ),
			el( 'td', { className: 'is-num' }, el( 'b', {}, money2( gdv ) ) ), el( 'td', { className: 'is-num' }, el( 'b', {}, String( all.length ) ) ),
			el( 'td', { className: 'is-num' }, el( 'b', {}, money2( owedAll ) ) ), el( 'td', { className: 'is-num' }, el( 'b', {}, resText( owedAll ) ) ),
			el( 'td', { className: 'is-num' }, input.kindValue ? `${ Object.values( input.kinds ?? {} ).reduce( ( a, k ) => a + k.units.length, 0 ) } of ${ all.length }` : '' ),
			el( 'td', { className: 'is-num' }, input.kindValue ? money2( input.kindValue ) : '' ),
			el( 'td', { className: 'is-num' }, input.kindValue ? pct( input.kindValue / ( owedAll || 1 ) ) : '' ),
			el( 'td', { className: 'is-num' }, el( 'b', {}, money2( lanes.reduce( ( a, l ) => a + l.got - ( l.kind?.value ?? 0 ), 0 ) ) ) ) ) ) );
	return el( 'section', { className: 'cp-bp-card cp-sh' },
		el( 'div', { className: 'cp-sr-mini-head' }, el( 'h3', {}, 'Shareholders' ), modeSeg, status ),
		legendOf( [[ 'Money in (drag)', HOLDER_COLOURS[ 0 ] as string ], [ 'Paid before today', `color-mix(in srgb, ${ HOLDER_COLOURS[ 0 ] } 35%, var(--rv-solid))` ], [ 'Capital back', 'var(--sr-paid)' ], [ 'Profit share', 'var(--sr-net)' ], ...( input.kindValue ? [ [ 'Paid in residences', 'var(--sr-units)' ] as [ string, string ] ] : [] ), [ 'Capital still in', 'var(--rv-ink)' ]] ),
		...lanes.map( ( l, i ) => laneSvg( l, i === lanes.length - 1 ) ),
		tip,
		table,
		el( 'h4', { className: 'cp-sr-h' }, 'Value and residences' ),
		valueTable );

}

/** The same rhythm from other start months: the equity it needs (with no limit on the investors). */
function startTable( b: Business, input: PlanInput ): HTMLElement {

	const { s, usd, short } = b;
	const open = { ...input, equityCap: null, equity: [ { name: 'Equity', amount: 1e12, day: input.start } ] };
	const handover = input.marks.find( ( mk ) => mk.id === 'handover' )?.day ?? input.end;
	const first = new Date( Date.parse( `${ input.start.slice( 0, 7 ) }-01T00:00:00Z` ) );
	const rows: { from: string, need: number, last: string | undefined, before: number, breakEven: string | null, profit: number }[] = [];
	for ( let i = 1; i <= 9; i ++ ) {

		const d = new Date( first );
		d.setUTCMonth( d.getUTCMonth() + i );
		const from = d.toISOString().slice( 0, 10 );
		const r = paceSales( open, { order: s.order, count: s.count, every: s.every, from } );
		const free = r.sales.filter( ( x ) => ! x.fixed );
		rows.push( { from, need: Math.ceil( r.equityUsed / 1000 ) * 1000, last: free.at( - 1 )?.day, before: r.sales.filter( ( x ) => x.day < handover ).length, breakEven: r.breakEven, profit: r.profit } );

	}

	// What the shareholders can give from today: the sum of their limits (one with no limit: no ceiling).
	const pool = input.holders.reduce( ( a, e ) => a + ( e.cap ?? Infinity ), 0 );
	const current = ( s.from ?? input.start ).slice( 0, 7 );
	return el( 'div', { className: 'cp-sr-starts' },
		el( 'h4', { className: 'cp-sr-h' }, `Start month: ${ s.count } sale${ s.count > 1 ? 's' : '' } a ${ s.every } (click a row to use it)` ),
		el( 'table', { className: 'cp-cf-table cp-sr-table' },
			el( 'thead', {}, el( 'tr', {}, ...[ 'First sale', 'Investor money needed', 'Last sale', 'Sold before handover', 'Break-even', 'Profit' ].map( ( h ) => el( 'th', {}, h ) ) ) ),
			el( 'tbody', {}, ...rows.map( ( r ) => el( 'tr', {
				className: `cp-sr-pick${ r.from.slice( 0, 7 ) === current ? ' is-on' : '' }${ r.need > pool + 0.5 ? ' is-short' : '' }`,
				title: r.need > pool + 0.5 ? `More than the shareholders can give (${ usd( pool ) })` : '',
				onclick: () => b.edit( { from: r.from } ),
			}, el( 'td', {}, dayText( r.from ) ), el( 'td', {}, el( 'b', {}, usd( r.need ) ) ), el( 'td', {}, dayText( r.last ) ), el( 'td', {}, `${ r.before } of ${ input.units.length }` ), el( 'td', {}, dayText( r.breakEven ) ), el( 'td', {}, short( r.profit ) ) ) ) ) ) );

}

/** The Funding tab. */
export function renderFunding( b: Business, m: Review | null ): HTMLElement {

	if ( ! m ) return el( 'div', { className: 'cp-sr2' } );
	const v = b.salesView( m );
	const { input, result, rows } = v;
	// The charts first: they compute the payouts by period that the Shareholders card shows.
	const charts = chartGrid( b, rows, input, result, v.invShare, { only: [ 'Funding', 'Payback' ], tabKey: 'funding' } );
	return add( el( 'div', { className: 'cp-sr2' } ),
		drawer( b, v, 'funding' ),
		gapNote( b, result ),
		fundingCard( b, v ),
		shareholdersCard( b, v ), ladderCard( b, v ), charts,
		b.s.mode === 'pace' ? el( 'details', { className: 'cp-sr-details' }, el( 'summary', {}, 'What if the first sale is in another month?' ), startTable( b, input ) ) : null,
	);

}
