// This file was generated with the assistance of an AI coding tool.
//
// The Work orders tab: the orders by type, each with the variations of it
// under it.

import type { Links, Order, Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { amount, ORDER, short, text } from './format.js';
import { visible } from './schedule.js';
import { stateClass } from './state.js';
import type { View } from './state.js';

const RANK: Readonly<Record<string, number>> = { SUBCONTRACT: 0, HIRE_ORDER: 1, PURCHASE_ORDER: 2, WORK_ORDER: 3, VARIATION: 4 };
const rankOf = ( o: Order ): number => RANK[ String( o.type ) ] ?? NaN;

export function renderOrders( view: View, m: Review, links: Links | null ): HTMLElement {

	const { ui } = view;
	const money = view.money();
	const wrap = el( 'div', { className: 'cp-rv-cost cp-rv-orders' } );
	wrap.append( el( 'div', { className: 'cp-rv-order-row head' }, el( 'span', {}, 'Work order' ), el( 'span', {}, 'Type' ), el( 'span', {}, 'Supplier' ), el( 'span', {}, 'Value' ), el( 'span', {}, 'Lines' ), el( 'span', {}, 'Raised' ) ) );
	const matches = ( haystack: string ): boolean => ! ui.search || haystack.includes( ui.search.toLowerCase() );
	const blockOk = ( o: Order ): boolean => ! ui.block || o.lines.some( ( l ) => ! l.task || ( m.item( `task:${ l.task }` ) as { block?: string } | null )?.block === ui.block );
	const tops = m.orders.filter( ( o ) => ! o.varies ).sort( ( x, y ) => ( rankOf( x ) - rankOf( y ) ) || x.id.localeCompare( y.id ) );
	const add = ( o: Order, depth: number ): void => {

		if ( ! blockOk( o ) || ! matches( text( o.id, o.supplier, o.title, o.type, ...o.lines.map( ( l ) => l.wbs ) ) ) || ! visible( view, o.key, links ) ) return;
		wrap.append( el( 'div', { className: `cp-rv-order-row${ stateClass( o.key, ui.selected, links ) }`, dataset: { key: o.key }, onclick: () => view.select( o.key ), title: o.title },
			el( 'span', { style: { paddingLeft: `${ depth * 14 }px` } }, depth ? '↳ ' : '', el( 'code', {}, o.id ), ` ${ o.title }` ),
			el( 'span', {}, ORDER[ String( o.type ) ] ?? String( o.type ) ), el( 'span', {}, String( o.supplier ) ), el( 'span', {}, amount( money, o.value ) ),
			el( 'span', {}, o.lines.length === 1 ? o.lines[ 0 ]?.wbs ?? null : `${ o.lines.length } lines` ), el( 'span', {}, short( o.date == null ? null : String( o.date ) ) ),
		) );

	};

	for ( const o of tops ) {

		add( o, 0 );
		for ( const v of m.orders.filter( ( x ) => x.varies === o.id ) ) add( v, 1 );

	}

	return wrap;

}
