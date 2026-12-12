// This file was generated with the assistance of an AI coding tool.
//
// The fields, the settings drawer and the tools row of the business tabs,
// and the small parts the tabs share (tiles, the note of a cash gap). A
// field writes its input on change: one undo step each.

import type { SalesPlan } from '../../finance/sales-plan.js';
import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import type { Child } from '../dom.js';
import { dayText } from './format.js';
import type { BusinessData, BusinessInputs } from './inputs.js';
import type { Business, PlanInput, QUnit, SalesView } from './model.js';

/** A field of the settings: a number, a date, a text or a list. suffix 'money': in the currency shown. */
export function field( b: Business, label: string, value: number | string | null | undefined, onchange: ( v: number | string ) => void, { type = 'number', step = 'any', suffix = '', title = '', width = null, options = null }: { type?: string, step?: string | number, suffix?: string, title?: string, width?: string | null, options?: [ string, string ][] | null } = {} ): HTMLElement {

	let input: HTMLInputElement | HTMLSelectElement;
	if ( options ) {

		input = el( 'select', { title }, ...options.map( ( [ v, t ] ) => el( 'option', { value: v, selected: String( v ) === String( value ) }, t ) ) );

	} else {

		// Money: shown and typed in the currency of the top bar (the plan keeps its own).
		const shownValue = suffix === 'money' && typeof value === 'number' ? Math.round( value * b.fx.factor * 100 ) / 100 : value;
		input = el( 'input', { type, step, value: shownValue ?? '', title } );
		if ( width ) input.style.width = width;

	}

	const box = input;
	const toPlan = ( x: number ): number => ( suffix === 'money' ? x / b.fx.factor : x );
	box.addEventListener( 'change', () => onchange( type === 'number' && ! options ? ( box.value === '' ? 0 : toPlan( Number( box.value ) ) ) : box.value ) );
	return el( 'label', { className: 'cp-sr-field', title }, el( 'span', {}, label ), el( 'span', { className: 'cp-sr-input' }, box, suffix ? el( 'small', {}, suffix === 'money' ? b.fx.symbol.trim() : suffix ) : null ) );

}

