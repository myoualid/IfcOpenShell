// This file was generated with the assistance of an AI coding tool.
//
// The plan-review sheets (Construction Protocol review.css): a dated Gantt
// and a cost table. These replace the old workspace grids. Rows come from
// the live IFC work schedule and cost schedule.

import { h } from './dom.js';

const DAY = 86400000;
const ZOOM = { week: 84, month: 26 };

const parse = ( day ) => {

	if ( ! day ) return NaN;
	return Date.parse( `${ String( day ).slice( 0, 10 ) }T00:00:00Z` );

};

const short = ( day ) => ( Number.isFinite( parse( day ) )
	? new Date( parse( day ) ).toLocaleDateString( 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' } )
	: '—' );

function weeksBetween( start, finish ) {

	const origin = start - ( ( new Date( start ).getUTCDay() + 6 ) % 7 ) * DAY;
	const weeks = [];
	for ( let t = origin; t <= finish; t += 7 * DAY ) weeks.push( new Date( t ).toISOString().slice( 0, 10 ) );
	return weeks.length ? weeks : [ new Date( start ).toISOString().slice( 0, 10 ) ];

}

function axis( host, weeks, zoom ) {

	const width = host.clientWidth || 900;
	const label = 360;
	const pxWeek = zoom === 'fit' ? Math.max( 8, ( width - label - 24 ) / weeks.length ) : ZOOM[ zoom ] ?? ZOOM.month;
	const pxDay = pxWeek / 7;
	const origin = parse( weeks[ 0 ] );
	const x = ( day ) => ( ( parse( day ) - origin ) / DAY ) * pxDay;
	return { label, pxWeek, pxDay, x, span: weeks.length * pxWeek, weeks };

}

function timeHeader( weeks, a ) {

	const months = h( 'div', { class: 'cp-rv-months', style: { width: `${ a.span }px` } } );
	let current = '';
	weeks.forEach( ( week, index ) => {

		const month = week.slice( 0, 7 );
		if ( month === current ) return;
		current = month;
		const date = new Date( parse( week ) );
		months.append( h( 'span', { style: { left: `${ index * a.pxWeek }px` } }, date.toLocaleDateString( 'en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' } ) ) );

	} );
	const ticks = h( 'div', { class: 'cp-rv-weeks', style: { width: `${ a.span }px` } } );
	if ( a.pxWeek >= 40 ) weeks.forEach( ( week, index ) => ticks.append( h( 'span', { style: { left: `${ index * a.pxWeek }px`, width: `${ a.pxWeek }px` } }, short( week ) ) ) );
	const label = h( 'div', { class: 'cp-rv-label' },
		h( 'span', { class: 'cp-rv-name' }, h( 'span', { class: 'cp-rv-title' }, 'Task' ) ),
		h( 'span', { class: 'cp-rv-when' }, 'Start' ),
		h( 'span', { class: 'cp-rv-when' }, 'End' ),
	);
	const now = Date.now();
	const track = h( 'div', { class: 'cp-rv-track', style: { width: `${ a.span }px` } }, months, ticks );
	if ( now >= parse( weeks[ 0 ] ) && now <= parse( weeks.at( - 1 ) ) + 7 * DAY ) {

		track.append( h( 'em', { class: 'cp-rv-today', style: { left: `${ ( ( now - parse( weeks[ 0 ] ) ) / DAY ) * a.pxDay }px` } } ) );

	}

	return h( 'div', { class: 'cp-rv-row cp-rv-axis' }, label, track );

}

function bar( row, a ) {

	const start = parse( row.start );
	const finish = parse( row.finish );
	if ( ! Number.isFinite( start ) && ! Number.isFinite( finish ) ) return null;
	const from = Number.isFinite( start ) ? start : finish;
	const to = Number.isFinite( finish ) ? finish : from;
	const left = ( ( from - parse( a.weeks[ 0 ] ) ) / DAY ) * a.pxDay;
	const width = Math.max( 3, ( ( to - from ) / DAY ) * a.pxDay + a.pxDay );
	if ( row.hasChildren ) {

		const done = Math.round( ( row.completion ?? 0 ) * 100 );
		return h( 'i', { class: 'cp-rv-summary', style: { left: `${ left }px`, width: `${ width }px` } }, h( 'b', { style: { width: `${ done }%` } } ) );

	}

	const cls = [ row.isCritical ? 'critical' : '', ( row.completion ?? 0 ) >= 1 ? 'done' : '' ].filter( Boolean ).join( ' ' );
	return h( 'i', { class: `cp-rv-bar ${ cls }`.trim(), style: { left: `${ left }px`, width: `${ width }px` }, title: row.name },
		h( 'b', { style: { width: `${ Math.round( ( row.completion ?? 0 ) * 100 ) }%` } } ),
	);

}

