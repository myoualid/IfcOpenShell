// This file was generated with the assistance of an AI coding tool.
//
// The charts of the business tabs: small SVG charts on one time axis
// (miniChart), and the group of chart tabs with their texts (chartGrid).
// The tabs of a group and the chart shown are view state: not saved.

import { addDays, cashOf, periodLabel, periodOf } from '../../finance/sales-plan.js';
import type { SalesMark, SalesPlan } from '../../finance/sales-plan.js';
import { el } from '../dom.js';
import { dayText, monthsBetween } from './format.js';
import type { Business, PlanInput, QUnit, Row } from './model.js';

/** The colours of the series. */
export const C = { units: 'var(--sr-units)', spend: 'var(--sr-spend)', buyers: 'var(--sr-buyers)', invest: 'var(--sr-paid)', equity: 'var(--sr-equity)', net: 'var(--sr-net)' } as const;

/** Payment stages: one distinct hue each (deposit aqua, frame violet, finishes yellow, handover magenta, keys blue). */
export const STAGE_COLOURS: Readonly<Record<string, string>> = { deposit: 'var(--sr-st1)', superstructure: 'var(--sr-st2)', finishing: 'var(--sr-st3)', handover: 'var(--sr-st4)', keys: 'var(--sr-st5)' }; // five hues, checked for colour-blind separation
const MARK_NAMES: Readonly<Record<string, string>> = { superstructure: 'Frame', finishing: 'Finishes payment', handover: 'Handover', keys: 'Keys' };

/** A line of a legend: its text, its colour, dashed. */
export type Legend = [ string, string, boolean? ];

/** The rows a chart reads: a key of the period and its label. */
interface ChartRow {
	key: string;
	label: string;
}

/** A part of stacked bars or areas. */
interface Part<R> {
	v: ( r: R ) => number;
	color: string;
	down?: boolean;
	opacity?: number;
	name?: string;
}

/** A line, bars, stacked areas or a band between two lines. */
export type Series<R> =
	| { type: 'stack', parts: Part<R>[] }
	| { type: 'bars', parts: Part<R>[], values?: boolean, fmt?: ( v: number ) => string }
	| { type: 'band', top: ( r: R ) => number, bottom: ( r: R ) => number, color: string }
	| { type?: undefined, v: ( r: R ) => number, color: string, width?: number, dash?: string, area?: boolean, step?: boolean, dots?: boolean, name?: string };

/** The geometry of a chart, for the marks drawn after the series. */
export interface ChartGeometry<R> {
	cx: ( i: number ) => number;
	y: ( v: number ) => number;
	rows: R[];
	slot: number;
	pad: { l: number, r: number, t: number, b: number };
	W: number;
	H: number;
}

/** What a chart draws. */
export interface ChartOptions<R> {
	series: Series<R>[];
	fmt?: ( v: number ) => string;
	height?: number;
	labels?: boolean;
	after?: ( ( g: ChartGeometry<R> ) => string ) | null;
	wide?: boolean;
	ends?: boolean;
}

/** The dates and periods of a chart. */
type Axis = { marks: SalesMark[], zoomKey: ( day: string ) => string };

export function ticksOf( lo: number, hi: number, count = 4 ): { step: number, lo: number, hi: number } {

	const raw = ( hi - lo ) / count || 1;
	const p = 10 ** Math.floor( Math.log10( raw ) );
	const step = [ 1, 2, 2.5, 5, 10 ].map( ( k ) => k * p ).find( ( v ) => v >= raw ) ?? 10 * p;
	return { step, lo: Math.floor( lo / step ) * step, hi: Math.ceil( hi / step ) * step };

}

export function rowOfDay( rows: ChartRow[], input: Axis, day: string ): number {

	const key = input.zoomKey( day );
	const i = rows.findIndex( ( _r, j ) => ( rows[ j + 1 ]?.key ?? '9999' ) > key );
	return Math.max( 0, i < 0 ? rows.length - 1 : i );

}

