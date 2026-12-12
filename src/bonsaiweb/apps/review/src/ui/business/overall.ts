// This file was generated with the assistance of an AI coding tool.
//
// The Dashboard: the project on one page. The main dates, the money and the
// sales, each from its own tab (business plan, sales rhythm, programme, cost
// plan), with a button to that tab.

import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { tile } from './controls.js';
import { dayText, monthsBetween } from './format.js';
import type { Business } from './model.js';

type CardRow = [ string, string, string? ] | null | false | undefined | '' | 0;

/** The Dashboard tab. showTab: opens another tab, or null. */
export function renderOverall( b: Business, m: Review | null, showTab: ( ( id: string ) => void ) | null ): HTMLElement {

	const { s, val, short } = b;
	const box = el( 'div', { className: 'cp-bp cp-ov' } );
	const model = m?.tasks?.length ? b.salesModel( m ) : null;
	const k = b.keys();
	const money = ( v: number ): string => b.usd( v );
	const pct = ( a: number, c: number ): string => `${ Math.round( 100 * a / ( c || 1 ) ) }%`;
	const card = ( title: string, tab: string, tabLabel: string, rows: CardRow[], note: string | null = null ): HTMLElement => el( 'section', { className: 'cp-bp-card cp-ov-card' },
		el( 'div', { className: 'cp-ov-head' }, el( 'h3', {}, title ),
			showTab ? el( 'button', { type: 'button', className: 'cp-review-icon', title: `Open the ${ tabLabel } tab`, onclick: () => showTab( tab ) }, `${ tabLabel } →` ) : null ),
		el( 'dl', { className: 'cp-ov-list' }, ...rows.filter( ( r ): r is [ string, string, string? ] => Boolean( r ) ).flatMap( ( [ a, c, cls ] ) => [ el( 'dt', {}, a ), el( 'dd', { className: cls ?? '' }, c ) ] ) ),
		note ? el( 'p', { className: 'cp-bp-note' }, note ) : null );

	const revenue = val( k.revenue );
	const profit = val( k.profit );
	const today = m?.statusDate ?? m?.today ?? null;
	const marks = b.milestoneTasks( m ).sort( ( a, c ) => ( a.finish < c.finish ? - 1 : 1 ) );
	const markOf = ( id: string | null ): string | null => ( id ? marks.find( ( t ) => t.id === id )?.finish ?? null : null );
	const handover = markOf( s.handover ) ?? m?.finish ?? null;
	const keysDay = markOf( s.keys );
	const rate = model?.input.rate ?? ( val( k.rate ) || 1 );
	const total = m?.cost?.total ?? null;
	const all = b.units();
	const tiles: HTMLElement[] = [];
	const cards: HTMLElement[] = [];

	// The works: dates and progress, from the programme and the cost plan.
	if ( handover ) tiles.push( tile( 'Handover', dayText( handover ), [ today ? `${ monthsBetween( today, handover ) } months from today` : null, keysDay ? `keys to the buyers ${ dayText( keysDay ) }` : null ].filter( Boolean ).join( ' · ' ) ) );
	if ( total ) tiles.push( tile( 'Work done', pct( total.actual, total.budget ), `${ money( total.actual * rate ) } of ${ money( total.budget * rate ) }` ) );
	tiles.push( tile( 'Sales revenue', money( revenue ), `${ all.length } residences` ) );
	tiles.push( tile( 'Profit before tax', money( profit ), `${ pct( profit, revenue ) } of the sales revenue`, profit < 0 ) );

	const plain: CardRow[] = [
		[ 'Unit sales revenue', money( revenue ) ],
		[ 'Construction (works + contingency in each package)', money( val( k.constructionAll ) ) ],
		...( k.projectContingency ? [ [ 'Project contingency', money( val( k.projectContingency ) ) ] as CardRow ] : [] ),
		[ 'Profit before tax', money( profit ), 'is-strong' ],
	];
	if ( model ) {

		const { input, result } = model;
		const eq = b.equityOf( input );
		const rhythm = s.mode === 'pace' ? `${ s.count } a ${ s.every }` : 'latest dates';
		const first = result.sales.find( ( x ) => ! x.fixed ) ?? result.sales[ 0 ];
		const last = result.sales.at( - 1 );
		const before = handover ? result.sales.filter( ( x ) => x.day <= handover ).length : null;
		tiles.push(
			tile( 'Shareholder money from today', money( eq.need ), eq.pots.map( ( e, i ) => `${ e.name } ${ short( eq.amounts[ i ] ?? 0 ) }` ).join( ' + ' ), Boolean( result.gap ) ),
			tile( 'First sale', dayText( first?.day ), `${ rhythm } · last sale ${ dayText( last?.day ) }` ),
			tile( 'Break-even', result.breakEven ? dayText( result.breakEven ) : 'not reached', result.breakEven ? `${ monthsBetween( input.start, result.breakEven ) } months from today` : 'the net stays below zero', ! result.breakEven ),
			tile( 'Last buyer payment', dayText( result.lastDay ), `profit of the cash plan ${ money( result.profit ) }` ),
		);
		cards.push( card( 'Money', 'business', 'Business plan', [
			...plain,
			[ 'Funded before today', money( input.equityIn ) ],
			[ 'Shareholder money from today', money( eq.need ) ],
			...eq.pots.map( ( e, i ): CardRow => [ `· ${ e.name }`, money( eq.amounts[ i ] ?? 0 ), 'is-dim' ] ),
			[ 'From sales (funding strategy)', money( val( k.fromSales ) ) ],
		] ) );
		cards.push( card( 'Sales', 'sales', 'Sales', [
			[ 'Residences', `${ all.length }` ],
			[ 'Sales rhythm', s.mode === 'pace' ? `${ s.count } sale${ s.count > 1 ? 's' : '' } a ${ s.every }` : 'The latest sale dates' ],
			[ 'First sale', dayText( first?.day ) ],
			[ 'Last sale', dayText( last?.day ) ],
			before != null && [ 'Sold before handover', `${ before } of ${ all.length }` ],
			[ 'Break-even', result.breakEven ? dayText( result.breakEven ) : 'not reached', result.breakEven ? '' : 'is-bad' ],
			[ 'Last buyer payment', dayText( result.lastDay ) ],
			result.gap && [ 'Cash short', `${ money( result.gap.amount ) } on ${ dayText( result.gap.day ) }`, 'is-bad' ],
		] ) );

	} else cards.push( card( 'Money', 'business', 'Business plan', [ ...plain, [ 'From sales (funding strategy)', money( val( k.fromSales ) ) ]] ) );

	// The works: the key dates of the programme, then the budget.
	if ( marks.length ) cards.push( card( 'Key dates', 'schedule', 'Schedule', [
		today && [ 'Today', dayText( today ), 'is-strong' ],
		...marks.map( ( t ): CardRow => [ t.name, `${ dayText( t.finish ) }${ t.completion >= 1 ? ' ✓' : '' }`, t.completion >= 1 ? 'is-dim' : '' ] ),
	], '✓ = reached' ) );
	if ( total ) cards.push( card( 'Works', 'cost', 'Cost', [
		[ 'Budget of the works', money( total.budget * rate ) ],
		[ 'Work done', `${ money( total.actual * rate ) } (${ pct( total.actual, total.budget ) })` ],
		[ 'Still to pay', money( ( total.budget - total.actual ) * rate ), 'is-strong' ],
	] ) );

	box.append( el( 'div', { className: 'cp-sr-kpis' }, ...tiles ), el( 'div', { className: 'cp-ov-cards' }, ...cards ) );
	return box;

}