/**
 * Draw the work-schedule Gantt with the plan-review row classes.
 * `onToggle(id)` collapses a summary. `onSelect(id)` activates a task.
 */
export function renderSchedule( host, { rows, collapsed, activeId = 0, filter = '', zoom = 'month', onToggle, onSelect } ) {

	host.replaceChildren();
	const text = filter.trim().toLowerCase();
	const visible = new Set();
	const byId = new Map( rows.map( ( row ) => [ row.id, row ] ) );
	const show = ( row ) => ! text || row.name.toLowerCase().includes( text ) || row.identification.toLowerCase().includes( text );
	for ( const row of rows ) {

		if ( ! show( row ) ) continue;
		visible.add( row.id );
		let parent = row.parentId;
		while ( parent && byId.has( parent ) ) {

			visible.add( parent );
			parent = byId.get( parent ).parentId;

		}

	}

	const dated = rows.filter( ( row ) => Number.isFinite( parse( row.start ) ) || Number.isFinite( parse( row.finish ) ) );
	if ( ! rows.length ) {

		host.append( h( 'p', { class: 'cp-rv-empty' }, 'No tasks yet.' ) );
		return;

	}

	let start = Infinity;
	let finish = - Infinity;
	for ( const row of dated ) {

		const a = parse( row.start );
		const b = parse( row.finish );
		if ( Number.isFinite( a ) ) start = Math.min( start, a );
		if ( Number.isFinite( b ) ) finish = Math.max( finish, b );

	}

	if ( ! Number.isFinite( start ) ) {

		start = Date.now();
		finish = start + 28 * DAY;

	}

	const weeks = weeksBetween( start, Math.max( finish, start + DAY ) );
	const a = axis( host, weeks, zoom );
	const sheet = h( 'div', { class: 'cp-rv-sheet is-dated', style: { width: `${ a.label + a.span }px`, '--rv-label': `${ a.label }px` } } );
	sheet.append( timeHeader( weeks, a ) );

	const hidden = new Set();
	for ( const row of rows ) {

		if ( collapsed.has( row.id ) ) {

			const mark = ( id ) => {

				for ( const child of rows ) if ( child.parentId === id ) {

					hidden.add( child.id );
					mark( child.id );

				}

			};

			mark( row.id );

		}

	}

	for ( const row of rows ) {

		if ( ! visible.has( row.id ) || hidden.has( row.id ) ) continue;
		const open = ! collapsed.has( row.id );
		const selected = row.id === activeId ? ' is-selected' : '';
		const group = row.hasChildren ? ' cp-rv-group' : '';
		sheet.append( h( 'div', {
			class: `cp-rv-row${ group }${ selected }`,
			dataset: { id: row.id },
			onclick: () => onSelect?.( row.id ),
		},
		h( 'div', { class: 'cp-rv-label', title: row.name },
			h( 'span', { class: 'cp-rv-name', style: { paddingLeft: `${ row.depth * 14 }px` } },
				h( 'span', { class: 'cp-rv-line' },
					row.hasChildren ? h( 'i', {
						class: 'cp-rv-twist',
						onclick: ( event ) => {

							event.stopPropagation();
							onToggle?.( row.id );

						},
					}, open ? '▾' : '▸' ) : h( 'i', { class: 'cp-rv-twist' } ),
					row.identification ? h( 'code', {}, row.identification ) : null,
					h( 'span', { class: 'cp-rv-title' }, row.name ),
				),
				h( 'small', {}, row.hasChildren ? '' : `${ Math.round( ( row.completion ?? 0 ) * 100 ) }%` ),
			),
			h( 'span', { class: 'cp-rv-when' }, short( row.start ) ),
			h( 'span', { class: 'cp-rv-when' }, short( row.finish ) ),
		),
		h( 'div', { class: 'cp-rv-track', style: { width: `${ a.span }px` } }, bar( row, a ) ),
		) );

	}

	if ( ! visible.size ) sheet.append( h( 'p', { class: 'cp-rv-empty' }, 'No task matches.' ) );
	host.append( sheet );

}

