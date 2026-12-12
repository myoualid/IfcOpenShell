// This file was generated with the assistance of an AI coding tool.
//
// The Cash flow and Spending tabs: the cash of the plan by period, and the
// cost lines of the business plan with the amount paid to date of each. A
// typed amount paid is one undo step.

import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { chartGrid } from './charts.js';
import { add, gapNote, kpi, kpis, rhythmText } from './controls.js';
import { dayText, monthsBetween } from './format.js';
import type { Business } from './model.js';

/** The Cash flow tab. */
export function renderCash( b: Business, m: Review | null ): HTMLElement {

	if ( ! m ) return el( 'div', { className: 'cp-sr2' } );
	const { s, usd, short } = b;
	const v = b.salesView( m );
	const { input, result, rows, diff, checkText } = v;
	const low = result.days?.length ? result.days.reduce( ( a, d ) => ( d.cash < a.cash ? d : a ), result.days[ 0 ] as { day: string, cash: number } ) : null;
	const table = el( 'table', { className: 'cp-cf-table cp-sr-table' } );
	table.append( el( 'thead', {}, el( 'tr', {}, ...[ s.zoom === 'month' ? 'Month' : 'Week of', 'Spend', 'Investor money', 'Buyers pay', 'Cash at end', 'Net', 'Residences sold', 'Total sold' ].map( ( h ) => el( 'th', {}, h ) ) ) ) );
	const body = el( 'tbody' );
	for ( const r of rows ) {

		body.append( el( 'tr', { className: r.cash < s.buffer - 0.5 ? 'is-short' : '' },
			el( 'td', {}, r.label ), el( 'td', {}, r.out ? short( r.out ) : '' ), el( 'td', {}, [ r.equity ? short( r.equity ) : '', r.repay ? `−${ short( r.repay ) }` : '' ].filter( Boolean ).join( ' / ' ) ),
			el( 'td', {}, r.sales ? short( r.sales ) : '' ), el( 'td', {}, el( 'b', {}, short( r.cash ) ) ), el( 'td', { className: r.net >= 0 ? 'is-pos' : 'is-neg' }, short( r.net ) ),
			el( 'td', { className: 'cp-cf-tasks' }, r.sold.map( ( x ) => x.unit.id ).join( ', ' ) ), el( 'td', {}, String( r.soldTotal ) ) ) );

	}

	table.append( body );
	const details = el( 'details', { className: 'cp-sr-details', open: Boolean( b.view.details ), ontoggle: ( e: Event ) => {

		b.view.details = ( e.target as HTMLDetailsElement ).open;

	} },
	el( 'summary', {}, `Details: the ${ s.zoom === 'month' ? 'month' : 'week' } table and the checks` ), table,
	Math.abs( diff ) > 1000 ? el( 'p', { className: 'cp-sr-check' }, checkText ) : null,
	el( 'p', { className: 'cp-bp-note' }, `Spend: the programme cost to complete (${ short( input.prog.works * input.rate ) } works at 1 ${ b.modelSymbol } = ${ b.planSymbol }${ input.rate }), each task spread over its working days, the construction contingency (${ short( input.contingency ) }) and the project contingency (${ short( input.projectContingency ) }) pro rata to the works to come, plus the show residence and ${ ( input.commission * 100 ).toFixed( 1 ) }% commission at each SPA. Net: the cash less the shareholder capital still in.` ) );
	return add( el( 'div', { className: 'cp-sr2' } ),
		gapNote( b, result ),
		kpis(
			kpi( 'Break-even', result.breakEven ? dayText( result.breakEven ) : 'not reached', result.breakEven ? `${ monthsBetween( input.start, result.breakEven ) } months from today · all shareholder capital can be paid back` : 'the net stays below zero', { bad: ! result.breakEven } ),
			kpi( 'Profit', usd( result.profit ), `at the last payment, ${ dayText( result.lastDay ) }`, { warn: Math.abs( diff ) > 1000 ? checkText : null } ),
			result.gap
				? kpi( 'Cash short', usd( result.gap.amount ), `on ${ dayText( result.gap.day ) }`, { bad: true } )
				: kpi( 'Lowest cash', low ? usd( Math.abs( low.cash ) < 0.5 ? 0 : low.cash ) : '—', low ? `on ${ dayText( low.day ) } · the works can be paid all the time` : '' ),
			kpi( 'Last buyer payment', dayText( result.lastDay ), `sales: ${ rhythmText( s ) }` ),
		),
		chartGrid( b, rows, input, result, v.invShare, { only: [ 'Cash flow', 'Money in and out', 'Account balance' ], tabKey: 'cash' } ),
		details,
	);

}

