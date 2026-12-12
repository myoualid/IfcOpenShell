// This file was generated with the assistance of an AI coding tool.
//
// Cash flow planning: the cost to complete of the programme by month, from the
// project review, with the contingency and the cumulative cost. It gives a chart
// (an SVG string) for the review and an A3 page that the page saves as a PDF.
//
// The method:
//   done         the work done: budget x completion of each task, spread evenly over its working
//                days to the status date (complete tasks keep their dates and their logic)
//   works        each task that is not complete: its budget spread evenly over its working days
//   contingency  the contingency of the cost plan: none spent, one amount on the day after the last works
//                (contingencyAt 'prorata': phased pro rata to the works of each month)
//   cumulative   from zero at the first month: done, then works + contingency month by month
//
//   const data = inCurrency( cashFlow( review, { calendar, currency: '€' } ), { symbol: '$', rate: 1.1 } );
//   const svg = cashFlowSvg( data, { width, height, theme: SCREEN } );   a string
//   await saveCashFlowPdf( data, { title, fileName } );

import { jpegPdf, savePdf, svgToJpeg } from './pdf.js';

const parse = ( day: string ): number => Date.parse( `${ day }T00:00:00Z` );
const iso = ( ms: number ): string => new Date( ms ).toISOString().slice( 0, 10 );
const DAY = 86400000;
const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];
const monthLabel = ( key: string ): string => `${ MONTHS[ Number( key.slice( 5, 7 ) ) - 1 ] } ${ key.slice( 2, 4 ) }`;
const FONT = 'Montserrat, \'Segoe UI\', system-ui, sans-serif';

/** A task of the review, with the fields the cash flow reads. Days are 'YYYY-MM-DD'. */
export interface CashFlowTask {
	id: string;
	name: string;
	start?: string | null;
	finish?: string | null;
	/** 0 to 1 */
	completion?: number | null;
	cost?: { budget?: number | null } | null;
}

/** The project review, with the fields the cash flow reads. */
export interface CashFlowReview {
	tasks?: CashFlowTask[] | null;
	statusDate?: string | null;
	today?: string | null;
	start?: string | null;
	finish?: string | null;
	cost?: {
		total?: { actual?: number | null, budget?: number | null } | null;
		contingency?: { remaining?: number | null } | null;
	} | null;
}

/** The working days of the site, else every day but Sunday. */
export interface WorkCalendar {
	isWorkday?: ( day: string ) => boolean;
}

export interface CashFlowOptions {
	calendar?: WorkCalendar | null;
	/** the symbol written in front of the amounts */
	currency?: string;
	/** 'end': the contingency is one amount after the last works; else pro rata to the works */
	contingencyAt?: string;
	/** the ids of the milestone tasks that the chart marks; none when not given */
	milestones?: RegExp | null;
	/** the ids of the milestones not to mark */
	skip?: string[];
}

/** A task's share of a month. */
export interface CashFlowTaskAmount {
	id: string;
	name: string;
	amount: number;
}

/** One month. key: 'YYYY-MM'. */
export interface CashFlowRow {
	key: string;
	label: string;
	done: number;
	works: number;
	contingency: number;
	total: number;
	cumulative: number;
	tasks: CashFlowTaskAmount[];
}

/** A date marked on the chart. */
export interface CashFlowMark {
	id: string;
	name: string;
	day: string;
	kind: 'milestone' | 'tranche';
}

/** The cash flow by month. */
export interface CashFlowData {
	/** the symbol in front of the amounts */
	currency: string;
	/** the code of the currency, when inCurrency gave one */
	code?: string | null;
	rate: number;
	status: string;
	start?: string | null;
	finish?: string | null;
	toDate: number;
	/** the cost to date that the programme does not date: the start of the cumulative line */
	before: number;
	remaining: number;
	contingency: number;
	/** the day of the contingency, when it is one amount */
	contingencyDay: string | null;
	total: number;
	budget: number;
	rows: CashFlowRow[];
	peak: CashFlowRow;
	marks: CashFlowMark[];
}

/** The colours of the chart. */
export interface CashFlowTheme {
	done: string;
	bg: string;
	ink: string;
	dim: string;
	grid: string;
	works: string;
	contingency: string;
	line: string;
	marker: string;
	tranche: string;
}