/**
 * Draw the cost schedule with the plan-review cost rows.
 */
export function renderCost( host, { rows, collapsed, activeId = 0, filter = '', money = ( value ) => String( value ?? '' ), onToggle, onSelect } ) {

	host.replaceChildren();
	const text = filter.trim().toLowerCase();
	const byId = new Map( rows.map( ( row ) => [ row.id, row ] ) );
	const visible = new Set();
	for ( const row of rows ) {

		const hit = ! text || row.name.toLowerCase().includes( text ) || String( row.identification ).toLowerCase().includes( text );
		if ( ! hit ) continue;
		visible.add( row.id );
		let parent = row.parentId;
		while ( parent && byId.has( parent ) ) {

			visible.add( parent );
			parent = byId.get( parent ).parentId;

		}

	}

	const total = rows.filter( ( row ) => ! row.parentId ).reduce( ( sum, row ) => sum + ( row.totalCost || 0 ), 0 );
	const sheet = h( 'div', { class: 'cp-rv-cost' } );
	sheet.append( h( 'div', { class: 'cp-rv-cost-row head' },
		h( 'span', {}, 'Item' ),
		h( 'span', {}, 'Qty' ),
		h( 'span', {}, 'Unit' ),
		h( 'span', {}, 'Rate' ),
		h( 'span', {}, 'Total' ),
		h( 'span', {}, '' ),
		h( 'span', {}, 'Share of schedule' ),
	) );

	const hidden = new Set();
	for ( const row of rows ) if ( collapsed.has( row.id ) ) {

		const mark = ( id ) => {

			for ( const child of rows ) if ( child.parentId === id ) {

				hidden.add( child.id );
				mark( child.id );

			}

		};

		mark( row.id );

	}

	for ( const row of rows ) {

		if ( ! visible.has( row.id ) || hidden.has( row.id ) ) continue;
		const open = ! collapsed.has( row.id );
		const share = total > 0 ? Math.min( 100, ( ( row.totalCost || 0 ) / total ) * 100 ) : 0;
		sheet.append( h( 'div', {
			class: `cp-rv-cost-row${ row.hasChildren ? ' branch' : '' }${ row.id === activeId ? ' is-selected' : '' }`,
			onclick: () => onSelect?.( row.id ),
		},
		h( 'span', { style: { paddingLeft: `${ row.depth * 14 }px` } },
			row.hasChildren ? h( 'i', {
				class: 'cp-rv-twist',
				onclick: ( event ) => {

					event.stopPropagation();
					onToggle?.( row.id );

				},
			}, open ? '▾' : '▸' ) : h( 'i', { class: 'cp-rv-twist' } ),
			row.identification ? h( 'code', {}, row.identification ) : null,
			` ${ row.name }`,
		),
		h( 'span', {}, row.quantity ?? '' ),
		h( 'span', {}, row.unitSymbol || '' ),
		h( 'span', {}, row.appliedValue == null ? '' : money( row.appliedValue ) ),
		h( 'span', {}, money( row.totalCost || 0 ) ),
		h( 'span', {} ),
		h( 'span', { class: 'cp-rv-meter', title: money( row.totalCost || 0 ) },
			h( 'i', { class: 'spent', style: { width: `${ share }%` } } ),
		),
		) );

	}

	if ( ! rows.length ) sheet.append( h( 'p', { class: 'cp-rv-empty' }, 'No cost items yet.' ) );
	else if ( ! visible.size ) sheet.append( h( 'p', { class: 'cp-rv-empty' }, 'No item matches.' ) );
	else {

		sheet.append( h( 'div', { class: 'cp-rv-cost-row total' },
			h( 'span', {}, 'Total' ),
			h( 'span', {} ), h( 'span', {} ), h( 'span', {} ),
			h( 'span', {}, money( total ) ),
			h( 'span', {} ), h( 'span', {} ),
		) );

	}

	host.append( sheet );

}