/** The Spending tab. */
export function renderSpend( b: Business, m: Review | null ): HTMLElement {

	const { s, usd, fx } = b;
	const v = m?.tasks?.length ? b.salesView( m ) : null;
	const lines = b.costLines( m );
	const sum = ( f: ( x: typeof lines[number] ) => number ): number => lines.reduce( ( a, x ) => a + f( x ), 0 );
	const budget = sum( ( x ) => x.budget );
	const paid = sum( ( x ) => Math.min( x.paid, x.budget ) );
	const over = sum( ( x ) => Math.max( 0, x.paid - x.budget ) );
	const pct = ( a: number, c: number ): number => ( c ? Math.round( 100 * a / c ) : 0 );
	const setPaid = ( name: string, amount: number ): void => b.edit( { paid: { ...s.paid, [ name ]: amount } } );
	const resetPaid = ( name: string ): void => {

		const next = { ...s.paid };
		delete next[ name ];
		b.edit( { paid: next } );

	};

	const input = ( value: number, onchange: ( v: number ) => void, { suffix, width = '96px', title = '' }: { suffix: string, width?: string, title?: string } ): HTMLElement => {

		const k2 = suffix === 'money' ? fx.factor : 1; // money in the currency of the top bar
		const box = el( 'input', { type: 'number', step: 'any', min: '0', value: String( Math.round( value * k2 * 100 ) / 100 ), className: 'cp-bp-input cp-spend-in', title } );
		box.style.width = width;
		box.addEventListener( 'change', () => onchange( ( Number( box.value ) || 0 ) / k2 ) );
		box.addEventListener( 'keydown', ( e ) => {

			if ( e.key === 'Enter' ) box.blur();

		} );
		return el( 'span', { className: 'cp-spend-field' }, suffix === 'money' ? el( 'small', {}, fx.symbol.trim() ) : null, box, suffix === '%' ? el( 'small', {}, '%' ) : null );

	};

	const bar = ( a: number, c: number ): HTMLElement => el( 'span', { className: 'cp-spend-bar', title: `${ pct( a, c ) }% paid` }, el( 'i', { style: { width: `${ Math.min( 100, pct( a, c ) ) }%` } } ) );
	const body = el( 'tbody', {}, ...lines.map( ( x ) => el( 'tr', { className: x.derived ? 'is-derived' : '' },
		el( 'td', {}, el( 'b', {}, x.name ), el( 'small', { className: 'cp-spend-how' }, x.how ) ),
		el( 'td', { className: 'is-num' }, usd( x.budget ) ),
		el( 'td', { className: 'is-num' }, x.derived
			? el( 'span', { className: 'cp-spend-derived', title: 'Computed from the progress of the works: change it with the progress of the tasks (Construction planning > Schedule)' }, usd( x.paid ), el( 'small', {}, ' ƒ' ) )
			: input( x.paid, ( a ) => setPaid( x.name, a ), { suffix: 'money', title: 'Amount paid to date' } ) ),
		el( 'td', {}, el( 'span', { className: 'cp-spend-prog' }, bar( x.paid, x.budget ),
			x.derived ? el( 'b', {}, `${ pct( x.paid, x.budget ) }%` ) : input( pct( x.paid, x.budget ), ( q ) => setPaid( x.name, x.budget * Math.min( 100, q ) / 100 ), { suffix: '%', width: '58px', title: 'Share of the budget paid to date' } ) ) ),
		el( 'td', { className: `is-num${ x.paid > x.budget + 0.5 ? ' is-bad' : '' }` }, x.paid > x.budget + 0.5 ? `${ usd( x.paid - x.budget ) } over` : el( 'b', {}, usd( x.budget - x.paid ) ) ),
		el( 'td', { className: 'cp-spend-act' }, x.typed ? el( 'button', { type: 'button', className: 'cp-bp-undo', title: 'Back to the default', onclick: () => resetPaid( x.name ) }, '↺' ) : null ),
	) ) );
	const table = el( 'table', { className: 'cp-cf-table cp-spend-table' },
		el( 'thead', {}, el( 'tr', {}, ...[ 'Cost', 'Budget', 'Paid to date', 'Progress', 'Still to pay', '' ].map( ( h, i ) => el( 'th', { className: i === 1 || i === 2 || i === 4 ? 'is-num' : '' }, h ) ) ) ),
		body,
		el( 'tfoot', {}, el( 'tr', {}, el( 'td', {}, el( 'b', {}, 'Total costs' ) ), el( 'td', { className: 'is-num' }, el( 'b', {}, usd( budget ) ) ), el( 'td', { className: 'is-num' }, el( 'b', {}, usd( paid ) ) ),
			el( 'td', {}, el( 'span', { className: 'cp-spend-prog' }, bar( paid, budget ), el( 'b', {}, `${ pct( paid, budget ) }%` ) ) ), el( 'td', { className: 'is-num' }, el( 'b', {}, usd( budget - paid ) ) ), el( 'td', {} ) ) ) );

	const funded = b.val( b.keys().funded );
	const gap = funded - paid - over;
	const fundedLabel = b.labelCell( 'Business Plan', /^\s*Funded as of/i )?.v ?? 'Funded before today';
	return add( el( 'div', { className: 'cp-sr2' } ),
		kpis(
			kpi( 'Total costs', usd( budget ), `${ lines.length } cost lines of the business plan` ),
			kpi( 'Paid to date', usd( paid + over ), `${ pct( paid, budget ) }% of the total costs` ),
			kpi( 'Still to pay', usd( budget - paid ), `construction ${ usd( ( lines[ 0 ]?.budget ?? 0 ) - ( lines[ 0 ]?.paid ?? 0 ) ) } + other costs ${ usd( lines.slice( 1 ).reduce( ( a, x ) => a + Math.max( 0, x.budget - x.paid ), 0 ) ) }` ),
			kpi( String( fundedLabel ).replace( /^\s*Funded/, 'Funded' ), usd( funded ), Math.abs( gap ) < 1 ? 'the same as the paid to date' : gap > 0 ? `${ usd( gap ) } not spent yet: the cash at the start` : `${ usd( - gap ) } less than the paid to date`, { warn: gap <= - 1 ? `The costs paid to date (${ usd( paid + over ) }) are more than the money funded before today. Some costs paid to date are not funded.` : null } ),
		),
		el( 'section', { className: 'cp-bp-card' }, el( 'h3', {}, 'Costs: paid and still to pay' ), table,
			el( 'p', { className: 'cp-bp-note' }, `Construction: the work done to date in the cost plan, at its BOQ value (ƒ, computed; change it with the progress of the tasks). The other costs: type the amount paid (in ${ fx.code }) or the percent. What is still to pay goes into the funding and the cash flow: the other costs at today (the show residence on its day), the commission at each sale. The budgets come from the business plan. The changes stay in this page.` ) ),
		v ? chartGrid( b, v.rows, v.input, v.result, v.invShare, { only: [ 'Spending' ], tabKey: 'spend' } ) : null,
	);

}
