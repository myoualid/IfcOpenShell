// This file was generated with the assistance of an AI coding tool.
//
// Cost over time, as a HUD graph: the curves of finance/cost-curves.ts
// (incurred, committed, spent), the budget and the forecast final cost, and a
// playhead with the values at that date.
//
//   const chart = mountCostChart();   host.append( chart.node )
//   chart.update( review, money ); chart.setTime( ms )

import { costCurves, costText } from '../finance/cost-curves.js';
import type { CostCurves, CostCurvesReview } from '../finance/cost-curves.js';
import type { Money } from '../finance/money.js';

const DAY = 86400000;
const parse = ( day: string ): number => Date.parse( `${ day }T00:00:00Z` );
const SVG = 'http://www.w3.org/2000/svg';
const W = 300;
const H = 170;
const PAD = { left: 4, right: 4, top: 8, bottom: 16 };
type SeriesKey = 'incurred' | 'committed' | 'spent' | 'forecast';
const SERIES: readonly { key: SeriesKey, label: string, hint: string }[] = [
	{ key: 'incurred', label: 'Incurred', hint: 'Value of the work done on plan by this date' },
	{ key: 'committed', label: 'Committed', hint: 'Orders placed by this date (their date, or the start of their first task)' },
	{ key: 'spent', label: 'Spent', hint: 'Cash paid: cost recorded to the status date, then the work valued at each month end and paid 30 days later' },
	{ key: 'forecast', label: 'Forecast', hint: 'Forecast final cost' },
];

type Attributes = Record<string, string | number | null | undefined>;

function el<K extends keyof HTMLElementTagNameMap>( tag: K, props: Attributes = {}, ...children: ( Node | string | null | undefined )[] ): HTMLElementTagNameMap[ K ] {

	const node = document.createElement( tag );
	for ( const [ key, value ] of Object.entries( props ) ) {

		if ( key === 'className' ) node.className = String( value );
		else if ( value != null ) node.setAttribute( key, String( value ) );

	}

	node.append( ...children.filter( ( c ): c is Node | string => c != null ) );
	return node;

}

function svg( tag: string, attrs: Attributes = {} ): SVGElement {

	const node = document.createElementNS( SVG, tag ) as SVGElement;
	for ( const [ k, v ] of Object.entries( attrs ) ) if ( v != null ) node.setAttribute( k, String( v ) );
	return node;

}

function label( attrs: Attributes, text: string ): SVGElement {

	const node = svg( 'text', attrs );
	node.textContent = text;
	return node;

}

/** The cost chart: its node, and the functions that change it. */
export interface CostChart {
	node: HTMLDivElement;
	/** Draws the curves of a review, in the currency of the money. */
	update: ( review: CostCurvesReview | null | undefined, money: Money ) => void;
	/** Moves the playhead to a date (ms). */
	setTime: ( ms: number | null ) => void;
}

const sameMoney = ( a: Money | null, b: Money ): boolean => a != null && a.code === b.code && a.unit === b.unit && a.display?.code === b.display?.code && a.display?.rate === b.display?.rate;