/** One small chart: bars (stacked) and lines on the shared period axis. Returns the SVG and its geometry. */
export function miniChart<R extends ChartRow>( rows: R[], input: Axis, { series, fmt, height = 180, labels = false, after = null, wide = false, ends = false }: ChartOptions<R>, fallback: ( v: number ) => string ): { svg: string, geo: { W: number, pad: { l: number, r: number, t: number, b: number }, slot: number, n: number } } {

	const format = fmt ?? fallback;
	const W = wide ? 1140 : 560;
	const H = height;
	const pad = { l: 54, r: ends ? 132 : 14, t: labels ? 26 : 10, b: 24 };
	const iw = W - pad.l - pad.r;
	const ih = H - pad.t - pad.b;
	const n = Math.max( 1, rows.length );
	const slot = iw / n;
	let lo = 0;
	let hi = 0;
	for ( const sr of series ) {

		for ( const r of rows ) {

			if ( sr.type === 'stack' ) {

				hi = Math.max( hi, sr.parts.reduce( ( a, p ) => a + ( p.down ? 0 : p.v( r ) ), 0 ) );
				lo = Math.min( lo, sr.parts.reduce( ( a, p ) => a + ( p.down ? p.v( r ) : 0 ), 0 ) );
				continue;

			}

			if ( sr.type === 'bars' ) {

				// With the value on each bar: room above the highest bar for its label.
				hi = Math.max( hi, sr.parts.reduce( ( a, p ) => a + Math.max( 0, p.v( r ) || 0 ), 0 ) * ( sr.values ? ( slot < 40 ? 1.28 : 1.12 ) : 1 ) );
				lo = Math.min( lo, sr.parts.reduce( ( a, p ) => a + Math.min( 0, p.v( r ) || 0 ), 0 ) );
				continue;

			}

			const v = sr.type === 'band' ? sr.top( r ) : sr.v( r );
			hi = Math.max( hi, v );
			lo = Math.min( lo, v );

		}

	}

	const t = ticksOf( lo, hi === lo ? lo + 1 : hi );
	const y = ( v: number ): number => pad.t + ih * ( t.hi - v ) / ( t.hi - t.lo );
	const cx = ( i: number ): number => pad.l + ( i + 0.5 ) * slot;
	const parts: string[] = [];
	for ( let v = t.lo; v <= t.hi + t.step / 2; v += t.step ) {

		parts.push( `<line x1="${ pad.l }" x2="${ W - pad.r }" y1="${ y( v ) }" y2="${ y( v ) }" stroke="var(--rv-line)"${ Math.abs( v ) < t.step / 2 ? ' stroke-width="1.6"' : '' }/>` );
		parts.push( `<text x="${ pad.l - 5 }" y="${ y( v ) + 3.5 }" text-anchor="end" font-size="9.5" fill="var(--rv-dim)">${ format( v ) }</text>` );

	}

	for ( const mk of input.marks ) {

		const X = cx( rowOfDay( rows, input, mk.day ) );
		parts.push( `<line x1="${ X }" x2="${ X }" y1="${ pad.t - ( labels ? 6 : 0 ) }" y2="${ H - pad.b }" stroke="var(--rv-dim)" stroke-dasharray="2 3" opacity="0.7"/>` );
		if ( labels ) parts.push( `<text x="${ X }" y="${ pad.t - 10 }" text-anchor="${ mk.id === 'finishing' ? 'end' : mk.id === 'handover' || mk.id === 'keys' ? 'start' : 'middle' }" font-size="9.5" fill="var(--rv-dim)">${ MARK_NAMES[ mk.id ] ?? mk.name }</text>` );

	}

	const bw = Math.max( 1.5, slot * 0.68 );
	for ( const sr of series ) {

		if ( sr.type === 'stack' ) {

			const pos = rows.map( () => 0 );
			const neg = rows.map( () => 0 );
			for ( const p of sr.parts ) {

				const base = rows.map( ( _r, i ) => ( p.down ? neg[ i ] as number : pos[ i ] as number ) );
				const top = rows.map( ( r, i ) => ( base[ i ] as number ) + p.v( r ) );
				rows.forEach( ( _r, i ) => {

					if ( p.down ) neg[ i ] = top[ i ] as number;
					else pos[ i ] = top[ i ] as number;

				} );
				const up = rows.map( ( _r, i ) => `${ cx( i ) },${ y( top[ i ] as number ) }` );
				const down = rows.map( ( _r, i ) => `${ cx( i ) },${ y( base[ i ] as number ) }` ).reverse();
				parts.push( `<polygon points="${ [ ...up, ...down ].join( ' ' ) }" fill="${ p.color }" opacity="${ p.opacity ?? 0.85 }" stroke="var(--rv-solid)" stroke-width="1.5" stroke-linejoin="round"/>` );

			}

			continue;

		}

		if ( sr.type === 'band' ) {

			const top = rows.map( ( r, i ) => `${ cx( i ) },${ y( sr.top( r ) ) }` );
			const bottom = rows.map( ( r, i ) => `${ cx( i ) },${ y( sr.bottom( r ) ) }` ).reverse();
			parts.push( `<polygon points="${ [ ...top, ...bottom ].join( ' ' ) }" fill="${ sr.color }" opacity="0.28"/>` );

		} else if ( sr.type === 'bars' ) {

			rows.forEach( ( r, i ) => {

				let up = 0;
				let down = 0;
				for ( const p of sr.parts ) {

					const v = p.v( r ) || 0;
					if ( Math.abs( v ) < 0.5 ) continue;
					const base = v > 0 ? up : down;
					const top = Math.max( base, base + v );
					const bottom = Math.min( base, base + v );
					parts.push( `<rect x="${ cx( i ) - bw / 2 }" width="${ bw }" y="${ y( top ) }" height="${ Math.max( 0.8, y( bottom ) - y( top ) ) }" fill="${ p.color }" rx="2" stroke="var(--rv-solid)" stroke-width="1.5"/>` );
					if ( v > 0 ) up += v;
					else down += v;

				}

				// The value of the bar above it: upright when the bar is narrow, none when it is too narrow to read.
				if ( sr.values && up > 0.5 && slot >= 12 ) {

					const label = ( sr.fmt ?? format )( up );
					const X = cx( i );
					const Y = y( up ) - 4;
					parts.push( slot < 40
						? `<text transform="translate(${ X + 3.2 } ${ Y }) rotate(-90)" font-size="9.5" font-weight="600" fill="var(--rv-ink)">${ label }</text>`
						: `<text x="${ X }" y="${ Y }" text-anchor="middle" font-size="10" font-weight="600" fill="var(--rv-ink)">${ label }</text>` );

				}

			} );

		} else {

			const pts = rows.map( ( r, i ): [ number, number ] => [ cx( i ), y( sr.v( r ) ) ] );
			const line = sr.step
				? pts.map( ( [ x, yy ], i ) => ( i ? `${ x - slot / 2 },${ ( pts[ i - 1 ] as [ number, number ] )[ 1 ] } ${ x - slot / 2 },${ yy } ${ x },${ yy }` : `${ x - slot / 2 },${ yy } ${ x },${ yy }` ) ).join( ' ' )
				: pts.map( ( p ) => p.join( ',' ) ).join( ' ' );
			if ( sr.area ) parts.push( `<polygon points="${ pts[ 0 ]?.[ 0 ] },${ y( 0 ) } ${ line } ${ pts.at( - 1 )?.[ 0 ] },${ y( 0 ) }" fill="${ sr.color }" opacity="0.16"/>` );
			parts.push( `<polyline points="${ line }" fill="none" stroke="${ sr.color }" stroke-width="${ sr.width ?? 2 }"${ sr.dash ? ` stroke-dasharray="${ sr.dash }"` : '' }/>` );
			if ( sr.dots ) for ( const [ px, py ] of pts ) parts.push( `<circle cx="${ px }" cy="${ py }" r="3" fill="${ sr.color }" stroke="var(--rv-solid)" stroke-width="1.5"/>` );

		}

	}

	const every = Math.max( 1, Math.ceil( n / ( iw / 46 ) ) );
	rows.forEach( ( r, i ) => {

		if ( i % every === 0 ) parts.push( `<text x="${ cx( i ) }" y="${ H - 6 }" text-anchor="middle" font-size="9.5" fill="var(--rv-dim)">${ r.label }</text>` );

	} );
	if ( ends ) {

		// Direct labels at the end of each named line, pushed apart so that they do not touch.
		const lastRow = rows.at( - 1 ) as R;
		const tags = series.filter( ( sr ): sr is Extract<Series<R>, { type?: undefined }> => sr.type === undefined && Boolean( sr.name ) )
			.map( ( sr ) => ( { sr, yy: y( sr.v( lastRow ) ), v: sr.v( lastRow ) } ) ).sort( ( a, b ) => a.yy - b.yy );
		for ( let k = 1; k < tags.length; k ++ ) ( tags[ k ] as { yy: number } ).yy = Math.max( ( tags[ k ] as { yy: number } ).yy, ( tags[ k - 1 ] as { yy: number } ).yy + 14 );
		const X = cx( rows.length - 1 );
		for ( const t2 of tags ) {

			parts.push( `<circle cx="${ X }" cy="${ y( t2.v ) }" r="4" fill="${ t2.sr.color }" stroke="var(--rv-solid)" stroke-width="2"/>` );
			parts.push( `<text x="${ X + 10 }" y="${ t2.yy + 4 }" font-size="11" fill="var(--rv-ink)"><tspan font-weight="700">${ format( t2.v ) }</tspan> <tspan fill="var(--rv-dim)">${ t2.sr.name }</tspan></text>` );

		}

	}

	if ( after ) parts.push( after( { cx, y, rows, slot, pad, W, H } ) );
	parts.push( `<line class="cp-sr-hl" x1="0" x2="0" y1="${ pad.t }" y2="${ H - pad.b }" stroke="var(--rv-ink)" stroke-width="1" opacity="0.5" visibility="hidden"/>` );
	return { svg: `<svg viewBox="0 0 ${ W } ${ H }" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="inherit">${ parts.join( '' ) }</svg>`, geo: { W, pad, slot, n } };

}

export const legendOf = ( items: Legend[] ): HTMLElement => el( 'span', { className: 'cp-sr-legend' }, ...items.map( ( [ t, c, dash ] ) => el( 'span', {}, el( 'i', { style: dash ? { borderTop: `2px dashed ${ c }`, background: 'none', height: '0' } : { background: c } } ), t ) ) );