/** The settings of the sales, the payment terms and the funding; one group of them with which. */
export function settings( b: Business, input: PlanInput, which: 'sales' | 'payment' | 'funding' | null = null ): HTMLElement {

	const { s, usd } = b;
	const set = <T>( fn: ( v: T ) => BusinessData ) => ( v: T ): void => b.edit( fn( v ) );
	const num = ( fn: ( v: number ) => BusinessData ) => set( ( v: number | string ) => fn( Number( v ) ) );
	const text = ( fn: ( v: string ) => BusinessData ) => set( ( v: number | string ) => fn( String( v ) ) );
	const pctSet = ( fn: ( v: number ) => BusinessData ) => num( ( v ) => fn( v / 100 ) );
	const stage = ( i: number, change: Partial<BusinessInputs['stages'][number]> ): BusinessData => ( { stages: s.stages.map( ( x, j ) => ( j === i ? { ...x, ...change } : x ) ) } );
	const options = input.options.map( ( o ): [ string, string ] => [ o.id, `${ o.name } (${ dayText( o.day ) })` ] );
	const share = s.deposit + s.stages.reduce( ( a, st ) => a + st.share, 0 );
	const seg = ( items: [ string, string ][], value: string, onpick: ( id: string ) => void, titles: Record<string, string> = {} ): HTMLElement => el( 'div', { className: 'cp-review-seg cp-sr-seg' }, ...items.map( ( [ id, label ] ) => el( 'button', {
		type: 'button', className: value === id ? 'is-on' : '', title: titles[ id ] ?? '', onclick: () => onpick( id ),
	}, label ) ) );
	const group = ( title: string, hint: string | null, ...items: Child[] ): HTMLElement => el( 'section', { className: 'cp-sr-group' }, el( 'h4', {}, title ), hint ? el( 'p', {}, hint ) : null, ...items );
	const holders = input.holders;
	const parts: Record<string, HTMLElement> = {};
	parts.sales = group( 'Sales', 'Rhythm and first sale: in the tools row. "Find the latest dates" is a check: the latest sale dates that keep the cash above the minimum.',
		el( 'div', { className: 'cp-review-seg cp-sr-mode' },
			el( 'button', { type: 'button', className: s.mode === 'solve' ? 'is-on' : '', onclick: () => b.edit( { mode: 'solve' } ), title: 'The latest sales that keep the cash above the minimum' }, 'Find the latest dates' ),
			el( 'button', { type: 'button', className: s.mode === 'pace' ? 'is-on' : '', onclick: () => b.edit( { mode: 'pace' } ), title: 'Type a rhythm and see the cash' }, 'Set the rhythm' ) ),
		s.mode === 'pace'
			? null
			: field( b, 'Max. sales in 30 days', s.maxPerMonth || '', num( ( v ) => ( { maxPerMonth: v > 0 ? Math.round( v ) : 0 } ) ), { step: 1, title: 'Empty: no limit', width: '64px' } ),
		s.mode === 'pace' ? null : field( b, 'First sale from', s.from ?? input.start, text( ( v ) => ( { from: v || null } ) ), { type: 'date' } ),
		field( b, 'Sale order', s.order, text( ( v ) => ( { order: v } ) ), { options: [[ 'floor', 'Lowest floor first' ], [ 'top', 'Top floor first' ], [ 'cheap', 'Lowest price first' ], [ 'dear', 'Highest price first' ], [ 'list', 'Unit number' ]] } ),
	);
	parts.payment = group( 'Payment terms', share === 1 ? 'The buyer pays these shares of the list price.' : `The shares make ${ Math.round( share * 100 ) }%, not 100%.`,
		field( b, 'Reservation fee', s.reservation, num( ( v ) => ( { reservation: v } ) ), { suffix: 'money', width: '76px' } ),
		field( b, 'SPA signature after', s.spaDays, num( ( v ) => ( { spaDays: Math.max( 0, Math.round( v ) ) } ) ), { suffix: 'days', step: 1, width: '52px' } ),
		field( b, 'Deposit at SPA', Math.round( s.deposit * 1000 ) / 10, pctSet( ( v ) => ( { deposit: v } ) ), { suffix: '%', width: '52px' } ),
		...s.stages.map( ( st, i ) => el( 'div', { className: 'cp-sr-stage' },
			field( b, st.name, Math.round( st.share * 1000 ) / 10, pctSet( ( v ) => stage( i, { share: v } ) ), { suffix: '%', width: '52px' } ),
			field( b, 'when', st.at, text( ( v ) => stage( i, { at: v } ) ), { options } ),
			field( b, 'months before', st.lead ?? 0, num( ( v ) => stage( i, { lead: Math.round( v ) } ) ), { width: '46px', step: 1, title: 'The payment is due this many months before the date of the schedule (0: on the date)' } ) ) ),
	);
	parts.funding = group( 'Funding', null,
		el( 'span', { className: 'cp-sr-label' }, 'Shareholder money comes in' ),
		seg( [[ 'auto', 'When the cash needs it' ], [ 'manual', 'As dragged' ]], s.fundMode ?? 'auto', ( v ) => b.edit( { fundMode: v } ), { auto: 'Each shareholder pays when the cash would go below the minimum, in the order below, up to its limit', manual: 'The amounts by month dragged in the Shareholders chart' } ),
		...( s.fundMode === 'manual' ? [] : b.drawOrder( holders ).map( ( e, i ) => el( 'div', { className: 'cp-sr-row' },
			field( b, `${ i + 1 }. ${ e.name }: at most`, e.cap == null ? '' : Math.round( e.cap * b.fx.factor ), text( ( v ) => {

				const typed = v.trim();
				return { limits: { ...s.limits, [ e.name ]: typed === '' ? null : Math.max( 0, Number( typed.replace( /[, ]/g, '' ) ) / b.fx.factor || 0 ) } };

			} ), { type: 'text', suffix: b.fx.symbol.trim(), width: '86px', title: `The most ${ e.name } puts in from today. Empty: no limit.${ Object.hasOwn( s.limits, e.name ) ? '' : ' Now the value from the business plan.' }` } ),
			Object.hasOwn( s.limits, e.name ) ? el( 'button', { type: 'button', className: 'cp-bp-undo', title: 'Back to the value from the business plan', onclick: () => {

				const next = { ...s.limits };
				delete next[ e.name ];
				b.edit( { limits: next } );

			} }, '↺' ) : null ) ) ),
		s.fundMode === 'manual' ? null : field( b, 'Each payment covers', s.coverMonths ?? 0, num( ( v ) => ( { coverMonths: Math.max( 0, Math.min( 24, v ) ) } ) ), { suffix: 'months', width: '56px', step: 1, title: 'Each payment is a lump sum: the works and costs of the next months, less the buyer payments of that time. 0: only the shortfall, day by day.' } ),
		el( 'span', { className: 'cp-sr-label' }, 'Pay back the shareholders' ),
		seg( [[ 'month', 'Each month' ], [ 'quarter', 'Each quarter' ], [ 'end', 'At the end' ], [ 'none', 'Not shown' ]], s.repay ?? 'none', ( v ) => b.edit( { repay: v } ), { month: 'Each month, the cash that the rest of the project does not need goes back to the shareholders: capital first, shared by what each is owed', quarter: 'The same, each quarter', end: 'All at the last buyer payment', none: 'The shareholder money stays in the plan' } ),
		s.mode === 'pace' ? null : el( 'span', { className: 'cp-sr-label' }, 'Shareholder money to use' ),
		s.mode === 'pace' ? null : seg( [[ 'fit', 'Fit to first sale' ], [ 'amount', 'Amount' ], [ 'all', 'All' ]], s.equityUse, ( v ) => b.edit( { equityUse: v, ...( v === 'amount' && s.equityCap == null ? { equityCap: input.equityCap ?? holders.reduce( ( a, e ) => a + e.amount, 0 ) } : {} ) } ), { fit: 'Less investor money, so that the first sale is needed on this date', amount: 'Type the investor money', all: 'All the money of the investors' } ),
		s.mode === 'solve' && s.equityUse === 'fit' ? field( b, 'First sale on', s.fitTo, text( ( v ) => ( { fitTo: v || null } ) ), { type: 'date', title: 'The investor money is cut until the plan needs a sale on this date' } ) : null,
		s.mode === 'solve' && s.equityUse === 'amount' ? field( b, 'Use at most', s.equityCap ?? 0, num( ( v ) => ( { equityCap: Math.max( 0, v ) } ) ), { suffix: 'money', width: '86px' } ) : null,
		s.mode === 'solve' && s.equityUse === 'fit' && input.equityCap != null ? el( 'p', { className: 'cp-sr-small' }, `Investor money to use: ${ usd( input.equityCap ) } of ${ usd( holders.reduce( ( a, e ) => a + e.amount, 0 ) ) }.` ) : null,
		field( b, 'Cash at the start', Math.round( input.opening ), num( ( v ) => ( { cashAtStart: Math.abs( v - input.cashLeft ) < 1 ? null : Math.max( 0, v ) } ) ), { suffix: 'money', width: '86px', title: `Money in the bank on the status date, not yet spent. Computed: the equity funded before today (${ usd( input.equityIn ) }) less the costs paid to date (${ usd( input.paidToDate ) }) = ${ usd( input.cashLeft ) }. Type this amount again to go back to it.` } ),
		field( b, 'Keep at least', s.buffer, num( ( v ) => ( { buffer: v } ) ), { suffix: 'money', width: '86px', title: 'The lowest cash you accept' } ),
		el( 'p', { className: 'cp-sr-small' }, `Commission ${ ( input.commission * 100 ).toFixed( 1 ) }% of the price, paid at the SPA. Other costs still to pay (Spending tab) ${ usd( input.costs.reduce( ( a, x ) => a + ( x.amount ?? 0 ), 0 ) ) }, at today; the show residence on its day. Exchange rate 1 ${ b.modelSymbol } = ${ b.planSymbol }${ input.rate } (business plan).` ),
	);
	const reset = el( 'button', { type: 'button', className: 'cp-review-icon cp-sr-reset', title: 'Put back the default settings of all the tabs', onclick: () => b.reset() }, 'Default settings' );
	return el( 'div', { className: 'cp-sr-settings' }, ...( which ? [ parts[ which ] ] : Object.values( parts ) ), reset );

}

