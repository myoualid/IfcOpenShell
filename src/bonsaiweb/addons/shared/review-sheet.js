// This file was generated with the assistance of an AI coding tool.
//
// The plan-review sheets (Construction Protocol review.css): a dated Gantt
// and a cost table. These replace the old workspace grids. Rows come from
// the live IFC work schedule and cost schedule.

const DAY = 86400000;
const ZOOM = { week: 84, month: 26 };

const parse = ( day ) => {

	if ( ! day ) return NaN;
	return Date.parse( `${ String( day ).slice( 0, 10 ) }T00:00:00Z` );

};

const short = ( day ) => ( Number.isFinite( parse( day ) )
	? new Date( parse( day ) ).toLocaleDateString( 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' } )
	: '—' );

function el( tag, props = {}, ...children ) {

	const node = document.createElement( tag );
	for ( const [ key, value ] of Object.entries( props ) ) {

		if ( value == null || value === false ) continue;
		if ( key === 'className' ) node.className = value;
		else if ( key === 'style' && typeof value === 'object' ) Object.assign( node.style, value );
		else if ( key.startsWith( 'on' ) && typeof value === 'function' ) node.addEventListener( key.slice( 2 ).toLowerCase(), value );
		else if ( key === 'dataset' ) Object.assign( node.dataset, value );
		else node.setAttribute( key, value === true ? '' : value );

	}

	for ( const child of children.flat() ) {

		if ( child == null || child === false ) continue;
		node.append( typeof child === 'string' || typeof child === 'number' ? document.createTextNode( String( child ) ) : child );

	}

	return node;

}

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

	const months = el( 'div', { className: 'cp-rv-months', style: { width: `${ a.span }px` } } );
	let current = '';
	weeks.forEach( ( week, index ) => {

		const month = week.slice( 0, 7 );
		if ( month === current ) return;
		current = month;
		const date = new Date( parse( week ) );
		months.append( el( 'span', { style: { left: `${ index * a.pxWeek }px` } }, date.toLocaleDateString( 'en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' } ) ) );

	} );
	const ticks = el( 'div', { className: 'cp-rv-weeks', style: { width: `${ a.span }px` } } );
	if ( a.pxWeek >= 40 ) weeks.forEach( ( week, index ) => ticks.append( el( 'span', { style: { left: `${ index * a.pxWeek }px`, width: `${ a.pxWeek }px` } }, short( week ) ) ) );
	const label = el( 'div', { className: 'cp-rv-label' },
		el( 'span', { className: 'cp-rv-name' }, el( 'span', { className: 'cp-rv-title' }, 'Task' ) ),
		el( 'span', { className: 'cp-rv-when' }, 'Start' ),
		el( 'span', { className: 'cp-rv-when' }, 'End' ),
	);
	const now = Date.now();
	const track = el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } }, months, ticks );
	if ( now >= parse( weeks[ 0 ] ) && now <= parse( weeks.at( - 1 ) ) + 7 * DAY ) {

		track.append( el( 'em', { className: 'cp-rv-today', style: { left: `${ ( ( now - parse( weeks[ 0 ] ) ) / DAY ) * a.pxDay }px` } } ) );

	}

	return el( 'div', { className: 'cp-rv-row cp-rv-axis' }, label, track );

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
		return el( 'i', { className: 'cp-rv-summary', style: { left: `${ left }px`, width: `${ width }px` } }, el( 'b', { style: { width: `${ done }%` } } ) );

	}

	const cls = [ row.isCritical ? 'critical' : '', ( row.completion ?? 0 ) >= 1 ? 'done' : '' ].filter( Boolean ).join( ' ' );
	return el( 'i', { className: `cp-rv-bar ${ cls }`.trim(), style: { left: `${ left }px`, width: `${ width }px` }, title: row.name },
		el( 'b', { style: { width: `${ Math.round( ( row.completion ?? 0 ) * 100 ) }%` } } ),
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

		host.append( el( 'p', { className: 'cp-rv-empty' }, 'No tasks yet.' ) );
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
	const sheet = el( 'div', { className: 'cp-rv-sheet is-dated', style: { width: `${ a.label + a.span }px`, '--rv-label': `${ a.label }px` } } );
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
		sheet.append( el( 'div', {
			className: `cp-rv-row${ group }${ selected }`,
			dataset: { id: row.id },
			onclick: () => onSelect?.( row.id ),
		},
		el( 'div', { className: 'cp-rv-label', title: row.name },
			el( 'span', { className: 'cp-rv-name', style: { paddingLeft: `${ row.depth * 14 }px` } },
				el( 'span', { className: 'cp-rv-line' },
					row.hasChildren ? el( 'i', {
						className: 'cp-rv-twist',
						onclick: ( event ) => {

							event.stopPropagation();
							onToggle?.( row.id );

						},
					}, open ? '▾' : '▸' ) : el( 'i', { className: 'cp-rv-twist' } ),
					row.identification ? el( 'code', {}, row.identification ) : null,
					el( 'span', { className: 'cp-rv-title' }, row.name ),
				),
				el( 'small', {}, row.hasChildren ? '' : `${ Math.round( ( row.completion ?? 0 ) * 100 ) }%` ),
			),
			el( 'span', { className: 'cp-rv-when' }, short( row.start ) ),
			el( 'span', { className: 'cp-rv-when' }, short( row.finish ) ),
		),
		el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } }, bar( row, a ) ),
		) );

	}

	if ( ! visible.size ) sheet.append( el( 'p', { className: 'cp-rv-empty' }, 'No task matches.' ) );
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
	const sheet = el( 'div', { className: 'cp-rv-cost' } );
	sheet.append( el( 'div', { className: 'cp-rv-cost-row head' },
		el( 'span', {}, 'Item' ),
		el( 'span', {}, 'Qty' ),
		el( 'span', {}, 'Unit' ),
		el( 'span', {}, 'Rate' ),
		el( 'span', {}, 'Total' ),
		el( 'span', {}, '' ),
		el( 'span', {}, 'Share of schedule' ),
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
		sheet.append( el( 'div', {
			className: `cp-rv-cost-row${ row.hasChildren ? ' branch' : '' }${ row.id === activeId ? ' is-selected' : '' }`,
			onclick: () => onSelect?.( row.id ),
		},
		el( 'span', { style: { paddingLeft: `${ row.depth * 14 }px` } },
			row.hasChildren ? el( 'i', {
				className: 'cp-rv-twist',
				onclick: ( event ) => {

					event.stopPropagation();
					onToggle?.( row.id );

				},
			}, open ? '▾' : '▸' ) : el( 'i', { className: 'cp-rv-twist' } ),
			row.identification ? el( 'code', {}, row.identification ) : null,
			` ${ row.name }`,
		),
		el( 'span', {}, row.quantity ?? '' ),
		el( 'span', {}, row.unitSymbol || '' ),
		el( 'span', {}, row.appliedValue == null ? '' : money( row.appliedValue ) ),
		el( 'span', {}, money( row.totalCost || 0 ) ),
		el( 'span', {} ),
		el( 'span', { className: 'cp-rv-meter', title: money( row.totalCost || 0 ) },
			el( 'i', { className: 'spent', style: { width: `${ share }%` } } ),
		),
		) );

	}

	if ( ! rows.length ) sheet.append( el( 'p', { className: 'cp-rv-empty' }, 'No cost items yet.' ) );
	else if ( ! visible.size ) sheet.append( el( 'p', { className: 'cp-rv-empty' }, 'No item matches.' ) );
	else {

		sheet.append( el( 'div', { className: 'cp-rv-cost-row total' },
			el( 'span', {}, 'Total' ),
			el( 'span', {} ), el( 'span', {} ), el( 'span', {} ),
			el( 'span', {}, money( total ) ),
			el( 'span', {} ), el( 'span', {} ),
		) );

	}

	host.append( sheet );

}
