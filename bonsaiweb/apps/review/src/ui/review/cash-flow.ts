// This file was generated with the assistance of an AI coding tool.
//
// The Cash flow tab: the cost to complete by month (finance/cash-flow.ts),
// two charts, a table, and the A3 page as a PDF.

import { cashFlowSvg, millions, saveCashFlowPdf, SCREEN, SCREEN_DAY } from '../../finance/cash-flow.js';
import { currencyCode, shownCurrency } from '../../finance/money.js';
import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { themeOf } from './state.js';
import type { View } from './state.js';

/** Makes the A3 cash flow page of what the review shows and saves it as a PDF. */
export async function saveCash( view: View, save: HTMLButtonElement, status: HTMLElement ): Promise<void> {

	const m = view.review();
	const data = m ? view.cash( m ) : null;
	if ( ! data ) return;
	const money = view.money();
	const shown = shownCurrency( money );
	const base = currencyCode( money );
	const name = view.project.name || 'Project';
	save.disabled = true;
	status.textContent = 'Making the PDF…';
	try {

		const saved = await saveCashFlowPdf( data, {
			title: `${ name } - cash flow planning`,
			subtitle: `Status date ${ data.status }. Works to complete ${ millions( data, data.remaining ) } + contingency ${ millions( data, data.contingency ) }. Cost to date ${ millions( data, data.toDate ) }. Total ${ millions( data, data.total ) }. Peak month ${ data.peak.label }: ${ millions( data, data.peak.total ) }.`,
			notes: [
				'Works done: the budget of each complete task (or its complete part), spread evenly over its working days to the status date. The dates of the work done come from the programme.',
				'Works to do: the budget of each task that is not complete, spread evenly over its working days (site calendar). Contingency: ' + ( data.contingencyDay ? 'none is spent to date; it is one amount on the day after the last works.' : 'phased pro rata to the works to do of each month.' ),
				'Cumulative: from zero, the work done, then the works and the contingency of each month. Amounts from the cost plan and the programme of the IFC model.',
				shown.converted ? `Amounts in ${ shown.code } at 1 ${ base } = ${ shown.rate } ${ shown.code } (rate set in the review). The cost plan is in ${ base }.` : `Amounts in ${ base }, the currency of the cost plan.`,
				`Made ${ new Date().toISOString().slice( 0, 10 ) } in the project review.`,
			],
			fileName: `${ name } - Cash Flow ${ shown.code } (${ data.status }).pdf`,
		} );
		status.textContent = saved ? `Saved: ${ saved }` : 'Not saved';

	} catch ( error ) {

		console.error( error );
		status.textContent = `The PDF failed: ${ ( error as Error ).message }`;

	} finally {

		save.disabled = false;

	}

}

export function renderCashFlow( view: View, m: Review ): HTMLElement {

	const data = view.cash( m );
	if ( ! data ) return el( 'div', { className: 'cp-cf-empty' }, 'No priced task with dates still to do: no cash flow to show.' );
	const box = el( 'div', { className: 'cp-cf' } );
	const facts: Array<[ string, string ]> = [
		[ 'Cost to date', millions( data, data.toDate ) ],
		[ 'Works to complete', millions( data, data.remaining ) ],
		[ 'Contingency', millions( data, data.contingency ) ],
		[ 'Total', millions( data, data.total ) ],
		[ `Peak month (${ data.peak.label })`, millions( data, data.peak.total ) ],
		[ 'Months', String( data.rows.length ) ],
	];
	box.append( el( 'div', { className: 'cp-cf-bar' },
		...facts.map( ( [ k, v ] ) => el( 'span', { className: 'cp-cf-fact' }, el( 'small', {}, k ), el( 'b', {}, v ) ) ),
	) );
	// Two charts, each with its own scale: the cost of each month (value on each bar), then the cumulative cost.
	const chart = el( 'div', { className: 'cp-cf-chart' } );
	const chartLine = el( 'div', { className: 'cp-cf-chart is-line' } );
	const theme = themeOf( view.prefs() ) === 'day' ? SCREEN_DAY : SCREEN;
	const draw = (): void => {

		const width = Math.max( 640, ( view.main.clientWidth || 1000 ) - 32 );
		chart.innerHTML = cashFlowSvg( data, { width, height: 400, theme, part: 'bars' } );
		chartLine.innerHTML = cashFlowSvg( data, { width, height: 280, theme, part: 'line' } );

	};

	draw();
	requestAnimationFrame( draw );
	box.append( chart, chartLine );

	// The table: one row per month; a month opens on the tasks that cost the most in it.
	const table = el( 'table', { className: 'cp-cf-table' } );
	table.append( el( 'thead', {}, el( 'tr', {}, ...[ 'Month', 'Works done', 'Works to do', 'Contingency', 'Total', 'Cumulative', 'Main tasks in the month' ].map( ( h ) => el( 'th', {}, h ) ) ) ) );
	const tbody = el( 'tbody' );
	// The cash flow is already in the currency shown: format it, do not convert it again.
	const k = ( v: number ): string => {

		const a = Math.abs( v );
		return a >= 1e6 ? `${ data.currency }${ ( a / 1e6 ).toFixed( 2 ) }M` : a >= 1e3 ? `${ data.currency }${ ( a / 1e3 ).toFixed( a >= 1e5 ? 0 : 1 ) }k` : `${ data.currency }${ Math.round( a ) }`;

	};

	for ( const r of data.rows ) {

		const top = r.tasks.slice( 0, 3 );
		tbody.append( el( 'tr', {},
			el( 'td', {}, r.label ), el( 'td', {}, r.done ? k( r.done ) : '' ), el( 'td', {}, r.works ? k( r.works ) : '' ), el( 'td', {}, r.contingency ? k( r.contingency ) : '' ), el( 'td', {}, el( 'b', {}, k( r.total ) ) ),
			el( 'td', {}, millions( data, r.cumulative ) ),
			el( 'td', { className: 'cp-cf-tasks' }, ...top.map( ( t ) => el( 'button', { type: 'button', className: 'cp-cf-task', title: `${ t.id }: ${ k( t.amount ) } in ${ r.label }`, onclick: () => view.select( `task:${ t.id }`, { jump: true } ) }, `${ t.name } (${ k( t.amount ) })` ) ) ),
		) );

	}

	table.append( tbody );
	box.append( table );
	return box;

}