/** A tile of figures: label, value, a line under it; a warning mark with its text. */
export const kpi = ( label: string, value: string, sub: string, { warn = null, bad = false }: { warn?: string | null, bad?: boolean } = {} ): HTMLElement => el( 'div', { className: `cp-sr-kpi${ bad ? ' is-bad' : '' }` },
	el( 'small', {}, label, warn ? el( 'span', { className: 'cp-sr-warn', title: warn }, ' ⚠' ) : null ), el( 'b', {}, value ), el( 'span', {}, sub ) );
export const kpis = ( ...tiles: Child[] ): HTMLElement => el( 'div', { className: 'cp-sr-kpis' }, ...tiles );
/** A plain tile: label, value, a line under it. */
export const tile = ( label: string, value: string, sub: string, bad = false ): HTMLElement => el( 'div', { className: `cp-sr-kpi${ bad ? ' is-bad' : '' }` }, el( 'small', {}, label ), el( 'b', {}, value ), el( 'span', {}, sub ) );
/** The settings drawer of a tab, when it is open. */
export const drawer = ( b: Business, v: SalesView, which: 'sales' | 'payment' | 'funding' ): HTMLElement | null => ( b.view.more ? el( 'div', { className: 'cp-sr-drawer' }, settings( b, v.input, which ) ) : null );
export const gapNote = ( b: Business, result: SalesPlan<QUnit> ): HTMLElement | null => ( result.gap ? el( 'p', { className: 'cp-sr-gap' }, `${ result.gap.reason } Short by ${ b.usd( result.gap.amount ) } on ${ dayText( result.gap.day ) }. Drag more shareholder money into the months before (Funding tab), raise a limit (⚙ Settings), sell earlier, or add a loan.` ) : null );
export const rhythmText = ( s: BusinessInputs ): string => ( s.mode === 'pace' ? `${ s.count } sale${ s.count > 1 ? 's' : '' } a ${ s.every }` : 'the latest sale dates' );
export const add = ( box: HTMLElement, ...items: ( Node | null | undefined | false )[] ): HTMLElement => {

	box.append( ...items.filter( ( x ): x is Node => Boolean( x ) ) );
	return box;

};