/** The graph and its readouts; `update` with a review and the money, `setTime` to move the playhead. */
export function mountCostChart( { title = 'Cost to date' }: { title?: string } = {} ): CostChart {

	const plot = svg( 'svg', { viewBox: `0 0 ${ W } ${ H }`, class: 'cp-cc-plot', role: 'img', 'aria-label': 'Cumulative cost over the programme' } );
	const date = el( 'span', { className: 'cp-cc-date' } );
	const readouts = Object.fromEntries( SERIES.map( ( s ) => [ s.key, el( 'b', {} ) ] ) ) as Record<SeriesKey, HTMLElement>;
	const shares = Object.fromEntries( SERIES.map( ( s ) => [ s.key, el( 'small', {} ) ] ) ) as Record<SeriesKey, HTMLElement>;
	const node = el( 'div', { className: 'cp-cc' },
		el( 'div', { className: 'cp-cc-head' }, el( 'strong', {}, title ), date ),
		el( 'div', { className: 'cp-cc-tiles' }, ...SERIES.map( ( s ) => el( 'div', { className: `cp-cc-tile is-${ s.key }`, title: s.hint }, el( 'i', {} ), el( 'span', {}, s.label ), readouts[ s.key ], shares[ s.key ] ) ) ),
		plot,
	);
	let review: CostCurvesReview | null | undefined = null;
	let money: Money | null = null;
	let curves: CostCurves | null = null;
	let time: number | null = null;
	let marks: { head: SVGElement, dots: Record<'incurred' | 'committed' | 'spent', SVGElement> } | null = null;

	const amount = ( value: number ): string => ( money ? costText( money, value ) : '' );

	function draw( c: CostCurves ): void {

		const x = ( ms: number ): number => PAD.left + ( ( ms - c.start ) / ( c.finish - c.start ) ) * ( W - PAD.left - PAD.right );
		const top = Math.max( c.budget, c.forecast, c.committed[ c.n ] as number, c.spent[ c.n ] as number, c.works ) * 1.04 || 1;
		const y = ( v: number ): number => H - PAD.bottom - ( v / top ) * ( H - PAD.top - PAD.bottom );
		const path = ( series: Float64Array, fill = false ): string => {

			const step = Math.max( 1, Math.floor( c.n / 400 ) );
			let d = '';
			for ( let i = 0; i <= c.n; i += step ) d += `${ d ? 'L' : 'M' }${ x( c.start + i * DAY ).toFixed( 1 ) },${ y( series[ i ] as number ).toFixed( 1 ) }`;
			d += `L${ x( c.finish ).toFixed( 1 ) },${ y( series[ c.n ] as number ).toFixed( 1 ) }`;
			if ( fill ) d += `L${ x( c.finish ).toFixed( 1 ) },${ y( 0 ) }L${ x( c.start ).toFixed( 1 ) },${ y( 0 ) }Z`;
			return d;

		};

		const level = ( v: number, cls: string, name: string ): void => {

			plot.append( svg( 'line', { x1: PAD.left, x2: W - PAD.right, y1: y( v ), y2: y( v ), class: cls } ) );
			plot.append( label( { x: W - PAD.right - 2, y: y( v ) - 3, class: 'cp-cc-label', 'text-anchor': 'end' }, `${ name } ${ amount( v ) }` ) );

		};

		level( c.budget, 'cp-cc-budget', 'Budget' );
		if ( Math.abs( c.forecast - c.budget ) > c.budget * 0.004 ) level( c.forecast, 'cp-cc-forecast', 'Forecast' );
		plot.append( svg( 'path', { d: path( c.incurred, true ), class: 'cp-cc-area' } ) );
		plot.append( svg( 'path', { d: path( c.committed ), class: 'cp-cc-line is-committed' } ) );
		plot.append( svg( 'path', { d: path( c.spent ), class: 'cp-cc-line is-spent' } ) );
		plot.append( svg( 'path', { d: path( c.incurred ), class: 'cp-cc-line is-incurred' } ) );
		if ( c.statusDay ) {

			const sx = x( parse( c.statusDay ) + DAY );
			plot.append( svg( 'line', { x1: sx, x2: sx, y1: PAD.top, y2: H - PAD.bottom, class: 'cp-cc-status' } ) );

		}

		// Practical completion: the works end; the last payment follows.
		const cx = x( c.worksEnd );
		plot.append( svg( 'line', { x1: cx, x2: cx, y1: PAD.top, y2: H - PAD.bottom, class: 'cp-cc-status' } ) );
		plot.append( label( { x: cx - 2, y: H - PAD.bottom - 3, class: 'cp-cc-label', 'text-anchor': 'end' }, 'Complete' ) );

		// Years along the bottom.
		const first = new Date( c.start ).getUTCFullYear();
		const last = new Date( c.finish ).getUTCFullYear();
		for ( let year = first; year <= last + 1; year ++ ) {

			const ms = Date.UTC( year, 0, 1 );
			const at = ms < c.start ? c.start : ms;
			if ( at > c.finish ) break;
			plot.append( label( { x: Math.min( W - 24, x( at ) + 2 ), y: H - 4, class: 'cp-cc-label' }, String( new Date( at ).getUTCFullYear() ) ) );

		}

		const head = svg( 'line', { y1: PAD.top, y2: H - PAD.bottom, class: 'cp-cc-playhead' } );
		const dot = ( k: string ): SVGElement => svg( 'circle', { r: 2.6, class: `cp-cc-dot is-${ k }` } );
		const dots = { incurred: dot( 'incurred' ), committed: dot( 'committed' ), spent: dot( 'spent' ) };
		plot.append( head, ...Object.values( dots ) );
		marks = { head, dots };

	}

	function paint(): void {

		if ( ! curves || ! marks ) {

			for ( const s of SERIES ) readouts[ s.key ].textContent = '—';
			date.textContent = 'No cost plan';
			return;

		}

		const c = curves;
		const ms = Math.max( c.start, Math.min( c.finish, time ?? c.start ) );
		const v = c.valuesAt( ms );
		date.textContent = new Date( ms ).toLocaleDateString( 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } );
		for ( const s of SERIES ) {

			readouts[ s.key ].textContent = amount( v[ s.key ] );
			shares[ s.key ].textContent = s.key === 'forecast' ? `budget ${ amount( v.budget ) }` : `${ Math.round( ( v[ s.key ] / ( v.works || 1 ) ) * 100 ) }% of works`;

		}

		const top = Math.max( c.budget, c.forecast, c.committed[ c.n ] as number, c.spent[ c.n ] as number, c.works ) * 1.04 || 1;
		const px = PAD.left + ( ( ms - c.start ) / ( c.finish - c.start ) ) * ( W - PAD.left - PAD.right );
		marks.head.setAttribute( 'x1', String( px ) );
		marks.head.setAttribute( 'x2', String( px ) );
		for ( const [ k, dot ] of Object.entries( marks.dots ) as [ 'incurred' | 'committed' | 'spent', SVGElement ][] ) {

			dot.setAttribute( 'cx', String( px ) );
			dot.setAttribute( 'cy', String( H - PAD.bottom - ( v[ k ] / top ) * ( H - PAD.top - PAD.bottom ) ) );

		}

	}

	return {
		node,
		update( next, nextMoney ) {

			// the same review: the same curves (a review is not changed in place)
			const nextCurves = next === review ? curves : costCurves( next );
			review = next;
			const same = nextCurves === curves && ( ! curves || sameMoney( money, nextMoney ) );
			money = nextMoney;
			if ( same ) return;
			curves = nextCurves;
			plot.replaceChildren();
			marks = null;
			if ( curves ) draw( curves );
			paint();

		},
		setTime( ms ) {

			time = ms;
			paint();

		},
	};

}
