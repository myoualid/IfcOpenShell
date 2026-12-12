// This file was generated with the assistance of an AI coding tool.
//
// The Sales pace and Payment plan tabs: the sales list with the payments of
// each residence, and the payment terms of the buyers with their charts.

import type { Payment } from '../../finance/sales-plan.js';
import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { STAGE_COLOURS, chartGrid } from './charts.js';
import { add, drawer, kpi, kpis, rhythmText, settings } from './controls.js';
import { dayText } from './format.js';
import type { Business } from './model.js';

/** The Sales pace tab. */
export function renderPace( b: Business, m: Review | null ): HTMLElement {

	if ( ! m ) return el( 'div', { className: 'cp-sr2' } );
	const { usd, short } = b;
	const v = b.salesView( m );
	const { input, result, rows, handover, keysDay } = v;
	const total = input.units.length;
	const first = result.sales.find( ( x ) => ! x.fixed ) ?? result.sales[ 0 ];
	const last = result.sales.at( - 1 );
	const beforeHandover = handover ? result.sales.filter( ( x ) => x.day < handover ).length : result.sales.length;
	const beforeKeys = keysDay ? result.sales.filter( ( x ) => x.day < keysDay ).length : result.sales.length;
	const stages = input.terms.stages;
	const list = el( 'table', { className: 'cp-cf-table cp-sr-table' } );
	list.append( el( 'thead', {}, el( 'tr', {}, ...[ 'Sale', 'Residence', 'Type', 'Floor', 'List price', 'SPA', 'Deposit', ...stages.map( ( x ) => x.name ) ].map( ( h ) => el( 'th', {}, h ) ) ) ) );
	const body = el( 'tbody' );
	for ( const sale of result.sales ) {

		const pay = ( id: string ): Payment[] => sale.payments.filter( ( p ) => p.stage === id );
		const cellOf = ( items: Payment[] ): HTMLElement => el( 'td', {}, items.length ? el( 'span', {}, short( items.reduce( ( a, p ) => a + p.amount, 0 ) ), el( 'small', {}, ` ${ dayText( items.at( - 1 )?.day ) }` ) ) : '—' );
		body.append( el( 'tr', { className: sale.fixed ? 'is-fixed' : '' },
			el( 'td', {}, el( 'b', {}, dayText( sale.day ) ) ), el( 'td', {}, sale.unit.id ), el( 'td', {}, sale.unit.type ), el( 'td', {}, String( sale.unit.floor ) ),
			el( 'td', {}, usd( sale.unit.price ) ), el( 'td', {}, dayText( sale.spa ) ),
			cellOf( [ ...pay( 'reservation' ), ...pay( 'deposit' ) ] ), ...stages.map( ( x ) => cellOf( pay( x.id ) ) ) ) );

	}

	// Residences kept for shareholders (Funding tab, paid in residences): not sold, handed over at the keys.
	for ( const [ name, k ] of Object.entries( input.kinds ?? {} ) ) {

		for ( const u of k.units ) body.append( el( 'tr', { className: 'is-fixed' },
			el( 'td', {}, el( 'b', {}, 'Kept' ) ), el( 'td', {}, u.id ), el( 'td', {}, u.type ), el( 'td', {}, String( u.floor ) ), el( 'td', {}, usd( u.price ) ),
			el( 'td', { colSpan: 2 + stages.length }, `For ${ name }, at the keys (${ dayText( input.kindDay ) }), in place of cash` ) ) );

	}

	list.append( body );
	return add( el( 'div', { className: 'cp-sr2' } ),
		drawer( b, v, 'sales' ),
		kpis(
			kpi( 'First sale', dayText( first?.day ), rhythmText( b.s ) ),
			kpi( 'Last sale', dayText( last?.day ), `${ total } residences` ),
			kpi( 'Sold before handover', `${ beforeHandover } of ${ total }`, `handover ${ dayText( handover ) }` ),
			kpi( 'Sold before the keys', `${ beforeKeys } of ${ total }`, `keys ${ dayText( keysDay ) } · later buyers pay the full price at the SPA` ),
		),
		chartGrid( b, rows, input, result, v.invShare, { only: [ 'Sales pace' ], tabKey: 'pace' } ),
		el( 'section', { className: 'cp-bp-card' }, el( 'h3', {}, 'Sales list: each residence, its sale date and its payments' ), list ),
	);

}