/** The tools row of a tab: the sales rhythm, the scale of the charts, the settings of the tab. */
export function toolsOf( { rhythm = false, scale = true, more = null }: { rhythm?: boolean, scale?: boolean, more?: string | null } = {} ): ( b: Business, m: Review | null ) => Child[] {

	return ( b ) => {

		const { s } = b;
		const apply = ( fn: ( value: string ) => BusinessData ) => ( e: Event ): void => b.edit( fn( ( e.target as HTMLInputElement ).value ) );
		const seg = ( items: [ string, string ][], value: string, set: ( id: string ) => BusinessData ): HTMLElement => el( 'div', { className: 'cp-review-seg' }, ...items.map( ( [ id, label ] ) => el( 'button', { type: 'button', className: value === id ? 'is-on' : '', onclick: () => b.edit( set( id ) ) }, label ) ) );
		const out: Child[] = [];
		if ( rhythm && s.mode === 'pace' ) out.push(
			el( 'small', { className: 'cp-review-lbl is-keep' }, 'Rhythm' ),
			el( 'input', { type: 'number', min: '1', step: '1', value: s.count, className: 'cp-sr-tool-num', title: 'Residences sold each period', onchange: apply( ( x ) => ( { count: Math.max( 1, Math.round( Number( x ) || 1 ) ) } ) ) } ),
			el( 'small', { className: 'cp-review-lbl is-keep' }, 'a' ),
			el( 'select', { className: 'cp-review-select', onchange: apply( ( x ) => ( { every: x } ) ) }, el( 'option', { value: 'month', selected: s.every === 'month' }, 'month' ), el( 'option', { value: 'week', selected: s.every === 'week' }, 'week' ) ),
			el( 'small', { className: 'cp-review-lbl is-keep' }, 'First sale' ),
			el( 'input', { type: 'month', className: 'cp-review-select', value: ( s.from ?? '' ).slice( 0, 7 ), onchange: apply( ( x ) => ( { from: x ? `${ x }-01` : null } ) ) } ),
			el( 'span', { className: 'cp-review-sep' } ),
		);
		else if ( rhythm ) out.push( el( 'small', { className: 'cp-review-lbl is-keep' }, 'Check mode: the latest sale dates' ), el( 'button', { type: 'button', className: 'cp-review-icon', onclick: () => b.edit( { mode: 'pace' } ) }, 'Back to the rhythm' ), el( 'span', { className: 'cp-review-sep' } ) );
		else out.push( el( 'small', { className: 'cp-review-lbl is-keep', title: 'Change the rhythm on the Sales pace tab' }, `Sales: ${ rhythmText( s ) }${ s.mode === 'pace' && s.from ? ` from ${ dayText( s.from ) }` : '' }` ), el( 'span', { className: 'cp-review-sep' } ) );
		if ( scale ) out.push( el( 'small', { className: 'cp-review-lbl' }, 'Scale' ), seg( [[ 'week', 'Weeks' ], [ 'month', 'Months' ]], s.zoom, ( x ) => ( { zoom: x } ) ) );
		out.push( el( 'span', { className: 'cp-review-spacer' } ) );
		if ( more ) out.push( el( 'button', { type: 'button', className: `cp-review-icon${ b.view.more ? ' is-on' : '' }`, title: more, onclick: () => {

			b.view.more = ! b.view.more;
			b.rerender();

		} }, b.view.more ? '⚙ Hide settings' : '⚙ Settings' ) );
		return out;

	};

}
