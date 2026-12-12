// This file was generated with the assistance of an AI coding tool.
//
// The Cost tab: the cost plan as a tree (budget, committed, spent, forecast,
// variance and a meter), with the total and the contingency left.

import type { Links, Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { amount, text } from './format.js';
import { visible } from './schedule.js';
import { stateClass } from './state.js';
import type { View } from './state.js';

export function renderCost( view: View, m: Review, links: Links | null ): HTMLElement {

	const cost = m.cost;
	if ( ! cost ) return el( 'p', { className: 'cp-muted cp-rv-empty' }, 'No cost plan.' );
	const { ui } = view;
	const money = view.money();
	const total = cost.total;
	const wrap = el( 'div', { className: 'cp-rv-cost' } );
	wrap.append( el( 'div', { className: 'cp-rv-cost-row head' },
		el( 'span', {}, 'WBS' ), el( 'span', {}, 'Budget' ), el( 'span', {}, 'Committed' ), el( 'span', {}, 'Spent' ), el( 'span', {}, 'Forecast' ), el( 'span', {}, 'Variance' ), el( 'span', {}, 'Spent · committed of budget' ),
	) );
	const matches = ( haystack: string ): boolean => ! ui.search || haystack.includes( ui.search.toLowerCase() );
	const filtering = Boolean( ui.search ) || Boolean( ui.block );
	const blockOk = ( code: string ): boolean => ! ui.block || ! code.startsWith( `${ cost.root }.01.` ) || code.split( '.' ).length < 3 || code.split( '.' )[ 2 ] === ui.block;
	const subtreeMatch = new Map<string, boolean>();
	const anyMatch = ( code: string ): boolean => {

		const known = subtreeMatch.get( code );
		if ( known !== undefined ) return known;
		const row = cost.row( code );
		const ok = blockOk( code ) && ( matches( text( code, row?.name ) ) || ( row?.children ?? [] ).some( anyMatch ) );
		subtreeMatch.set( code, ok );
		return ok;

	};

	const add = ( code: string ): void => {

		const r = cost.row( code );
		if ( ! r || ! blockOk( code ) ) return;
		if ( filtering && ! anyMatch( code ) ) return;
		const key = `cost:${ code }`;
		if ( visible( view, key, links ) ) {

			const open = ui.expanded.has( code ) || ( Boolean( ui.search ) && ! r.leaf );
			const pct = ( v: number ): string => `${ Math.max( 0, Math.min( 100, ( v / Math.max( 1, r.budget ) ) * 100 ) ) }%`;
			wrap.append( el( 'div', { className: `cp-rv-cost-row${ stateClass( key, ui.selected, links ) }${ r.over ? ' over' : '' }${ r.leaf ? '' : ' branch' }${ open ? ' open' : '' }`, dataset: { key }, onclick: () => view.select( key ) },
				el( 'span', { style: { paddingLeft: `${ Math.max( 0, r.level - 1 ) * 12 }px` } },
					r.leaf ? el( 'i', { className: 'cp-rv-twist' } ) : el( 'i', {
						className: 'cp-rv-twist', title: open ? 'Close' : 'Open', onclick: ( e: Event ) => {

							e.stopPropagation();
							if ( ui.expanded.has( code ) ) ui.expanded.delete( code );
							else ui.expanded.add( code );
							view.renderMain( view.review() );

						},
					}, open ? '▾' : '▸' ),
					el( 'code', {}, code.split( '.' ).slice( - 1 )[ 0 ] ), ` ${ r.name }`,
					r.task ? el( 'small', { className: 'cp-rv-tag' }, 'task' ) : null,
					r.lineType && r.lineType !== 'SUMMARY' && r.lineType !== 'WORKS' ? el( 'small', { className: 'cp-rv-tag' }, String( r.lineType ).toLowerCase() ) : null,
				),
				el( 'span', {}, amount( money, r.budget ) ), el( 'span', {}, amount( money, r.committed ) ), el( 'span', {}, amount( money, r.actual ) ), el( 'span', {}, amount( money, r.forecast ) ),
				el( 'span', { className: r.variance < 0 ? 'neg' : r.variance > 0 ? 'pos' : '' }, amount( money, r.variance ) ),
				el( 'span', { className: 'cp-rv-meter', title: `Spent ${ amount( money, r.actual ) } · committed ${ amount( money, r.committed ) } · budget ${ amount( money, r.budget ) }` },
					el( 'i', { className: 'committed', style: { width: pct( r.committed ) } } ), el( 'i', { className: 'spent', style: { width: pct( r.actual ) } } ),
					r.headroom < 0 ? el( 'i', { className: 'overrun' } ) : null,
				),
			) );
			if ( ! open ) return;

		}

		for ( const child of r.children ) add( child );

	};

	for ( const section of cost.row( cost.root )?.children ?? [] ) add( section );
	if ( total ) wrap.append( el( 'div', { className: 'cp-rv-cost-row total' },
		el( 'span', {}, `Total · contingency left ${ amount( money, cost.contingency?.remaining ) }` ),
		el( 'span', {}, amount( money, total.budget ) ), el( 'span', {}, amount( money, total.committed ) ), el( 'span', {}, amount( money, total.actual ) ), el( 'span', {}, amount( money, total.forecast ) ),
		el( 'span', { className: total.variance < 0 ? 'neg' : 'pos' }, amount( money, total.variance ) ), el( 'span', {} ),
	) );
	return wrap;

}
