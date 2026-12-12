// This file was generated with the assistance of an AI coding tool.
//
// The time axis that the schedule and the resource loads share: the scale,
// the month and week heads, the grid lines and the today line.

import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import { DAY, parse, short, ZOOM } from './format.js';
import type { View } from './state.js';

/** The time axis: weeks of the programme at the width of the zoom. */
export interface Axis {
	/** the width of the label columns */
	label: number;
	/** room after the last week, for the cost label of the last bars */
	tail: number;
	pxWeek: number;
	pxDay: number;
	origin: number;
	x: ( day: string ) => number;
	xMs: ( ms: number ) => number;
	span: number;
}

export function axis( view: View, m: Review ): Axis {

	const label = parseFloat( getComputedStyle( view.root ).getPropertyValue( '--rv-label' ) ) || 260;
	const width = view.main.clientWidth || 900;
	const tail = 64;
	const pxWeek = view.ui.zoom === 'fit' ? Math.max( 1.5, ( width - label - tail - 16 ) / m.weeks.length ) : ZOOM[ view.ui.zoom ];
	const pxDay = pxWeek / 7;
	const origin = parse( m.weeks[ 0 ] as string );
	const x = ( day: string ): number => ( ( parse( day ) - origin ) / DAY ) * pxDay;
	const xMs = ( ms: number ): number => ( ( ms - origin ) / DAY ) * pxDay;
	return { label, tail, pxWeek, pxDay, origin, x, xMs, span: m.weeks.length * pxWeek };

}

/** The today line: the day of the review. */
const markerDay = ( m: Review ): number | null => ( m.today ? parse( m.today ) : null );

// Drag the right edge of the column titles to make the task columns wider or narrower.
function labelGrip( view: View ): HTMLElement {

	const grip = el( 'i', { className: 'cp-rv-label-grip', title: 'Drag to resize the columns. Double-click: default width.' } );
	grip.addEventListener( 'dblclick', ( e ) => {

		e.stopPropagation();
		view.setPrefs( { label: undefined } );

	} );
	grip.addEventListener( 'pointerdown', ( event ) => {

		event.preventDefault();
		event.stopPropagation();
		grip.setPointerCapture( event.pointerId );
		const startX = event.clientX;
		const startW = parseFloat( getComputedStyle( view.root ).getPropertyValue( '--rv-label' ) ) || 600;
		let width: number | null = null;
		const move = ( e: PointerEvent ): void => {

			width = Math.round( Math.max( 380, Math.min( view.main.clientWidth - 120, startW + e.clientX - startX ) ) );
			view.root.style.setProperty( '--rv-label', `${ width }px` );

		};

		const up = (): void => {

			grip.removeEventListener( 'pointermove', move );
			grip.removeEventListener( 'pointerup', up );
			if ( width != null ) view.setPrefs( { label: width } );

		};

		grip.addEventListener( 'pointermove', move );
		grip.addEventListener( 'pointerup', up );

	} );
	return grip;

}

/** The head of the time axis: the months, the weeks, the today line, and the column titles of the schedule. */
export function timeHeader( view: View, m: Review, a: Axis, { dated = false } = {} ): HTMLElement {

	const months = el( 'div', { className: 'cp-rv-months', style: { width: `${ a.span }px` } } );
	let current = '';
	// A month name needs about 46px: in a narrow scale, name one month in two, three or more.
	const every = Math.max( 1, Math.ceil( 46 / ( a.pxWeek * 4.35 ) ) );
	let count = - 1;
	m.weeks.forEach( ( w, i ) => {

		const month = w.slice( 0, 7 );
		if ( month !== current ) {

			current = month;
			count ++;
			if ( count % every ) return;
			const d = new Date( parse( w ) );
			months.append( el( 'span', { style: { left: `${ i * a.pxWeek }px` } }, d.toLocaleDateString( 'en-GB', { month: 'short', year: a.pxWeek > 20 || every > 1 || d.getUTCMonth() === 0 ? '2-digit' : undefined, timeZone: 'UTC' } ) ) );

		}

	} );
	const weeks = el( 'div', { className: 'cp-rv-weeks', style: { width: `${ a.span }px` } } );
	if ( a.pxWeek >= 40 ) m.weeks.forEach( ( w, i ) => weeks.append( el( 'span', { style: { left: `${ i * a.pxWeek }px`, width: `${ a.pxWeek }px` } }, short( w ) ) ) );
	const legend = 'Baseline (thin) · live (bar) · today';
	const label = dated
		? el( 'div', { className: 'cp-rv-label cp-rv-colhead', title: legend },
			el( 'span', { className: 'cp-rv-col is-wbs' }, 'WBS code' ),
			el( 'span', { className: 'cp-rv-name' }, el( 'span', { className: 'cp-rv-title' }, 'Task' ) ),
			el( 'span', { className: 'cp-rv-when is-start' }, 'Start' ),
			el( 'span', { className: 'cp-rv-when is-end' }, 'End' ),
			el( 'span', { className: 'cp-rv-col is-duration', title: 'Duration, working days' }, 'Duration' ),
			el( 'span', { className: 'cp-rv-col is-float', title: 'Total float, working days' }, 'Float' ),
			el( 'span', { className: 'cp-rv-col is-progress' }, 'Progress' ),
			labelGrip( view ),
		)
		: el( 'div', { className: 'cp-rv-label' }, el( 'small', {}, legend ) );
	const at = markerDay( m );
	const track = el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } }, months, weeks );
	if ( at != null ) track.append( el( 'em', { className: 'cp-rv-today', style: { left: `${ a.xMs( at ) }px` } } ) );
	return el( 'div', { className: 'cp-rv-row cp-rv-axis' }, label, track );

}

/** The month boundaries and the today line, drawn once behind the rows. */
export function gridLines( m: Review, a: Axis ): HTMLElement {

	const layer = el( 'div', { className: 'cp-rv-grid', style: { left: `${ a.label }px`, width: `${ a.span }px` } } );
	let current = '';
	m.weeks.forEach( ( w, i ) => {

		if ( w.slice( 0, 7 ) !== current ) {

			current = w.slice( 0, 7 );
			layer.append( el( 'i', { style: { left: `${ i * a.pxWeek }px` } } ) );

		}

	} );
	const at = markerDay( m );
	if ( at != null ) layer.append( el( 'em', { className: '', style: { left: `${ a.xMs( at ) }px` } } ) );
	return layer;

}