export const SCREEN: CashFlowTheme = { done: '#7fbf6a', bg: 'transparent', ink: '#f3f4ea', dim: 'rgba(243,244,234,0.58)', grid: 'rgba(228,230,208,0.14)', works: '#2a9d8f', contingency: 'rgba(243,244,234,0.35)', line: '#d6e632', marker: 'rgba(243,244,234,0.45)', tranche: '#f2b84b' };
export const SCREEN_DAY: CashFlowTheme = { done: '#6aa84f', bg: 'transparent', ink: '#1d2430', dim: 'rgba(29,36,48,0.76)', grid: 'rgba(29,36,48,0.12)', works: '#1f8275', contingency: 'rgba(29,36,48,0.5)', line: '#1f3a5f', marker: 'rgba(29,36,48,0.76)', tranche: '#9a5b00' };
export const PRINT: CashFlowTheme = { done: '#6aa84f', bg: '#ffffff', ink: '#1f3a5f', dim: '#555555', grid: '#d9d9d9', works: '#2a9d8f', contingency: '#c8c8c8', line: '#1f3a5f', marker: '#999999', tranche: '#c77d14' };

const escape = ( text: unknown ): string => String( text ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );

/** Monthly cash flow of a review; null when no task with a budget is left to do. */
export function cashFlow( review: CashFlowReview | null | undefined, { calendar = null, currency = '', contingencyAt = 'end', milestones = null, skip = [] }: CashFlowOptions = {} ): CashFlowData | null {

	if ( ! review?.tasks?.length ) return null;
	const workday = calendar?.isWorkday;
	const isWorkday = workday ? ( day: string ): boolean => workday.call( calendar, day ) : ( day: string ): boolean => new Date( parse( day ) ).getUTCDay() !== 0;
	const status = review.statusDate ?? review.today ?? '';
	const works = new Map<string, number>(); // month -> amount to complete
	const done = new Map<string, number>(); // month -> amount done
	const byTask = new Map<string, Map<string, CashFlowTaskAmount>>(); // month -> id -> amount of the task
	let worksEnd = status; // the last day with works to do
	const spread = ( t: CashFlowTask, amount: number, from: string, to: string, into: Map<string, number> ): void => {

		const days: string[] = [];
		for ( let d = parse( from ); d <= parse( to ); d += DAY ) if ( isWorkday( iso( d ) ) ) days.push( iso( d ) );
		if ( ! days.length ) days.push( to > from ? to : from );
		const last = days[ days.length - 1 ] as string;
		if ( into === works && last > worksEnd ) worksEnd = last;
		for ( const day of days ) {

			const key = day.slice( 0, 7 );
			into.set( key, ( into.get( key ) ?? 0 ) + amount / days.length );
			let list = byTask.get( key );
			if ( ! list ) byTask.set( key, list = new Map() );
			let row = list.get( t.id );
			if ( ! row ) list.set( t.id, row = { id: t.id, name: t.name, amount: 0 } );
			row.amount += amount / days.length;

		}

	};

	for ( const t of review.tasks ) {

		const budget = t.cost?.budget ?? 0;
		if ( ! budget || ! t.start || ! t.finish ) continue;
		const completion = Math.min( 1, Math.max( 0, t.completion ?? 0 ) );
		// Done: over the days of the task to the status date. To complete: over the days after it.
		if ( completion > 0 ) spread( t, budget * completion, t.start <= status ? t.start : status, t.finish < status ? t.finish : status, done );
		if ( completion < 1 ) spread( t, budget * ( 1 - completion ), t.start > status ? t.start : iso( parse( status ) + DAY ), t.finish, works );

	}

	if ( ! works.size ) return null;
	const contingency = review.cost?.contingency?.remaining ?? 0;
	// The contingency as one amount: the month of the day after the last works.
	const contingencyDay = iso( parse( worksEnd ) + DAY );
	const lump = contingencyAt === 'end' && contingency > 0 ? contingencyDay.slice( 0, 7 ) : null;
	const keys = [ ...new Set( [ ...works.keys(), ...done.keys(), ...( lump ? [ lump ] : [] ) ] ) ].sort();
	const firstKey = keys[ 0 ] as string;
	const lastKey = keys[ keys.length - 1 ] as string;
	const months: string[] = [];
	for ( let y = Number( firstKey.slice( 0, 4 ) ), m = Number( firstKey.slice( 5, 7 ) ); ; m ++ ) {

		if ( m > 12 ) {

			m = 1;
			y ++;

		}

		const key = `${ y }-${ String( m ).padStart( 2, '0' ) }`;
		months.push( key );
		if ( key >= lastKey ) break;

	}

	const remaining = [ ...works.values() ].reduce( ( a, b ) => a + b, 0 );
	// The cost to date: the work done in the months. A cost to date that the programme does not
	// date (no complete task with dates) is the start of the cumulative line.
	const dated = [ ...done.values() ].reduce( ( a, b ) => a + b, 0 );
	const toDate = dated || ( review.cost?.total?.actual ?? 0 );
	const before = toDate - dated;
	let run = before;
	const rows = months.map( ( key ): CashFlowRow => {

		const w = works.get( key ) ?? 0;
		const dn = done.get( key ) ?? 0;
		const c = lump ? ( key === lump ? contingency : 0 ) : remaining ? contingency * w / remaining : 0;
		run += dn + w + c;
		return { key, label: monthLabel( key ), done: dn, works: w, contingency: c, total: dn + w + c, cumulative: run, tasks: [ ...( byTask.get( key )?.values() ?? [] ) ].sort( ( a, b ) => b.amount - a.amount ) };

	} );
	const marks: CashFlowMark[] = [];
	if ( milestones ) for ( const t of review.tasks ) if ( milestones.test( t.id ) && t.finish && ! skip.includes( t.id ) ) marks.push( { id: t.id, name: t.name, day: t.finish, kind: 'milestone' } );
	// Loan tranche dates: found by the name of the task, because a code can also be the one of a package milestone.
	for ( const t of review.tasks ) if ( /^Loan tranche/i.test( t.name ?? '' ) && t.finish ) marks.push( { id: t.id, name: t.name, day: t.finish, kind: 'tranche' } );
	const peak = rows.reduce( ( a, r ) => ( r.total > a.total ? r : a ), rows[ 0 ] as CashFlowRow );
	return {
		currency, rate: 1, status, start: review.start, finish: review.finish, toDate, before, remaining, contingency, contingencyDay: lump ? contingencyDay : null,
		total: run, budget: review.cost?.total?.budget ?? run, rows, peak, marks: marks.sort( ( a, b ) => ( a.day < b.day ? - 1 : 1 ) ),
	};

}

