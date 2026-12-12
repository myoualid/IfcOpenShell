// This file was generated with the assistance of an AI coding tool.
//
// The Resources tab: the crews, the equipment and the materials, each with
// its load by week on the time axis of the schedule.

import type { Crew, Equipment, Links, Material, Review } from '../../programme/types.js';
import { el, svgEl } from '../dom.js';
import { short, text } from './format.js';
import { visible } from './schedule.js';
import { stateClass } from './state.js';
import type { View } from './state.js';
import { axis, gridLines, timeHeader } from './timeline.js';
import type { Axis } from './timeline.js';

interface LoadOptions {
	onSite?: boolean[] | null;
	unit?: string;
	max?: number | null;
}

function loadStrip( m: Review, values: number[], a: Axis, { onSite = null, unit = '', max = null }: LoadOptions = {} ): SVGElement {

	const top = max ?? Math.max( 1, ...values );
	const h = 26;
	const s = svgEl( 'svg', { width: a.span, height: h, class: 'cp-rv-load' } );
	if ( onSite ) onSite.forEach( ( on, i ) => on && s.append( svgEl( 'rect', { x: i * a.pxWeek, y: 0, width: a.pxWeek, height: h, class: 'site' } ) ) );
	values.forEach( ( v, i ) => {

		if ( ! v ) return;
		const bh = Math.max( 1, ( v / top ) * ( h - 3 ) );
		s.append( svgEl( 'rect', { x: i * a.pxWeek + 1, y: h - bh, width: Math.max( 1, a.pxWeek - 2 ), height: bh, class: 'bar' },
			svgEl( 'title', {}, `w/c ${ short( m.weeks[ i ] ) }: ${ Math.round( v * 10 ) / 10 } ${ unit }` ) ) );

	} );
	return s;

}

type Resource = Crew | Equipment | Material;

export function renderResources( view: View, m: Review, links: Links | null ): HTMLElement {

	const { ui } = view;
	const a = axis( view, m );
	const wrap = el( 'div', { className: 'cp-rv-sheet', style: { width: `${ a.label + a.span + a.tail }px` } } );
	wrap.append( timeHeader( view, m, a ), gridLines( m, a ) );
	const matches = ( haystack: string ): boolean => ! ui.search || haystack.includes( ui.search.toLowerCase() );
	const blockOk = ( r: Resource ): boolean => ! ui.block || r.tasks.some( ( id ) => ( m.item( `task:${ id }` ) as { block?: string } | null )?.block === ui.block );
	const section = <R extends Resource>( title: string, rows: R[], meta: ( r: R ) => string, opts: ( r: R ) => LoadOptions ): void => {

		const list = rows.filter( ( r ) => blockOk( r ) && matches( text( r.id, r.name, 'supplier' in r ? r.supplier : null, 'cls' in r ? r.cls : null ) ) && visible( view, r.key, links ) );
		if ( ! list.length ) return;
		wrap.append( el( 'div', { className: 'cp-rv-row cp-rv-group' }, el( 'div', { className: 'cp-rv-label' }, el( 'span', {}, title ), el( 'small', {}, `${ list.length }` ) ), el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } } ) ) );
		for ( const r of list ) {

			wrap.append( el( 'div', { className: `cp-rv-row cp-rv-res${ stateClass( r.key, ui.selected, links ) }`, dataset: { key: r.key }, onclick: () => view.select( r.key ) },
				el( 'div', { className: 'cp-rv-label', title: r.name }, el( 'span', {}, r.name ), el( 'small', {}, meta( r ) ) ),
				el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } }, loadStrip( m, r.load, a, opts( r ) ) ),
			) );

		}

	};

	section( 'Crews · gangs on site', m.crews, ( r ) => `${ r.supplier ?? 'not let' } · ${ r.tasks.length } tasks · ${ r.today } gangs today`, () => ( { unit: 'gangs' } ) );
	section( 'Equipment · tasks served', m.equipment, ( r ) => `${ r.cls.replace( /([a-z])([A-Z])/g, '$1 $2' ) } · ${ short( r.mobilise ) }–${ short( r.demobilise ) } · ${ r.today } tasks today`, ( r ) => ( { onSite: r.onSite, unit: 'tasks' } ) );
	section( 'Materials · used per week', m.materials, ( r ) => `${ r.supplier ?? '' } · ${ Math.round( r.total ).toLocaleString( 'en-GB' ) } ${ r.unit } in all`, ( r ) => ( { unit: r.unit } ) );
	return wrap;

}