/** A chart in its holder, with the hover line and the tip under it. */
export function hoverChart<R extends ChartRow>( svg: string, geo: { W: number, pad: { l: number }, slot: number }, rows: R[], idle: string, tipOf: ( r: R ) => string ): [ HTMLElement, HTMLElement ] {

	const holder = el( 'div', { className: 'cp-sr-svg' } );
	holder.innerHTML = svg;
	const tip = el( 'p', { className: 'cp-sr-tip' }, idle );
	const svgEl = holder.firstElementChild as SVGSVGElement;
	const line = svgEl.querySelector( '.cp-sr-hl' ) as SVGLineElement;
	svgEl.addEventListener( 'mousemove', ( e ) => {

		const rect = svgEl.getBoundingClientRect();
		const xv = ( e.clientX - rect.left ) * geo.W / rect.width;
		const k = Math.max( 0, Math.min( rows.length - 1, Math.floor( ( xv - geo.pad.l ) / geo.slot ) ) );
		const X = geo.pad.l + ( k + 0.5 ) * geo.slot;
		line.setAttribute( 'x1', String( X ) );
		line.setAttribute( 'x2', String( X ) );
		line.setAttribute( 'visibility', 'visible' );
		const row = rows[ k ] as R;
		tip.textContent = `${ row.label }: ${ tipOf( row ) }`;

	} );
	svgEl.addEventListener( 'mouseleave', () => {

		line.setAttribute( 'visibility', 'hidden' );
		tip.textContent = idle;

	} );
	return [ holder, tip ];

}

/** A chart of a group, with its texts. */
interface ChartDef {
	tab: string;
	joins?: string;
	title: string;
	question: string;
	height?: number;
	rows?: Row[];
	legend: Legend[];
	chart: ChartOptions<Row>;
	tip: ( r: Row ) => string;
	idle: string;
}

interface ChartText {
	about: string;
	read: string;
}