/** The cash flow in another currency: every amount times rate (units for one unit of the cost plan). */
export function inCurrency( data: CashFlowData | null, { symbol, code = null, rate = 1 }: { symbol: string, code?: string | null, rate?: number } ): CashFlowData | null {

	if ( ! data || rate === 1 && ! code ) return data;
	const k = ( v: number ): number => v * rate;
	return {
		...data, currency: symbol, code, rate,
		toDate: k( data.toDate ), before: k( data.before ?? 0 ), remaining: k( data.remaining ), contingency: k( data.contingency ), total: k( data.total ), budget: k( data.budget ),
		rows: data.rows.map( ( r ) => ( { ...r, done: k( r.done ?? 0 ), works: k( r.works ), contingency: k( r.contingency ), total: k( r.total ), cumulative: k( r.cumulative ), tasks: r.tasks.map( ( t ) => ( { ...t, amount: k( t.amount ) } ) ) } ) ),
		peak: { ...data.peak, total: k( data.peak.total ) },
	};

}

/** An amount in millions, with the currency symbol. */
export function millions( data: { currency: string }, value: number ): string {

	const m = value / 1e6;
	return `${ data.currency }${ m.toFixed( Math.abs( m ) < 10 ? 3 : 2 ) }M`;

}

function niceStep( max: number, ticks = 5 ): number {

	const raw = max / ticks;
	const p = 10 ** Math.floor( Math.log10( raw ) );
	return [ 1, 2, 2.5, 5, 10 ].map( ( k ) => k * p ).find( ( s ) => s >= raw ) ?? NaN;

}

export interface CashFlowSvgOptions {
	width?: number;
	height?: number;
	theme?: CashFlowTheme;
	/** the size of the text, px */
	font?: number;
	x0?: number;
	y0?: number;
	/** true: an <svg> element; false: its content, to put in another SVG */
	standalone?: boolean;
	/** 'both' (the A3 page: bars and the cumulative line, two scales), 'bars' (each month, with its value) or 'line' (the cumulative cost alone) */
	part?: 'both' | 'bars' | 'line';
}