/** The Payment plan tab. */
export function renderPayPlan( b: Business, m: Review | null ): HTMLElement {

	if ( ! m ) return el( 'div', { className: 'cp-sr2' } );
	const { usd, short } = b;
	const v = b.salesView( m );
	const { input, result, rows } = v;
	const terms = input.terms;
	const pct = ( x: number ): string => `${ Math.round( x * 1000 ) / 10 }%`;
	const whenOf = ( st: { at: string | null, lead?: number } ): string => `${ input.options.find( ( o ) => o.id === st.at )?.name ?? st.at }${ st.lead ? `, ${ st.lead } month${ st.lead > 1 ? 's' : '' } before` : '' }`;
	const paid = result.sales.reduce( ( a, x ) => a + x.payments.reduce( ( c, p2 ) => c + p2.amount, 0 ), 0 );
	const avg = input.units.reduce( ( a, u ) => a + u.price, 0 ) / ( input.units.length || 1 );
	const stageRows = [
		[ 'Reservation', usd( terms.reservation ), 'On the sale day', 'Part of the deposit' ],
		[ 'Deposit', pct( terms.deposit ), `At the SPA, ${ terms.spaDays } days after the sale`, 'Sale and purchase agreement signed' ],
		...terms.stages.map( ( st ) => [ st.name, pct( st.share ), dayText( st.day ), whenOf( st ) ] ),
	];
	const table = el( 'table', { className: 'cp-cf-table cp-sr-table' },
		el( 'thead', {}, el( 'tr', {}, ...[ 'Payment', 'Share of the price', 'Due', 'From the schedule' ].map( ( h ) => el( 'th', {}, h ) ) ) ),
		el( 'tbody', {}, ...stageRows.map( ( r, i ) => el( 'tr', {}, el( 'td', {}, el( 'span', { className: 'cp-pp-dot', style: { background: i < 2 ? STAGE_COLOURS.deposit : STAGE_COLOURS[ terms.stages[ i - 2 ]?.id ?? '' ] ?? '#999' } } ), el( 'b', {}, r[ 0 ] ) ), ...r.slice( 1 ).map( ( x ) => el( 'td', {}, x ) ) ) ) ) );
	return add( el( 'div', { className: 'cp-sr2' } ),
		kpis(
			kpi( 'Reservation', usd( terms.reservation ), 'paid on the sale day' ),
			kpi( 'Deposit at the SPA', pct( terms.deposit ), `about ${ short( terms.deposit * avg ) } for the average residence` ),
			kpi( 'Stage payments', String( terms.stages.length ), terms.stages.map( ( st ) => `${ st.name } ${ pct( st.share ) }` ).join( ' · ' ) ),
			kpi( 'Paid by the buyers', usd( paid ), `to the last payment, ${ dayText( result.lastDay ) }` ),
		),
		el( 'section', { className: 'cp-bp-card' }, el( 'h3', {}, 'Payment plan: what a buyer pays, and when' ), table,
			el( 'p', { className: 'cp-bp-note' }, 'A buyer who signs after a stage date pays that stage at the SPA. After the keys, the full price is due at the SPA.' ) ),
		el( 'details', { className: 'cp-sr-details', open: Boolean( b.view.more ), ontoggle: ( e: Event ) => {

			b.view.more = ( e.target as HTMLDetailsElement ).open;

		} }, el( 'summary', {}, 'Change the payment terms' ), el( 'div', { className: 'cp-sr-drawer is-inline' }, settings( b, input, 'payment' ) ) ),
		chartGrid( b, rows, input, result, v.invShare, { only: [ 'Buyer payments', 'Price at signing' ], tabKey: 'payplan' } ),
	);

}