/** The charts of a tab, one tab each, with one hover line that moves in the chart. */
export function chartGrid( b: Business, rows: Row[], input: PlanInput, result: SalesPlan<QUnit>, invShare = 0, { only = null, tabKey = 'all' }: { only?: string[] | null, tabKey?: string } = {} ): HTMLElement {

	const { s, usd, short } = b;
	let cumOut = 0;
	let cumBuyers = 0;
	let cumEquity = 0;
	let cumRepay = 0;
	let cumDiv = 0;
	let profitSeen = 0;
	let cumDist = 0; // all money paid out of the account to the shareholders, except the investor payback
	const payEvery = s.repay === 'quarter' ? 3 : 1;
	const buffer0 = input.buffer ?? 0;
	// The profit shares are paced: paid only from cash that the rest of the project does not need.
	// lowAfter[ i ]: the lowest daily cash after period i (payback included), before the profit shares.
	const dayLow = new Map<string, number>();
	for ( const d of result.days ?? [] ) {

		const k3 = input.zoomKey( d.day < input.start ? input.start : d.day );
		dayLow.set( k3, Math.min( dayLow.get( k3 ) ?? Infinity, d.cash ) );

	}

	const lowAfter: number[] = new Array( rows.length + 1 ).fill( Infinity );
	for ( let i = rows.length - 1; i >= 0; i -- ) {

		const r = rows[ i ] as Row;
		lowAfter[ i ] = Math.min( lowAfter[ i + 1 ] as number, dayLow.get( r.key ) ?? Infinity, r.cash );

	}

	rows.forEach( ( r, i ) => {

		cumOut += r.out;
		cumBuyers += r.sales;
		cumEquity += r.equity;
		cumRepay += r.repay;
		// Dividends: the investors' share of the profit made to date (net above zero), paid with the paybacks.
		profitSeen = Math.max( profitSeen, r.net - ( r.kind ?? 0 ) ); // residences handed over are not cash
		const last = i === rows.length - 1;
		const payDay = s.repay === 'end' ? last : s.repay !== 'none' && ( last || ( s.zoom === 'month' ? i % payEvery === 0 : true ) );
		// Profit shares of all the shareholders (investors invShare, the first shareholder the rest), as far as the free cash goes.
		const free = Math.min( r.cash, lowAfter[ i + 1 ] as number ) - buffer0 - cumDist;
		const pay = payDay ? Math.max( 0, Math.min( Math.max( 0, profitSeen ) - cumDist, free ) ) : 0;
		r.div = invShare * pay;
		r.divMs = ( 1 - invShare ) * pay;
		cumDist += pay;
		// Last period: the rest goes to the shareholders, so the account closes at zero.
		r.close = last ? Math.max( 0, r.cash - cumDist ) : 0;
		cumDist += r.close;
		cumDiv += r.div;
		Object.assign( r, { cumOut, cumBuyers, cumEquity, cumRepay, cumDiv, cumDist, cumPaid: cumRepay + cumDiv, balance: r.cash - cumDiv, flow: r.sales + r.equity - r.out - r.repay - r.div - r.divMs - r.close, bank: r.cash - cumDist } );

	} );

	// Cash flow plan: the lowest cash of each period (daily), this plan and the same sales with the workbook investor amounts.
	const book = input.holders.reduce( ( a, e ) => a + ( e.plan || 0 ), 0 );
	const limits = input.holders.reduce( ( a, e ) => a + e.amount, 0 );
	const alt = cashOf( { ...input, equityCap: null, equity: input.holders.map( ( e ) => ( { ...e, amount: e.plan || 0 } ) ) }, result.sales );
	const lowOf = ( days: { day: string, cash: number }[] ): number[] => {

		const m3 = new Map<string, number>();
		for ( const d of days ) {

			const k3 = input.zoomKey( d.day < input.start ? input.start : d.day );
			m3.set( k3, Math.min( m3.get( k3 ) ?? Infinity, d.cash ) );

		}

		let carry = input.opening ?? 0;
		return rows.map( ( r ) => {

			const v = m3.get( r.key );
			if ( v != null ) carry = v;
			return v ?? carry;

		} );

	};

	const lowMain = lowOf( result.days );
	const lowAlt = lowOf( alt.days );
	rows.forEach( ( r, i ) => Object.assign( r, { lowMain: lowMain[ i ], lowAlt: lowAlt[ i ] } ) );
	const shortOf = ( days: { day: string, cash: number }[] ): { day: string | null, cash: number } => days.reduce<{ day: string | null, cash: number }>( ( m3, d ) => ( d.cash < m3.cash ? d : m3 ), { cash: Infinity, day: null } );
	const altShort = shortOf( alt.days );
	const mainShort = shortOf( result.days );
	const buffer = input.buffer ?? 0;
	// The second line only when the investor money of the business plan leaves the cash short.
	const twoLines = Math.abs( book - limits ) > 500 && altShort.cash < buffer - 0.5;
	// The investor money needed, as in the tiles and the Investors box.
	const needK = input.target ?? Math.round( result.equityUsed );
	const total = input.units.length;
	const terms = input.terms;
	const upfront = ( saleDay: string ): number => {

		const spa = addDays( saleDay, terms.spaDays ?? 0 );
		return ( terms.deposit ?? 0 ) + terms.stages.reduce( ( a, st ) => a + ( st.day && st.day <= spa ? st.share : 0 ), 0 );

	};

	const avgPrice = input.units.reduce( ( a, u ) => a + u.price, 0 ) / ( total || 1 );
	for ( const r of rows ) {

		r.upfront = upfront( r.key.length === 7 ? `${ r.key }-15` : r.key );
		r.upfrontSold = r.sold.length ? r.sold.reduce( ( a, x ) => a + upfront( x.day ), 0 ) / r.sold.length : 0;

	}

	const lateSold = result.sales.filter( ( x ) => upfront( x.day ) > ( terms.deposit ?? 0 ) + 1e-9 ).length;
	// Spending with its history: the periods before today hold the work done (the programme dates
	// of the complete tasks), then the periods of the plan. The total line starts at the start of works.
	const pastBy = new Map<string, number>();
	for ( const [ day, v ] of input.prog.past ) {

		const k4 = periodOf( day, s.zoom );
		pastBy.set( k4, ( pastBy.get( k4 ) ?? 0 ) + v * input.rate );

	}

	const pastTotal = [ ...pastBy.values() ].reduce( ( a, b2 ) => a + b2, 0 );
	const spendRows: Row[] = [];
	if ( pastBy.size ) {

		const firstKey = ( rows[ 0 ] as Row ).key;
		for ( let d = [ ...pastBy.keys() ].sort()[ 0 ] as string; ; ) {

			const k4 = periodOf( d.length === 7 ? `${ d }-01` : d, s.zoom );
			if ( k4 >= firstKey ) break;
			spendRows.push( historyRow( k4, periodLabel( k4, s.zoom ), pastBy.get( k4 ) ?? 0 ) );
			d = s.zoom === 'month' ? ( k4.endsWith( '-12' ) ? `${ Number( k4.slice( 0, 4 ) ) + 1 }-01` : `${ k4.slice( 0, 5 ) }${ String( Number( k4.slice( 5, 7 ) ) + 1 ).padStart( 2, '0' ) }` ) : addDays( k4, 7 );

		}

	}

	const historyCount = spendRows.length;
	for ( const r of rows ) spendRows.push( Object.assign( Object.create( r ) as Row, { past: pastBy.get( r.key ) ?? 0 } ) );
	let cumAll = 0;
	for ( const r of spendRows ) {

		cumAll += r.past + r.out;
		r.cumAll = cumAll;

	}

	const PAST_COLOUR = 'color-mix(in srgb, var(--sr-sp1) 45%, var(--rv-solid))';
	const stageParts: Part<Row>[] = [
		{ v: ( r ) => r.reservation + r.deposit, color: STAGE_COLOURS.deposit as string, name: 'Deposit' },
		...input.terms.stages.map( ( st ) => ( { v: ( r: Row ) => r.stages[ st.id ] ?? 0, color: STAGE_COLOURS[ st.id ] ?? '#999', name: st.name } ) ),
	];
	// The "Today" line of the spending charts, and the red line of the day the cash is short.
	const todayLine = ( g: ChartGeometry<Row> ): string => {

		if ( ! historyCount ) return '';
		const X = g.pad.l + historyCount * g.slot + ( s.zoom === 'month' ? g.slot * ( Number( input.start.slice( 8, 10 ) ) / 31 ) : 0 );
		return `<line x1="${ X }" x2="${ X }" y1="${ g.pad.t }" y2="${ g.H - g.pad.b }" stroke="var(--rv-ink)" stroke-width="1.2"/><text x="${ X + 5 }" y="${ g.pad.t + 11 }" font-size="10" font-weight="700" fill="var(--rv-ink)">Today</text>`;

	};

	const shortLine = ( g: ChartGeometry<Row> ): string => {

		if ( ! mainShort.day || mainShort.cash >= buffer - 0.5 ) return '';
		const X = g.cx( rowOfDay( g.rows, input, mainShort.day ) );
		return `<line x1="${ X }" x2="${ X }" y1="${ g.pad.t }" y2="${ g.H - g.pad.b }" stroke="var(--rv-bad)" stroke-width="2"/><text x="${ X + 6 }" y="${ g.pad.t + 12 }" font-size="11.5" font-weight="700" fill="var(--rv-ink)">Cash short by ${ usd( buffer - mainShort.cash ) } on ${ dayText( mainShort.day ) }</text>`;

	};

	const defs: ChartDef[] = [
		{
			tab: 'Sales pace', title: 'Sales each month', question: 'How many residences are sold in each period?',
			legend: [[ 'Sold in the period', C.units ]],
			chart: { labels: true, fmt: ( v ) => String( Math.round( v ) ), series: [ { type: 'bars', values: true, parts: [ { v: ( r ) => r.sold.length, color: C.units } ] } ] },
			tip: ( r ) => `${ r.sold.length ? `${ r.sold.map( ( x ) => x.unit.id ).join( ', ' ) } sold` : 'no sale' } · ${ r.soldTotal } of ${ total } sold`,
			idle: `${ total } units, ${ s.mode === 'pace' ? `${ s.count } a ${ s.every }` : 'latest dates' }. Last sale ${ dayText( result.sales.at( - 1 )?.day ) }.`,
		},
		{
			tab: 'Spending', title: 'Spending each month', question: 'How much is spent in each period?',
			rows: spendRows,
			legend: [ ...( pastTotal ? [ [ 'Works done (before today)', PAST_COLOUR ] as Legend ] : [] ), [ 'Construction (works + contingency)', 'var(--sr-sp1)' ], [ 'Sales commission', 'var(--sr-sp3)' ], [ 'Show residence, project contingency, other costs', 'var(--sr-sp2)' ]],
			chart: { labels: true, series: [
				{ type: 'bars', values: true, parts: [ { v: ( r ) => r.past, color: PAST_COLOUR }, { v: ( r ) => r.works, color: 'var(--sr-sp1)' }, { v: ( r ) => r.commission, color: 'var(--sr-sp3)' }, { v: ( r ) => r.costs, color: 'var(--sr-sp2)' } ] },
			], after: todayLine },
			tip: ( r ) => `${ r.past > 0.5 ? `works done ${ short( r.past ) }${ r.out > 0.5 ? ' · ' : '' }` : '' }${ r.out > 0.5 ? `to spend ${ short( r.out ) } (works ${ short( r.works ) }${ r.costs > 0.5 ? ` · other costs ${ short( r.costs ) }` : '' }${ r.commission > 0.5 ? ` · commission ${ short( r.commission ) }` : '' })` : r.past > 0.5 ? '' : 'no spend' } · total ${ short( r.cumAll ) }`,
			idle: '',
		},
		{
			tab: 'Cash flow', title: 'Money in and out each month', question: 'What comes in and goes out in each period?',
			legend: [[ 'Buyer payments', C.buyers ], [ 'Shareholder money in', C.equity ], [ 'Construction (works + contingency)', 'var(--sr-sp1)' ], [ 'Sales commission', 'var(--sr-sp3)' ], [ 'Show residence, project contingency, other costs', 'var(--sr-sp2)' ], [ 'Shareholders: capital back', C.invest ], [ 'Shareholders: profit share', 'var(--sr-net)' ]],
			chart: {
				labels: true, series: [
					{ type: 'bars', parts: [
						{ v: ( r ) => r.sales, color: C.buyers },
						{ v: ( r ) => r.equity, color: C.equity },
						{ v: ( r ) => - r.works, color: 'var(--sr-sp1)' },
						{ v: ( r ) => - r.commission, color: 'var(--sr-sp3)' },
						{ v: ( r ) => - r.costs, color: 'var(--sr-sp2)' },
						{ v: ( r ) => - r.repay, color: C.invest },
						{ v: ( r ) => - ( r.div + r.divMs + r.close ), color: 'var(--sr-net)' },
					] },
				],
				after: shortLine,
			},
			tip: ( r ) => {

				const ins = ( [[ 'buyers', r.sales ], [ 'shareholders', r.equity ]] as [ string, number ][] ).filter( ( [ , v ] ) => v > 0.5 );
				const outs = ( [[ 'construction', r.works ], [ 'commission', r.commission ], [ 'other costs', r.costs ], [ 'capital back', r.repay ], [ 'profit share', r.div + r.divMs + r.close ]] as [ string, number ][] ).filter( ( [ , v ] ) => v > 0.5 );
				return `in ${ short( r.sales + r.equity ) }${ ins.length ? ` (${ ins.map( ( [ a, v ] ) => `${ a } ${ short( v ) }` ).join( ' + ' ) })` : '' } · out ${ short( r.out + r.repay + r.div + r.divMs + r.close ) }${ outs.length ? ` (${ outs.map( ( [ a, v ] ) => `${ a } ${ short( v ) }` ).join( ' + ' ) })` : '' } · cash in the bank ${ short( r.bank ) }`;

			},
			idle: '',
		},
		{
			tab: 'Money in and out', title: '2. Money in and money out', question: 'Is there enough money to build?',
			legend: [[ 'Spent on the works', C.spend ], [ 'Paid by buyers', C.buyers ], [ 'Gap: paid by the shareholders', 'color-mix(in srgb, var(--sr-spend) 35%, transparent)' ], [ 'Shareholder money in', C.equity, true ]],
			chart: { labels: true, series: [
				{ type: 'band', top: ( r ) => r.cumOut, bottom: ( r ) => Math.min( r.cumOut, r.cumBuyers ), color: C.spend },
				{ v: ( r ) => r.cumEquity, color: C.equity, dash: '5 3', name: 'shareholders' },
				{ v: ( r ) => r.cumBuyers, color: C.buyers, name: 'buyers' },
				{ v: ( r ) => r.cumOut, color: C.spend, name: 'spent' },
			] },
			tip: ( r ) => `spent ${ short( r.cumOut ) } · buyers paid ${ short( r.cumBuyers ) } · ${ r.cumOut > r.cumBuyers ? `gap ${ short( r.cumOut - r.cumBuyers ) }` : `buyers ahead by ${ short( r.cumBuyers - r.cumOut ) }` } · shareholder money in ${ short( r.cumEquity ) }`,
			idle: '',
		},
		{
			tab: 'Funding', title: '3. Funding', question: 'Where does the money come from?',
			legend: [[ 'Buyer payments (total)', C.buyers ], [ 'Shareholder money in from today (total)', C.equity ], [ 'Paid to the shareholders: capital + profit (total)', C.equity, true ], [ 'Money in, less paid to the shareholders', 'var(--rv-ink)' ]],
			chart: { labels: true, series: [
				{ v: ( r ) => r.cumBuyers + r.cumEquity - r.cumPaid, color: 'var(--rv-ink)', area: true, width: 2.4, name: 'net money in' },
				{ v: ( r ) => r.cumEquity, color: C.equity, width: 2.2, name: 'shareholders in' },
				{ v: ( r ) => r.cumPaid, color: C.equity, dash: '6 4', width: 2.2, name: 'paid to shareholders' },
				{ v: ( r ) => r.cumBuyers, color: C.buyers, width: 2.2, name: 'buyers' },
			] },
			tip: ( r ) => `buyers ${ short( r.cumBuyers ) } · shareholder money in ${ short( r.cumEquity ) } · paid to the shareholders ${ short( r.cumPaid ) } (capital ${ short( r.cumRepay ) } + profit ${ short( r.cumDiv ) })${ r.repay + r.div > 0.5 ? `, ${ short( r.repay + r.div ) } this period` : '' }`,
			idle: '',
		},
		{
			tab: 'Payback', title: '4. Payback', question: 'When does everyone get their money back?',
			legend: [[ 'Net: cash less the shareholder capital still in', C.net ]],
			chart: {
				labels: true, series: [ { v: ( r ) => r.net, color: C.net, area: true, width: 2.4 } ],
				after: ( g ) => {

					const out: string[] = [];
					if ( result.breakEven ) {

						const X = g.cx( rowOfDay( g.rows, input, result.breakEven ) );
						out.push( `<circle cx="${ X }" cy="${ g.y( 0 ) }" r="4.5" fill="${ C.net }"/><text x="${ X - 6 }" y="${ g.y( 0 ) - 7 }" text-anchor="end" font-size="10" font-weight="700" fill="var(--rv-ink)">Break-even ${ dayText( result.breakEven ) }</text>` );

					}

					const last = g.rows.length - 1;
					out.push( `<text x="${ g.cx( last ) }" y="${ g.y( ( g.rows[ last ] as Row ).net ) - 7 }" text-anchor="end" font-size="10" font-weight="700" fill="var(--rv-ink)">Profit ${ short( result.profit ) }</text>` );
					return out.join( '' );

				},
			},
			tip: ( r ) => `net ${ short( r.net ) }${ r.net >= 0 ? ' (all shareholder capital can be paid back)' : '' }`,
			idle: result.breakEven ? `Below zero: shareholder capital is still in the works. Above zero after ${ dayText( result.breakEven ) }: profit.` : 'The net does not come back above zero.',
		},
		{
			tab: 'Account balance', title: '5. Account balance', question: 'How much money is in the bank account?',
			legend: [[ 'Buyer payments', C.buyers ], [ 'Shareholder money in', C.equity ], [ 'Spent', C.spend ], [ 'Paid to the shareholders', C.invest ], [ 'Account balance', 'var(--rv-ink)' ]],
			chart: { labels: true, series: [
				{ type: 'stack', parts: [
					{ v: ( r ) => r.cumBuyers, color: C.buyers },
					{ v: ( r ) => r.cumEquity, color: C.equity },
					{ v: ( r ) => - r.cumOut, color: C.spend, down: true },
					{ v: ( r ) => - r.cumPaid, color: C.invest, down: true },
				] },
				{ v: ( r ) => r.balance, color: 'var(--rv-ink)', width: 2.6, name: 'balance' },
			] },
			tip: ( r ) => `buyers ${ short( r.cumBuyers ) } + shareholders ${ short( r.cumEquity ) } − spent ${ short( r.cumOut ) } − paid to the shareholders ${ short( r.cumPaid ) } = balance ${ short( r.balance ) }`,
			idle: '',
		},
		{
			tab: 'Buyer payments', title: '6. Buyer payments', question: 'What do buyers pay each period?',
			legend: stageParts.map( ( p ) => [ p.name as string, p.color ] ),
			chart: { labels: true, series: [ { type: 'bars', values: true, parts: stageParts } ] },
			tip: ( r ) => {

				const list = stageParts.map( ( p ): [ string, number ] => [ p.name as string, p.v( r ) ] ).filter( ( [ , v ] ) => v > 0.5 );
				return list.length ? list.map( ( [ a, v ] ) => `${ a } ${ short( v ) }` ).join( ' · ' ) : 'no payment';

			},
			idle: 'The peaks are the catch-up payments of late buyers after the frame and the finishes.',
		},
		{
			tab: 'Price at signing', title: '7. Price at signing', question: 'How much must a new buyer pay at the SPA?',
			legend: [[ 'Share of the price due at the SPA', 'var(--rv-ink)' ], [ 'Units sold in the period', C.units ]],
			chart: { labels: true, fmt: ( v ) => `${ Math.round( v ) }%`, series: [
				{ type: 'bars', parts: [ { v: ( r ) => r.upfrontSold * 100, color: C.units } ] },
				{ v: ( r ) => r.upfront * 100, color: 'var(--rv-ink)', step: true, area: true, name: 'due at the SPA' },
			] },
			tip: ( r ) => `a buyer who signs now pays ${ Math.round( r.upfront * 100 ) }% at the SPA (about ${ short( r.upfront * avgPrice ) } for the average unit)${ r.sold.length ? ` · sold: ${ r.sold.map( ( x ) => x.unit.id ).join( ', ' ) }` : '' }`,
			idle: `${ Math.round( ( terms.deposit ?? 0 ) * 100 ) }% before the frame, then the stages already done are due at the SPA; 100% after the keys. ${ lateSold } of ${ result.sales.length } buyers pay more than the deposit at the SPA.`,
		},
	];
	// What each chart shows, and how to read it with the numbers of this plan.
	const last = rows.at( - 1 ) as Row;
	const first = rows[ 0 ] as Row;
	const handoverDay = input.marks.find( ( m2 ) => m2.id === 'handover' )?.day;
	const keysDay = input.marks.find( ( m2 ) => m2.id === 'keys' )?.day ?? handoverDay;
	const beforeKeys = keysDay ? result.sales.filter( ( x ) => x.day < keysDay ).length : result.sales.length;
	const beforeHandover = handoverDay ? result.sales.filter( ( x ) => x.day < handoverDay ).length : result.sales.length;
	const crossAt = rows.findIndex( ( _r, i ) => rows.slice( i ).every( ( q ) => q.cumBuyers >= q.cumOut ) );
	const gapTop = rows.reduce<{ v: number, r: Row | null }>( ( m2, r ) => ( r.cumOut - r.cumBuyers > m2.v ? { v: r.cumOut - r.cumBuyers, r } : m2 ), { v: 0, r: null } );
	const lumps = rows.filter( ( r ) => r.equity > 0.5 );
	const repays = rows.filter( ( r ) => r.repay > 0.5 );
	const low = rows.reduce( ( m2, r ) => ( r.net < m2.net ? r : m2 ), first );
	const worksEnd = handoverDay ? rows.filter( ( r ) => r.key <= handoverDay.slice( 0, r.key.length ) ) : rows;
	const balLow = worksEnd.length ? worksEnd.slice( 1 ).reduce( ( m2, r ) => ( r.balance < m2.balance ? r : m2 ), worksEnd[ 0 ] as Row ) : null;
	const balTop = rows.reduce( ( m2, r ) => ( r.balance > m2.balance ? r : m2 ), first );
	const worksTotal = rows.reduce( ( a, r ) => a + r.works, 0 );
	const costsTotal = rows.reduce( ( a, r ) => a + r.costs, 0 );
	const commTotal = rows.reduce( ( a, r ) => a + r.commission, 0 );
	const spendTop = rows.reduce( ( m2, r ) => ( r.out > m2.out ? r : m2 ), first );
	const half = rows.find( ( r ) => r.cumOut >= last.cumOut / 2 );
	const bankLow = ( handoverDay ? rows.filter( ( r ) => r.key <= handoverDay.slice( 0, r.key.length ) ) : rows ).slice( 1 ).reduce<{ bank: number, label: string }>( ( m2, r ) => ( r.bank < m2.bank ? r : m2 ), { bank: Infinity, label: '—' } );
	const payTop = rows.reduce( ( m2, r ) => ( r.sales > m2.sales ? r : m2 ), first );
	const pct = ( v: number ): string => `${ Math.round( v * 100 ) }%`;
	const contingencyRate = b.val( input.k.constructionRate );
	const finishing = terms.stages.find( ( x ) => x.id === 'finishing' );
	const texts: ChartText[] = [
		{
			about: 'The bars show the residences sold in each period, with their number. The dotted lines are the payment dates: frame, finishes, handover and keys. The chart below shows the total sold to date.',
			read: `The rhythm is ${ s.mode === 'pace' ? `${ s.count } sale a ${ s.every }` : 'the latest dates that keep the cash above the minimum' }, from ${ dayText( result.sales[ 0 ]?.day ) }. The last of the ${ total } units is sold on ${ dayText( result.sales.at( - 1 )?.day ) }. ${ beforeHandover } units are sold before handover and ${ beforeKeys } before the keys (${ dayText( keysDay ) }). The ${ result.sales.length - beforeKeys } units sold after the keys pay the full price at the SPA. To change the rhythm or the first sale, use the tools row.`,
		},
		{
			about: 'The bars show the construction spend in each period, from the start of works. Left of the "Today" line: the works done, at their BOQ value, on the dates that the programme logic gives (the real dates are not recorded). Right of it: the works still to do with their construction contingency (the same rate in each work package), the project contingency pro rata to the works, the show residence and other costs, and the sales commission paid at each SPA. The value of each bar is above it. The chart below shows the total spent to date. The costs paid before today (land and fees) are not in the chart; what is still to pay of each cost (Spending tab) is.',
			read: `Construction in the business plan: ${ usd( input.planConstruction ?? 0 ) } (BOQ + ${ Math.round( contingencyRate * 1000 ) / 10 }% contingency). Of this, ${ usd( pastTotal || ( input.worksToDate ?? 0 ) ) } of works is done before today${ spendRows[ 0 ]?.history ? `, from ${ spendRows[ 0 ].label }` : '' }, and paid from the ${ short( input.equityIn ) } already funded. Still to spend: works and contingency ${ short( worksTotal ) }, show residence and other costs ${ short( costsTotal ) }, commission ${ short( commTotal ) }, so ${ short( last.cumOut ) } from today and ${ short( pastTotal + last.cumOut ) } with the works done. The highest period is ${ spendTop.label } with ${ short( spendTop.out ) }. ${ half ? `Half of the spend is reached in ${ half.label }. ` : '' }${ handoverDay ? 'After handover, only the commission of the late sales is left.' : '' }`,
		},
		{
			about: 'Each bar is one period. Above zero: the money that comes in, from the buyers (aqua) and the shareholders (blue). Below zero: the money that goes out, for construction (orange), sales commission (violet), show residence and other costs (yellow), the shareholders (light blue: their capital back; green: their profit share). All shareholders follow one rule: they get only the cash that the rest of the project does not need, capital first, shared by what each is owed, then the profit by share. The chart below shows the cash in the bank.',
			read: `${ mainShort.cash < buffer - 0.5 ? `The cash in the bank goes below ${ buffer ? 'the minimum' : 'zero' }: short by ${ usd( buffer - mainShort.cash ) } on ${ dayText( mainShort.day ) } (red line). The works cannot be paid on that day. To close the gap: drag more shareholder money into the months before (Funding tab), sell earlier, or add a loan.` : `The cash in the bank stays above ${ buffer ? 'the minimum' : 'zero' } all the time. It goes down while the works use a shareholder payment, and up when the next lump sum or the buyer stage payments come in. Its lowest point is ${ Math.abs( bankLow.bank ) < 1000 ? 'close to zero' : short( bankLow.bank ) } in ${ bankLow.label }.` } The shareholders get ${ short( last.cumRepay ) } of capital back and ${ short( last.cumDiv + last.close ) } of profit share (Shareholders chart, Funding tab). Then the account is at ${ Math.abs( last.bank ) < 1000 ? 'zero' : short( last.bank ) }.${ twoLines && altShort.cash < buffer - 0.5 ? ` With the saved shareholder amounts (${ short( book ) }), the cash is short by ${ usd( buffer - altShort.cash ) } on ${ dayText( altShort.day ) }.` : '' }`,
		},
		{
			about: 'The orange line is the total spent: works, contingency, show residence and commission. The aqua line is the total paid by the buyers. The orange area is the spend that the buyers did not pay yet: the shareholders pay this gap. The blue dashed line is the shareholder money put in from today.',
			read: `${ gapTop.r ? `The largest gap is ${ short( gapTop.v ) } in ${ gapTop.r.label }. ` : '' }${ crossAt > 0 ? `From ${ ( rows[ crossAt ] as Row ).label }, the buyers have paid more than the works cost, and the gap is closed.` : 'The buyers do not pay more than the works cost in this plan.' }${ rows.every( ( r ) => r.cumEquity >= r.cumOut - r.cumBuyers - 0.5 ) ? ' The blue line is always at or above the gap: the shareholder money comes in before it is needed.' : '' }`,
		},
		{
			about: 'The aqua line is the total paid by the buyers. The solid blue line is the total shareholder money put in from today. The dashed blue line is the total paid to the shareholders: first their capital back, then their share of the profit. The white area is the money in, less the money paid to the shareholders.',
			read: `The shareholders put in ${ short( needK ) } from today in ${ lumps.length } payment${ lumps.length === 1 ? '' : 's' } (${ lumps.map( ( r ) => `${ r.label } ${ short( r.equity ) }` ).join( ', ' ) }), plus ${ short( input.equityIn ) } paid before today. ${ repays.length ? `They get their capital back from ${ ( repays[ 0 ] as Row ).label } to ${ ( repays.at( - 1 ) as Row ).label }, when the cash is more than the rest of the project needs, then the profit: ${ short( last.cumDiv + last.close ) }. In total they get ${ short( last.cumPaid + last.close ) } for ${ short( needK + input.equityIn ) }.` : 'The plan does not pay the shareholders back (⚙ Settings → Pay back the shareholders).' }`,
		},
		{
			about: `The net position: the cash, less the shareholder capital still in (${ short( input.equityIn ) } paid before today, plus the money from today, less the capital paid back). Below zero, the money of the shareholders is still in the works. Above zero, the plan makes a profit.`,
			read: `The lowest point is ${ short( low.net ) } in ${ low.label }. ${ result.breakEven ? `The net comes back to zero on ${ dayText( result.breakEven ) }, ${ monthsBetween( input.start, result.breakEven ) } months from today: from then, all the money put in can be paid back.` : 'The net does not come back to zero.' } The profit after the last buyer payment is ${ short( result.profit ) } on ${ dayText( result.lastDay ) }.`,
		},
		{
			about: `The money in the bank account, and what it is made of. Above zero: the total paid by the buyers (aqua) and by the shareholders from today (blue). Below zero: the total spent on the works and costs (orange) and paid to the shareholders, capital and profit (light blue). The white line is the balance: money in less money out.${ input.opening ? ` It starts with ${ short( input.opening ) } in the bank.` : '' }`,
			read: `${ balLow ? `Up to handover, the balance stays low (${ Math.abs( balLow.balance ) < 1000 ? 'close to zero' : short( balLow.balance ) } in ${ balLow.label }), because each shareholder payment pays only the next months of works. ` : '' }${ repays.length ? `From ${ ( repays[ 0 ] as Row ).label }, the light blue area grows: the shareholders get their capital back, then the profit. ` : '' }${ balTop !== last ? `The balance is highest in ${ balTop.label } with ${ short( balTop.balance ) }. ` : '' } At the end, ${ short( last.balance ) } is not paid out yet; it goes to the shareholders by share in the last period.`,
		},
		{
			about: `What the buyers pay in each period, by payment stage: the reservation and deposit at the SPA, then the frame (violet), finishes (yellow${ finishing?.lead ? `, ${ finishing.lead } month${ finishing.lead > 1 ? 's' : '' } before the end of the finishes` : '' }), handover (magenta) and keys (blue) stages. The keys come after the de-snagging of each residence, the occupancy permit, the utility meters and the title split.`,
			read: `The highest period is ${ payTop.label } with ${ short( payTop.sales ) }${ keysDay && payTop.key === keysDay.slice( 0, payTop.key.length ) ? ': all the earlier buyers pay the keys stage' : keysDay && payTop.key > keysDay.slice( 0, payTop.key.length ) ? ': after the keys, each sale pays the full price at the SPA' : '' }. Before the keys, the peaks come on the stage dates: all the earlier buyers pay that stage on the same day. A buyer who signs after a stage date pays that stage at the SPA (catch-up). The buyers pay ${ short( last.cumBuyers ) } in total.`,
		},
		{
			about: 'The line shows the share of the price that a new buyer must pay at the SPA, if the buyer signs in that period. The bars show the share paid at the SPA by the units that were sold in that period.',
			read: `Before the frame, a buyer pays the ${ pct( terms.deposit ?? 0 ) } deposit at the SPA. After each stage date, that stage is also due at the SPA. After the keys, the full price is due. ${ lateSold } of ${ result.sales.length } buyers pay more than the deposit at the SPA. A high share at signing can make a sale more difficult: an earlier first sale or a faster rhythm makes it lower.`,
		},
	];

	// A chart with a value for each period and a total to date are two charts, one above the other, each
	// with its own scale (the bars are not flattened by the total).
	const follow: [ string, Omit<ChartDef, 'idle'>, ChartText ][] = [
		[ 'Sales pace', {
			tab: 'Total sold', joins: 'Sales pace', title: 'Total sold', question: 'How many residences are sold to date?', height: 230,
			legend: [[ 'Total sold to date', 'var(--rv-ink)' ]],
			chart: { labels: false, fmt: ( v ) => String( Math.round( v ) ), series: [ { v: ( r ) => r.soldTotal, color: 'var(--rv-ink)', step: true, area: true, width: 2.4, name: 'sold' } ] },
			tip: ( r ) => `${ r.soldTotal } of ${ total } sold`,
		}, {
			about: `The total of residences sold to date, out of ${ total }.`,
			read: `${ beforeHandover } of ${ total } are sold before handover (${ dayText( handoverDay ) }) and ${ beforeKeys } before the keys. The last sale is on ${ dayText( result.sales.at( - 1 )?.day ) }.`,
		} ],
		[ 'Spending', {
			tab: 'Total spent', joins: 'Spending', title: 'Total spent to date', question: 'How much is spent in total?', height: 250, rows: spendRows,
			legend: [[ 'Total spent to date', 'var(--rv-ink)' ]],
			chart: { labels: false, series: [ { v: ( r ) => r.cumAll, color: 'var(--rv-ink)', area: true, width: 2.4, name: 'spent' } ], after: todayLine },
			tip: ( r ) => `total spent ${ short( r.cumAll ) }`,
		}, {
			about: 'The total of all the spend to date: the works done before today, then the plan.',
			read: `${ short( pastTotal ) } is spent before today; ${ short( pastTotal + last.cumOut ) } in total at the end. ${ half ? `Half of the spend from today is reached in ${ half.label }.` : '' }`,
		} ],
		[ 'Cash flow', {
			tab: 'Cash in the bank', joins: 'Cash flow', title: 'Cash in the bank', question: 'How much money is in the bank at the end of each period?', height: 250,
			legend: [[ 'Cash in the bank (total in − total out)', 'var(--rv-ink)' ]],
			chart: { labels: false, series: [ { v: ( r ) => r.bank, color: 'var(--rv-ink)', width: 2.4, dots: true, area: true, name: 'in the bank' } ], after: shortLine },
			tip: ( r ) => `cash in the bank ${ short( r.bank ) }`,
		}, {
			about: 'All the money in to date less all the money out to date. It closes at zero.',
			read: mainShort.cash < buffer - 0.5 ? `The cash goes below ${ buffer ? 'the minimum' : 'zero' } on ${ dayText( mainShort.day ) } (red line).` : `The cash stays above ${ buffer ? 'the minimum' : 'zero' }. Its lowest point up to handover is ${ Math.abs( bankLow.bank ) < 1000 ? 'close to zero' : short( bankLow.bank ) } in ${ bankLow.label }.`,
		} ],
	];
	for ( const [ parent, d, tx ] of follow ) {

		const i = defs.findIndex( ( x ) => x.tab === parent );
		if ( i < 0 ) continue;
		defs.splice( i + 1, 0, { idle: '', ...d } );
		texts.splice( i + 1, 0, tx );

	}

	// Buyer payments second, then spending.
	const ORDER = [ 'Sales pace', 'Buyer payments', 'Spending', 'Cash flow', 'Money in and out', 'Funding', 'Payback', 'Account balance', 'Price at signing' ];
	const order = only ?? ORDER;
	// A follow-on chart (joins) goes just after its chart.
	const rank = ( d: ChartDef ): number => ( d.joins ? order.indexOf( d.joins ) + 0.5 : order.indexOf( d.tab ) );
	const pairs = defs.map( ( d, i ): [ ChartDef, ChartText ] => [ d, texts[ i ] as ChartText ] ).filter( ( [ d ] ) => order.includes( d.joins ?? d.tab ) ).sort( ( a, c ) => rank( a[ 0 ] ) - rank( c[ 0 ] ) );
	const shownDefs = pairs.map( ( [ d ] ) => ( { ...d, title: d.title.replace( /^\d+\.\s*/, '' ) } ) ); // the chart tabs carry the numbers
	const shownTexts = pairs.map( ( x ) => x[ 1 ] );
	// One chart tab for each chart, with its follow-on chart under it (never side by side: too narrow).
	const groups: { tab: string, items: number[] }[] = [];
	shownDefs.forEach( ( d, i ) => {

		const prev = groups.at( - 1 );
		if ( prev && d.joins && shownDefs[ prev.items[ 0 ] as number ]?.tab === d.joins ) prev.items.push( i );
		else groups.push( { tab: d.tab, items: [ i ] } );

	} );
	const shown = Math.min( groups.length - 1, Math.max( 0, b.view.chartTabs[ tabKey ] ?? 0 ) );
	const bar = el( 'div', { className: 'cp-sr-tabs', role: 'tablist' } );
	const panel = el( 'section', { className: 'cp-sr-one', role: 'tabpanel' } );
	const column = ( i: number ): HTMLElement => {

		const d = shownDefs[ i ] as ChartDef;
		const text = shownTexts[ i ] as ChartText;
		const list = d.rows ?? rows;
		// Always the full width: a main chart 340 high, a follow-on chart lower.
		const { svg, geo } = miniChart( list, input, { ...d.chart, wide: true, height: d.height ?? 340, ends: true }, short );
		const [ box, tip ] = hoverChart( svg, geo, list, 'Move the pointer on the chart to see the values of a period.', d.tip );
		return el( 'div', { className: 'cp-sr-col' },
			el( 'div', { className: 'cp-sr-mini-head' }, el( 'h4', {}, d.title ), el( 'small', {}, d.question ) ),
			legendOf( d.legend ), box, tip,
			el( 'div', { className: 'cp-sr-about' },
				el( 'div', {}, el( 'b', {}, 'What it shows' ), el( 'p', {}, text.about ) ),
				el( 'div', {}, el( 'b', {}, 'How to read it' ), el( 'p', {}, text.read ) ) ),
		);

	};

	const draw = ( g: number ): void => {

		const items = ( groups[ g ] as { items: number[] } ).items;
		panel.classList.toggle( 'is-stack', items.length > 1 );
		panel.replaceChildren( ...items.map( ( i ) => column( i ) ) );
		[ ...bar.children ].forEach( ( b2, j ) => {

			b2.classList.toggle( 'is-on', j === g );
			b2.setAttribute( 'aria-selected', String( j === g ) );

		} );

	};

	groups.forEach( ( grp, g ) => bar.append( el( 'button', { type: 'button', role: 'tab', className: 'cp-sr-tab', onclick: () => {

		b.view.chartTabs = { ...b.view.chartTabs, [ tabKey ]: g };
		draw( g );

	} }, el( 'span', {}, String( g + 1 ) ), grp.tab ) ) );
	draw( shown );
	if ( groups.length < 2 ) return el( 'div', { className: 'cp-sr-charts' }, panel );
	return el( 'div', { className: 'cp-sr-charts' }, bar, panel );

}

/** A period before today in the spending charts: the works done only. */
function historyRow( key: string, label: string, past: number ): Row {

	return {
		key, label, past, works: 0, commission: 0, costs: 0, out: 0, history: true,
		equity: 0, repay: 0, reservation: 0, deposit: 0, stages: {}, sold: [], cash: 0, sales: 0, in: 0, kind: 0, net: 0, soldTotal: 0,
		div: 0, divMs: 0, close: 0, cumOut: 0, cumBuyers: 0, cumEquity: 0, cumRepay: 0, cumDiv: 0, cumDist: 0, cumPaid: 0, balance: 0, flow: 0, bank: 0,
		lowMain: 0, lowAlt: 0, upfront: 0, upfrontSold: 0, gap: 0, need: 0, needHi: 0, cumAll: 0,
	};

}