/** The chart as an SVG string. The screen shows 'bars' and 'line' as two charts. */
export function cashFlowSvg( data: CashFlowData, { width = 1000, height = 380, theme = SCREEN, font = 12, x0 = 0, y0 = 0, standalone = true, part = 'both' }: CashFlowSvgOptions = {} ): string {

	const bars = part !== 'line';
	const line = part !== 'bars';
	const pad = { left: 62 * font / 12, right: ( part === 'both' ? 74 : 24 ) * font / 12, top: 16 + font * ( part === 'line' ? 3 : 9 ), bottom: font * 3.2 };
	const W = width - pad.left - pad.right;
	const H = height - pad.top - pad.bottom;
	const n = data.rows.length;
	const slot = W / n;
	// The value on each bar needs room above the highest bar.
	const barMax = Math.max( ...data.rows.map( ( r ) => r.total ) ) * ( part === 'bars' ? 1.16 : 1 );
	const barStep = niceStep( barMax );
	const barTop = Math.ceil( barMax / barStep ) * barStep;
	const cumStep = niceStep( data.total );
	const cumTop = Math.ceil( data.total * 1.08 / cumStep ) * cumStep;
	const X = ( i: number ): number => x0 + pad.left + slot * ( i + 0.5 );
	const Yb = ( v: number ): number => y0 + pad.top + H * ( 1 - v / barTop );
	const Yc = ( v: number ): number => y0 + pad.top + H * ( 1 - v / cumTop );
	const firstRow = data.rows[ 0 ] as CashFlowRow;
	const lastRow = data.rows[ n - 1 ] as CashFlowRow;
	const first = parse( `${ firstRow.key }-01` );
	const end = Date.UTC( Number( lastRow.key.slice( 0, 4 ) ), Number( lastRow.key.slice( 5, 7 ) ), 1 );
	const Xd = ( day: string ): number => x0 + pad.left + W * ( parse( day ) - first ) / ( end - first );
	const out: string[] = [];
	const text = ( x: number, y: number, s: string, { size = font, fill = theme.ink, anchor = 'middle', weight = 400, rotate = null }: { size?: number, fill?: string, anchor?: string, weight?: number, rotate?: number | null } = {} ): void => {

		out.push( `<text x="${ x.toFixed( 1 ) }" y="${ y.toFixed( 1 ) }" font-size="${ size }" fill="${ fill }" text-anchor="${ anchor }" font-weight="${ weight }"${ rotate != null ? ` transform="rotate(${ rotate } ${ x.toFixed( 1 ) } ${ y.toFixed( 1 ) })"` : '' }>${ escape( s ) }</text>` );

	};

	// grid and axes (the line alone: its own scale at the left)
	const [ gTop, gStep, gY ] = bars ? [ barTop, barStep, Yb ] : [ cumTop, cumStep, Yc ];
	for ( let v = 0; v <= gTop + 1e-6; v += gStep ) {

		out.push( `<line x1="${ x0 + pad.left }" x2="${ x0 + pad.left + W }" y1="${ gY( v ).toFixed( 1 ) }" y2="${ gY( v ).toFixed( 1 ) }" stroke="${ theme.grid }" stroke-width="1"/>` );
		text( x0 + pad.left - 6, gY( v ) + font * 0.35, ( v / 1e6 ).toFixed( gStep < 1e5 ? 2 : 1 ), { anchor: 'end', fill: theme.dim } );

	}

	if ( part === 'both' ) for ( let v = 0; v <= cumTop + 1e-6; v += cumStep ) text( x0 + pad.left + W + 6, Yc( v ) + font * 0.35, ( v / 1e6 ).toFixed( cumStep < 1e5 ? 2 : 1 ), { anchor: 'start', fill: theme.dim } );
	text( x0 + 14, y0 + pad.top + H / 2, bars ? `${ data.currency } million per month` : `${ data.currency } million, cumulative`, { rotate: - 90, fill: theme.dim } );
	if ( part === 'both' ) text( x0 + width - 12, y0 + pad.top + H / 2, `${ data.currency } million, cumulative`, { rotate: 90, fill: theme.dim } );

	// milestones and loan tranche dates
	// A label too close to the one before it is joined to it, so that no two labels overlap.
	const groups: { x: number, colour: string, labels: string[] }[] = [];
	for ( const mk of data.marks ) {

		const x = Xd( mk.day );
		if ( x < x0 + pad.left || x > x0 + pad.left + W ) continue;
		const colour = mk.kind === 'tranche' ? theme.tranche : theme.marker;
		out.push( `<line x1="${ x.toFixed( 1 ) }" x2="${ x.toFixed( 1 ) }" y1="${ y0 + pad.top }" y2="${ y0 + pad.top + H }" stroke="${ colour }" stroke-width="1" stroke-dasharray="2 3"><title>${ escape( `${ mk.name }: ${ mk.day }` ) }</title></line>` );
		const label = `${ mk.name.replace( / \(bank plan\)$/, '' ) } ${ Number( mk.day.slice( 8, 10 ) ) } ${ MONTHS[ Number( mk.day.slice( 5, 7 ) ) - 1 ] }`;
		const last = groups[ groups.length - 1 ];
		if ( last && x - last.x < font * 1.05 ) last.labels.push( label );
		else groups.push( { x, colour, labels: [ label ] } );

	}

	if ( bars ) for ( const g of groups ) text( g.x - 3, y0 + pad.top + 4, g.labels.join( ' / ' ), { rotate: - 90, anchor: 'end', size: font * 0.78, fill: g.colour } );

	// bars
	const bw = Math.max( 4, slot * 0.62 );
	data.rows.forEach( ( r, i ) => {

		const x = X( i ) - bw / 2;
		const dn = r.done ?? 0;
		text( X( i ), y0 + pad.top + H + font * 1.4, r.label, { fill: theme.dim, size: font * ( n > 24 ? 0.75 : 0.9 ) } );
		if ( ! bars ) return;
		if ( dn > 0 ) out.push( `<rect x="${ x.toFixed( 1 ) }" y="${ Yb( dn ).toFixed( 1 ) }" width="${ bw.toFixed( 1 ) }" height="${ ( Yb( 0 ) - Yb( dn ) ).toFixed( 1 ) }" fill="${ theme.done }"><title>${ escape( `${ r.label }: works done ${ millions( data, dn ) }` ) }</title></rect>` );
		if ( r.works > 0 ) out.push( `<rect x="${ x.toFixed( 1 ) }" y="${ Yb( dn + r.works ).toFixed( 1 ) }" width="${ bw.toFixed( 1 ) }" height="${ ( Yb( dn ) - Yb( dn + r.works ) ).toFixed( 1 ) }" fill="${ theme.works }"><title>${ escape( `${ r.label }: works ${ millions( data, r.works ) }` ) }</title></rect>` );
		if ( r.contingency > 0 ) out.push( `<rect x="${ x.toFixed( 1 ) }" y="${ Yb( r.total ).toFixed( 1 ) }" width="${ bw.toFixed( 1 ) }" height="${ ( Yb( dn + r.works ) - Yb( r.total ) ).toFixed( 1 ) }" fill="${ theme.contingency }"><title>${ escape( `${ r.label }: contingency ${ millions( data, r.contingency ) }` ) }</title></rect>` );
		// The bars alone: the value of each month above its bar (upright when the bar is narrow).
		if ( part === 'bars' && r.total > 0 ) {

			const v = r.total;
			const label = `${ data.currency }${ v >= 1e6 ? `${ ( v / 1e6 ).toFixed( 2 ) }M` : v >= 1e3 ? `${ ( v / 1e3 ).toFixed( v >= 1e5 ? 0 : 1 ) }k` : Math.round( v ) }`;
			if ( slot < font * 5.2 ) text( X( i ) + font * 0.3, Yb( v ) - 4, label, { rotate: - 90, anchor: 'start', size: font * 0.78, weight: 600 } );
			else text( X( i ), Yb( v ) - 5, label, { size: font * 0.8, weight: 600 } );

		}

	} );

	// status date: the work done is on its left
	const hasDone = data.rows.some( ( r ) => ( r.done ?? 0 ) > 0 );
	if ( hasDone && data.status ) {

		const xs = Xd( data.status );
		if ( xs > x0 + pad.left && xs < x0 + pad.left + W ) {

			out.push( `<line x1="${ xs.toFixed( 1 ) }" x2="${ xs.toFixed( 1 ) }" y1="${ y0 + pad.top }" y2="${ y0 + pad.top + H }" stroke="${ theme.ink }" stroke-width="1.2"><title>${ escape( `Status date ${ data.status }` ) }</title></line>` );
			text( xs + 4, part === 'bars' ? y0 + pad.top + font : y0 + pad.top + H - 6, 'Today', { anchor: 'start', size: font * 0.8, weight: 600 } );

		}

	}

	// cumulative line, from zero (or the cost to date that has no dates) at the start of the first month
	const pts: [ number, number ][] = ! line ? [] : [[ x0 + pad.left, Yc( data.before ?? 0 ) ], ...data.rows.map( ( r, i ): [ number, number ] => [ X( i ), Yc( r.cumulative ) ] ) ];
	if ( line ) out.push( `<polyline points="${ pts.map( ( [ x, y ] ) => `${ x.toFixed( 1 ) },${ y.toFixed( 1 ) }` ).join( ' ' ) }" fill="none" stroke="${ theme.line }" stroke-width="${ font / 5 }"/>` );
	if ( line ) data.rows.forEach( ( r, i ) => {

		out.push( `<circle cx="${ X( i ).toFixed( 1 ) }" cy="${ Yc( r.cumulative ).toFixed( 1 ) }" r="${ font / 4 }" fill="${ theme.line }"><title>${ escape( `${ r.label }: cumulative ${ millions( data, r.cumulative ) }` ) }</title></circle>` );
		if ( i % 3 === 0 || i === n - 1 ) {

			text( X( i ), Yc( r.cumulative ) - font * 0.9, millions( data, r.cumulative ), { size: font * 0.85, weight: 600 } );

		}

	} );

	// legend
	const ly = y0 + font * 1.2;
	let lx = x0 + pad.left;
	const key = ( draw: ( x: number, y: number ) => string, label: string ): void => {

		out.push( draw( lx, ly ) );
		text( lx + font * 1.6, ly + font * 0.4, label, { anchor: 'start', size: font * 0.9 } );
		lx += font * 1.6 + label.length * font * 0.55 + font * 1.5;

	};

	if ( bars && hasDone ) key( ( x, y ) => `<rect x="${ x }" y="${ y - font * 0.45 }" width="${ font * 1.1 }" height="${ font * 0.9 }" fill="${ theme.done }"/>`, 'Works done' );
	if ( bars ) key( ( x, y ) => `<rect x="${ x }" y="${ y - font * 0.45 }" width="${ font * 1.1 }" height="${ font * 0.9 }" fill="${ theme.works }"/>`, 'Works, cost to complete' );
	if ( bars ) key( ( x, y ) => `<rect x="${ x }" y="${ y - font * 0.45 }" width="${ font * 1.1 }" height="${ font * 0.9 }" fill="${ theme.contingency }"/>`, data.contingencyDay ? 'Contingency (after the last works)' : 'Contingency (pro rata)' );
	if ( line ) key( ( x, y ) => `<line x1="${ x }" x2="${ x + font * 1.1 }" y1="${ y }" y2="${ y }" stroke="${ theme.line }" stroke-width="${ font / 5 }"/>`, 'Cumulative, including the work done' );
	if ( bars ) key( ( x, y ) => `<line x1="${ x + font * 0.55 }" x2="${ x + font * 0.55 }" y1="${ y - font * 0.5 }" y2="${ y + font * 0.5 }" stroke="${ theme.marker }" stroke-dasharray="2 3"/>`, 'Milestone' );
	if ( bars && data.marks.some( ( m ) => m.kind === 'tranche' ) ) key( ( x, y ) => `<line x1="${ x + font * 0.55 }" x2="${ x + font * 0.55 }" y1="${ y - font * 0.5 }" y2="${ y + font * 0.5 }" stroke="${ theme.tranche }" stroke-dasharray="2 3"/>`, 'Loan tranche date' );

	const body = out.join( '' );
	return standalone
		? `<svg xmlns="http://www.w3.org/2000/svg" width="${ width }" height="${ height }" viewBox="0 0 ${ width } ${ height }" font-family="${ FONT }"><rect width="100%" height="100%" fill="${ theme.bg }"/>${ body }</svg>`
		: body;

}

/** The text of the A3 page. */
export interface CashFlowPageOptions {
	title?: string;
	subtitle?: string;
	notes?: string[];
}

/** The A3 landscape page as an SVG string (1587 x 1123 px = 420 x 297 mm at 96 dpi). */
export function cashFlowPage( data: CashFlowData, { title = 'Cash flow planning', subtitle = '', notes = [] }: CashFlowPageOptions = {} ): string {

	const W = 1587;
	const H = 1123;
	const M = 48;
	const t = PRINT;
	const parts: string[] = [];
	const text = ( x: number, y: number, s: string, { size = 12, fill = t.ink, anchor = 'start', weight = 400 }: { size?: number, fill?: string, anchor?: string, weight?: number } = {} ): void => {

		parts.push( `<text x="${ x }" y="${ y }" font-size="${ size }" fill="${ fill }" text-anchor="${ anchor }" font-weight="${ weight }">${ escape( s ) }</text>` );

	};

	text( M, M + 10, title, { size: 24, weight: 700 } );
	if ( subtitle ) text( M, M + 36, subtitle, { size: 13, fill: t.dim } );
	parts.push( cashFlowSvg( data, { width: W - 2 * M, height: 640, theme: t, font: 13, x0: M, y0: M + 52, standalone: false } ) );

	// monthly table: one column per month
	const top = M + 52 + 640 + 24;
	const labelW = 150;
	const colW = ( W - 2 * M - labelW ) / data.rows.length;
	// thousands: one decimal when the months are small (a strong currency)
	const kd = Math.max( ...data.rows.map( ( r ) => r.total ) ) < 1e6 ? 1 : 0;
	const kk = ( v: number ): string => ( v / 1e3 ).toLocaleString( 'en-GB', { minimumFractionDigits: kd, maximumFractionDigits: kd } );
	const lines: [ string, ( r: CashFlowRow ) => string, boolean? ][] = [
		[ 'Month', ( r ) => r.label, true ],
		[ `Works done (${ data.currency }k)`, ( r ) => ( r.done ? kk( r.done ) : '' ) ],
		[ `Works to do (${ data.currency }k)`, ( r ) => ( r.works ? kk( r.works ) : '' ) ],
		[ `Contingency (${ data.currency }k)`, ( r ) => ( r.contingency ? kk( r.contingency ) : '' ) ],
		[ `Total (${ data.currency }k)`, ( r ) => kk( r.total ), true ],
		[ `Cumulative (${ data.currency }M)`, ( r ) => ( r.cumulative / 1e6 ).toFixed( 3 ) ],
	];
	const rowH = 22;
	const size = data.rows.length > 24 ? 8.5 : data.rows.length > 20 ? 9.5 : 11;
	lines.forEach( ( [ label, value, bold ], j ) => {

		const y = top + j * rowH;
		if ( j === 0 ) parts.push( `<rect x="${ M }" y="${ y - 15 }" width="${ W - 2 * M }" height="${ rowH }" fill="${ t.ink }"/>` );
		else if ( j % 2 === 0 ) parts.push( `<rect x="${ M }" y="${ y - 15 }" width="${ W - 2 * M }" height="${ rowH }" fill="#f2f5f9"/>` );
		const fill = j === 0 ? '#ffffff' : t.ink;
		text( M + 6, y, label, { size, fill, weight: bold ? 700 : 400 } );
		data.rows.forEach( ( r, i ) => text( M + labelW + colW * ( i + 1 ) - 6, y, value( r ), { size, fill, anchor: 'end', weight: bold ? 700 : 400 } ) );

	} );

	let ny = top + lines.length * rowH + 22;
	for ( const note of notes ) {

		text( M, ny, note, { size: 11, fill: t.dim } );
		ny += 17;

	}

	return `<svg xmlns="http://www.w3.org/2000/svg" width="${ W }" height="${ H }" viewBox="0 0 ${ W } ${ H }" font-family="${ FONT }"><rect width="100%" height="100%" fill="#ffffff"/>${ parts.join( '' ) }</svg>`;

}

/** Writes the cash flow page as a PDF: a save dialog where the browser has one, else a download. */
export async function saveCashFlowPdf( data: CashFlowData, { title, subtitle, notes, fileName = 'Cash flow.pdf' }: CashFlowPageOptions & { fileName?: string } = {} ): Promise<string | null> {

	const page = cashFlowPage( data, { title, subtitle, notes } );
	const pdf = jpegPdf( await svgToJpeg( page, 2.5 ), { title } );
	return savePdf( pdf, fileName );

}
