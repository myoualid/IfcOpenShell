// This file was generated with the assistance of an AI coding tool.
//
// The A3 Gantt chart of the review, in the layout of a scheduling program:
//   task table at the left: code, task name, duration, start, finish, budget
//   timeline at the right: year, month and week rows; monthly and weekly grid
//   one group for each phase in build order (summary row and summary bar), key milestones first,
//   other milestones last; status date; the days with no work after the status date hatched;
//   links between the tasks of a page: optional (off by default).
//
//   ganttPages( tasks, options ) → [ svg string ]   one A3 landscape page each (1587 x 1123 px)

const FONT = 'Montserrat, \'Segoe UI\', system-ui, sans-serif';
const DAY = 86400000;
const W = 1587;
const H = 1123;
const C = {
	ink: '#111111', head: '#1F3A5F', line: '#9AA6B4', rule: '#D5DBE3', faint: '#EEF1F4', sum: '#DCE6F2', headBg: '#F3F5F8',
	month: '#8C9AAB', week: '#E4E8ED', done: '#6AA84F', critical: '#C0392B', float: '#2A9D8F', bar: '#2B3440', summary: '#1B1F24',
	link: '#4A5563', status: '#C0392B', hatch: '#AEB8C6', dim: '#444444',
} as const;
const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];
const KEY_MILESTONE = /\.M\d+$/;
const SUM_FILL = [ '#A9C0DE', '#C5D5EA', '#DCE6F2', '#EEF3F9' ]; // summary rows: root, level 1, 2, 3 and below
const indent = ( level: number | null | undefined ): string => ' '.repeat( level ?? 0 ); // one em space a level

const esc = ( s: unknown ): string => String( s ?? '' ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );
const ms = ( day: string ): number => Date.parse( `${ day }T00:00:00Z` );
const dmy = ( day: string ): string => {

	const d = new Date( ms( day ) );
	return `${ String( d.getUTCDate() ).padStart( 2, '0' ) } ${ MONTHS[ d.getUTCMonth() ] } ${ String( d.getUTCFullYear() ).slice( 2 ) }`;

};

/** A task of the review, with the fields the Gantt chart reads. Days are 'YYYY-MM-DD'. */
export interface GanttTask {
	id: string;
	name: string;
	phase?: string | null;
	start?: string | null;
	finish?: string | null;
	/** working days */
	duration?: number | null;
	/** 0 to 1 */
	completion?: number | null;
	critical?: boolean | null;
	milestone?: boolean | null;
	cost?: { budget?: number | null } | null;
}

/** A link between two tasks. */
export interface GanttLink {
	from: string;
	to: string;
	/** 'FINISH_START' when not given */
	type?: string | null;
}

/** A summary row: a group of tasks. */
export interface GanttSumRow {
	kind: 'sum';
	level?: number | null;
	name: string;
	code?: string | null;
	tasks: GanttTask[];
	/** the number of the row, set by ganttPages */
	id?: number;
}

/** The row of a task. */
export interface GanttTaskRow {
	kind: 'task';
	level?: number | null;
	task: GanttTask;
	/** the text of the row; the name of the task when not given */
	title?: string | null;
	/** the number of the row, set by ganttPages */
	id?: number;
}

export type GanttRow = GanttSumRow | GanttTaskRow;

type Dated = GanttTask & { start: string, finish: string };
const isDated = ( t: GanttTask ): t is Dated => Boolean( t.start && t.finish );

// The first start and the last finish of tasks (a task with no date does not count).
const firstStart = ( tasks: GanttTask[] ): string => tasks.reduce( ( a, t ) => ( t.start != null && t.start < a ? t.start : a ), '9999' );
const lastFinish = ( tasks: GanttTask[] ): string => tasks.reduce( ( a, t ) => ( t.finish != null && t.finish > a ? t.finish : a ), '0000' );

/** The phase of a task: code (third part of the task code, else the phase name) and name. */
function phaseOf( t: GanttTask ): { code: string, name: string } {

	if ( t.milestone ) return KEY_MILESTONE.test( t.id ) ? { code: '~key', name: 'Key milestones' } : { code: '~ms', name: 'Work package milestones: completion of each package' };
	const parts = t.id.split( '.' );
	const name = String( t.phase ?? 'Other work' ).replace( /^(Building|Site) - /, '' );
	return { code: parts.length > 3 ? parts[ 2 ] as string : name, name };

}

/** Rows: a summary row for each phase, then its tasks. */
function rowsOf( tasks: Dated[], phaseOrder: string[] | null ): GanttRow[] {

	const groups = new Map<string, { code: string, name: string, tasks: Dated[] }>();
	for ( const t of tasks ) {

		const p = phaseOf( t );
		let g = groups.get( p.code );
		if ( ! g ) groups.set( p.code, g = { ...p, tasks: [] } );
		g.tasks.push( t );

	}

	const first = ( g: { tasks: Dated[] } ): string => firstStart( g.tasks );
	const rank = ( g: { code: string } ): number => ( g.code === '~key' ? - 1 : g.code === '~ms' ? 1e6 : phaseOrder?.includes( g.code ) ? phaseOrder.indexOf( g.code ) : 1e5 );
	const list = [ ...groups.values() ].sort( ( a, b ) => rank( a ) - rank( b ) || ( first( a ) < first( b ) ? - 1 : 1 ) );
	const rows: GanttRow[] = [];
	for ( const g of list ) {

		const sorted = [ ...g.tasks ].sort( ( a, b ) => ( a.start < b.start ? - 1 : a.start > b.start ? 1 : a.finish < b.finish ? - 1 : a.finish > b.finish ? 1 : a.id < b.id ? - 1 : 1 ) );
		rows.push( { kind: 'sum', level: 0, name: g.name, code: '', tasks: sorted } );
		for ( const t of sorted ) rows.push( { kind: 'task', level: 1, task: t, title: t.name } );

	}

	return rows;

}

/** Pages of rows: a phase heading is never the last rows of a page. */
function paginate( rows: GanttRow[], perPage: number ): GanttRow[][] {

	const pages: GanttRow[][] = [];
	let cur: GanttRow[] = [];
	for ( const r of rows ) {

		if ( cur.length === perPage || ( r.kind === 'sum' && cur.length >= perPage - 2 - ( r.level ?? 0 ) ) ) {

			pages.push( cur );
			cur = [];

		}

		cur.push( r );

	}

	if ( cur.length ) pages.push( cur );
	return pages;

}

export interface GanttOptions {
	/** drawn when showLinks */
	links?: GanttLink[];
	showLinks?: boolean;
	/** 'YYYY-MM-DD' */
	statusDate?: string | null;
	/** the working days from start to finish (for the summary rows) */
	workingDays?: ( ( start: string, finish: string ) => number | null | undefined ) | null;
	/** the text of a budget, in the currency shown */
	money?: ( value: number ) => string;
	title?: string;
	subtitle?: string;
	note?: string;
	/** the phase codes in build order (else by first start), when no rows are given */
	phaseOrder?: string[] | null;
	/** nested rows (the "Group by" of the schedule); default: the phases in build order. Their id is set. */
	rows?: GanttRow[] | null;
	/** the name of the nesting, for the subtitle */
	groupedBy?: string | null;
}

/** The Gantt pages: one SVG string for each A3 landscape page. */
export function ganttPages( tasks: GanttTask[], { links = [], showLinks = false, statusDate = null, workingDays = null, money = ( v ) => String( Math.round( v ) ), title = 'Construction programme', subtitle = '', note = '', phaseOrder = null, rows: given = null, groupedBy = null }: GanttOptions = {} ): string[] {

	const dated = tasks.filter( isDated );
	if ( ! dated.length ) return [];
	const rows = ( given ?? rowsOf( dated, phaseOrder ) ).filter( ( r ) => r.kind === 'sum' || ( r.task.start && r.task.finish ) );
	rows.forEach( ( r, i ) => ( r.id = i + 1 ) );
	const perPage = 74;
	const pages = paginate( rows, perPage );
	const startDay = firstStart( dated );
	const endDay = lastFinish( dated );
	const s0 = new Date( ms( startDay ) );
	const e0 = new Date( ms( endDay ) );
	const lo = Date.UTC( s0.getUTCFullYear(), s0.getUTCMonth(), 1 );
	const hi = Date.UTC( e0.getUTCFullYear(), e0.getUTCMonth() + 1, 1 );
	// the days after the status date with no work (site closed): to the first start of work to come
	let gap: [ number, number ] | null = null;
	if ( statusDate ) {

		const next = firstStart( dated.filter( ( t ) => ! t.milestone && t.start > statusDate ) );
		// (tasks that run through the closure, such as site security, do not count)
		if ( next !== '9999' && ( ms( next ) - ms( statusDate ) ) / DAY > 7 ) gap = [ ms( statusDate ) + DAY, ms( next ) ];

	}

	// geometry (px; 1 px = 0.2646 mm on the A3 page)
	const L = 18;
	const R = W - 18;
	const tableW = 0.37 * ( R - L );
	const gx0 = L + tableW;
	const gx1 = R;
	const top = 78;
	const hr = 14; // height of a timescale row
	const y0 = top + 3 * hr; // first task row
	const rh = ( H - y0 - 46 ) / perPage;
	const pxDay = ( gx1 - gx0 ) / ( ( hi - lo ) / DAY );
	const X = ( t: number ): number => gx0 + ( t - lo ) / DAY * pxDay;
	// no ID column: the codes give the structure
	const cols = ( [[ 'Code', 0, 0.19, 'start' ], [ 'Task name', 0.19, 0.665, 'start' ], [ 'Dur.', 0.665, 0.73, 'end' ],
		[ 'Start', 0.73, 0.815, 'end' ], [ 'Finish', 0.815, 0.9, 'end' ], [ 'Budget', 0.9, 1, 'end' ]] as const ).map( ( [ name, a, b, anchor ] ) => ( { name, x0: L + a * tableW, x1: L + b * tableW, anchor } ) );
	const linksTo = new Map<string, GanttLink[]>();
	for ( const l of links ) {

		let list = linksTo.get( l.to );
		if ( ! list ) linksTo.set( l.to, list = [] );
		list.push( l );

	}

	return pages.map( ( chunk, pi ) => {

		const p: string[] = [];
		const n = chunk.length;
		const yb = y0 + n * rh;
		const text = ( x: number, y: number, s: string, { size = 7.2, fill = C.ink as string, anchor = 'start', weight = 400, clip = null }: { size?: number, fill?: string, anchor?: string, weight?: number, clip?: string | null } = {} ): void => {

			p.push( `<text x="${ x.toFixed( 1 ) }" y="${ y.toFixed( 1 ) }" font-size="${ size }" fill="${ fill }" text-anchor="${ anchor }" font-weight="${ weight }" dominant-baseline="central"${ clip ? ` clip-path="url(#${ clip })"` : '' }>${ esc( s ) }</text>` );

		};

		const line = ( x1: number, y1: number, x2: number, y2: number, stroke: string, w = 0.5, extra = '' ): void => {

			p.push( `<line x1="${ x1.toFixed( 1 ) }" y1="${ y1.toFixed( 1 ) }" x2="${ x2.toFixed( 1 ) }" y2="${ y2.toFixed( 1 ) }" stroke="${ stroke }" stroke-width="${ w }"${ extra }/>` );

		};

		const rect = ( x: number, y: number, w: number, h: number, fill: string, extra = '' ): void => {

			p.push( `<rect x="${ x.toFixed( 1 ) }" y="${ y.toFixed( 1 ) }" width="${ Math.max( 0, w ).toFixed( 1 ) }" height="${ h.toFixed( 1 ) }" fill="${ fill }"${ extra }/>` );

		};

		const defs = [ `<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${ C.hatch }" stroke-width="1.4"/></pattern>` ];
		cols.forEach( ( c, i ) => defs.push( `<clipPath id="c${ i }"><rect x="${ c.x0 + 2 }" y="0" width="${ c.x1 - c.x0 - 4 }" height="${ H }"/></clipPath>` ) );

		// title block
		text( L, 26, title, { size: 16, weight: 700, fill: C.head } );
		const sub = [ subtitle, groupedBy && `grouped by: ${ groupedBy.toLowerCase() }` ].filter( Boolean ).join( ' · ' );
		if ( sub ) text( L, 48, sub, { size: 9.3, fill: C.dim } );
		text( R, 26, `Gantt chart, page ${ pi + 1 } of ${ pages.length }`, { size: 10.5, fill: C.head, anchor: 'end' } );

		// header band
		rect( L, top, R - L, 3 * hr, C.headBg, ` stroke="${ C.line }" stroke-width="0.6"` );
		for ( const c of cols ) {

			text( c.anchor === 'end' ? c.x1 - 3 : c.x0 + 3, top + 1.5 * hr, c.name, { size: 8.2, weight: 700, fill: C.head, anchor: c.anchor } );
			line( c.x0, top, c.x0, yb, C.line, 0.45 );

		}

		line( gx0, top, gx0, yb, C.line, 0.7 );
		// timescale
		for ( let y = new Date( lo ).getUTCFullYear(); Date.UTC( y, 0, 1 ) < hi; y ++ ) {

			const a = Math.max( lo, Date.UTC( y, 0, 1 ) );
			const b = Math.min( hi, Date.UTC( y + 1, 0, 1 ) );
			rect( X( a ), top, X( b ) - X( a ), hr, 'none', ` stroke="${ C.line }" stroke-width="0.6"` );
			text( ( X( a ) + X( b ) ) / 2, top + hr / 2, String( y ), { size: 8.4, weight: 700, fill: C.head, anchor: 'middle' } );

		}

		for ( let m = lo; m < hi; ) {

			const d = new Date( m );
			const next = Date.UTC( d.getUTCFullYear(), d.getUTCMonth() + 1, 1 );
			rect( X( m ), top + hr, X( next ) - X( m ), hr, 'none', ` stroke="${ C.line }" stroke-width="0.5"` );
			text( ( X( m ) + X( next ) ) / 2, top + 1.5 * hr, MONTHS[ d.getUTCMonth() ] as string, { size: 7.5, fill: C.head, anchor: 'middle' } );
			line( X( m ), y0, X( m ), yb, C.month, 0.6 );
			m = next;

		}

		const firstMonday = lo + ( ( 8 - new Date( lo ).getUTCDay() ) % 7 ) * DAY;
		for ( let w = firstMonday; w < hi; w += 7 * DAY ) {

			line( X( w ), top + 2 * hr, X( w ), yb, C.week, 0.4 );
			if ( X( w ) + 7 * pxDay <= gx1 + 0.1 ) text( X( w ) + 3.5 * pxDay, top + 2.5 * hr, String( new Date( w ).getUTCDate() ).padStart( 2, '0' ), { size: 4.6, fill: '#555555', anchor: 'middle' } );

		}

		// rows
		const pos = new Map<string, number>();
		chunk.forEach( ( r, i ) => r.kind === 'task' && pos.set( r.task.id, i ) );
		chunk.forEach( ( r, i ) => {

			if ( r.kind === 'sum' ) rect( L, y0 + i * rh, R - L, rh, SUM_FILL[ Math.min( r.level ?? 0, 3 ) ] as string );
			line( L, y0 + ( i + 1 ) * rh, gx0, y0 + ( i + 1 ) * rh, C.rule, 0.35 );
			line( gx0, y0 + ( i + 1 ) * rh, gx1, y0 + ( i + 1 ) * rh, C.faint, 0.3 );

		} );
		if ( gap ) {

			rect( X( gap[ 0 ] ), y0, X( gap[ 1 ] ) - X( gap[ 0 ] ), n * rh, 'url(#hatch)' );
			p.push( `<text x="${ ( ( X( gap[ 0 ] ) + X( gap[ 1 ] ) ) / 2 ).toFixed( 1 ) }" y="${ ( y0 + 6 ).toFixed( 1 ) }" font-size="5.6" fill="#6B7686" text-anchor="end" transform="rotate(-90 ${ ( ( X( gap[ 0 ] ) + X( gap[ 1 ] ) ) / 2 ).toFixed( 1 ) } ${ ( y0 + 6 ).toFixed( 1 ) })" dominant-baseline="central">site closed</text>` );

		}

		const bars: string[] = [];
		chunk.forEach( ( r, i ) => {

			const yc = y0 + ( i + 0.5 ) * rh;
			let vals: string[];
			let weight = 400;
			if ( r.kind === 'sum' ) {

				const s = firstStart( r.tasks );
				const f = lastFinish( r.tasks );
				const amount = r.tasks.reduce( ( a, t ) => a + ( t.cost?.budget ?? 0 ), 0 );
				const wd = workingDays?.( s, f );
				vals = [ r.code ?? '', indent( r.level ) + r.name, wd != null ? `${ wd } d` : '', dmy( s ), dmy( f ), amount ? money( amount ) : '' ];
				weight = 700;
				const x0 = X( ms( s ) );
				const x1 = X( ms( f ) + DAY );
				const k = Math.min( 4, ( x1 - x0 ) / 3 );
				const th = [ 3.2, 2.8, 2.2, 1.6 ][ Math.min( r.level ?? 0, 3 ) ] as number; // thicker bars for the upper levels
				bars.push( `<path d="M${ x0.toFixed( 1 ) } ${ ( yc - th ).toFixed( 1 ) } H${ x1.toFixed( 1 ) } V${ ( yc + 3.8 ).toFixed( 1 ) } L${ ( x1 - k ).toFixed( 1 ) } ${ ( yc + 0.8 ).toFixed( 1 ) } H${ ( x0 + k ).toFixed( 1 ) } L${ x0.toFixed( 1 ) } ${ ( yc + 3.8 ).toFixed( 1 ) } Z" fill="${ ( r.level ?? 0 ) >= 3 ? C.link : C.summary }"/>` );

			} else {

				// the task rows left are the ones with dates
				const t = r.task as Dated;
				const amount = t.cost?.budget ?? 0;
				vals = [ t.id.replace( /^[A-Z]+\./, '' ), indent( r.level ?? 1 ) + ( r.title ?? t.name ), t.milestone ? '' : `${ t.duration } d`, t.milestone ? '' : dmy( t.start ), dmy( t.finish ), amount ? money( amount ) : '' ];
				const done = ( t.completion ?? 0 ) >= 0.999;
				if ( t.milestone ) {

					const x = X( ms( t.finish ) + DAY / 2 );
					const d = 3.6;
					bars.push( `<path d="M${ x.toFixed( 1 ) } ${ ( yc - d ).toFixed( 1 ) } l${ d } ${ d } l${ - d } ${ d } l${ - d } ${ - d } Z" fill="${ done ? C.summary : '#ffffff' }" stroke="${ C.summary }" stroke-width="1"/>` );
					bars.push( `<text x="${ ( x + 6 ).toFixed( 1 ) }" y="${ yc.toFixed( 1 ) }" font-size="5.9" fill="#333333" dominant-baseline="central">${ esc( dmy( t.finish ).slice( 0, 6 ) ) }</text>` );

				} else {

					const fill = done ? C.done : t.critical ? C.critical : C.float;
					const x0 = X( ms( t.start ) );
					bars.push( `<rect x="${ x0.toFixed( 1 ) }" y="${ ( yc - 0.27 * rh ).toFixed( 1 ) }" width="${ Math.max( 1, X( ms( t.finish ) + DAY ) - x0 ).toFixed( 1 ) }" height="${ ( 0.54 * rh ).toFixed( 1 ) }" fill="${ fill }" stroke="${ C.bar }" stroke-width="0.4"/>` );

				}

				// links from the tasks of this page (finish-to-start and start-to-start)
				if ( showLinks ) for ( const l of linksTo.get( t.id ) ?? [] ) {

					const j = pos.get( l.from );
					const type = String( l.type ?? 'FINISH_START' );
					if ( j == null || ! [ 'FINISH_START', 'START_START' ].includes( type ) ) continue;
					const q = ( chunk[ j ] as GanttTaskRow ).task as Dated;
					if ( q.milestone && KEY_MILESTONE.test( q.id ) ) continue;
					const xp = type === 'FINISH_START' ? X( ms( q.finish ) + DAY ) : X( ms( q.start ) );
					const xs = X( ms( t.start ) ) + ( t.milestone ? 0.5 : 1.2 ) * pxDay;
					const xv = Math.max( xp + 1.2 * pxDay, xs );
					const down = i > j;
					const yp = y0 + ( j + 0.5 ) * rh;
					const ye = down ? yc - 0.32 * rh : yc + 0.32 * rh;
					p.push( `<path d="M${ xp.toFixed( 1 ) } ${ yp.toFixed( 1 ) } H${ xv.toFixed( 1 ) } V${ ye.toFixed( 1 ) }" fill="none" stroke="${ C.link }" stroke-width="0.4" opacity="0.75"/>` );
					p.push( `<path d="M${ ( xv - 1.4 ).toFixed( 1 ) } ${ ( ye - ( down ? 2 : - 2 ) ).toFixed( 1 ) } L${ ( xv + 1.4 ).toFixed( 1 ) } ${ ( ye - ( down ? 2 : - 2 ) ).toFixed( 1 ) } L${ xv.toFixed( 1 ) } ${ ye.toFixed( 1 ) } Z" fill="${ C.link }"/>` );

				}

			}

			cols.forEach( ( c, ci ) => text( c.anchor === 'end' ? c.x1 - 3 : c.x0 + 3, yc, vals[ ci ] as string, { size: 6.8, weight, anchor: c.anchor, clip: `c${ ci }` } ) );

		} );
		p.push( ...bars );

		// status date
		if ( statusDate ) {

			const xs = X( ms( statusDate ) );
			line( xs, top + 2 * hr, xs, yb, C.status, 1.1, ' stroke-dasharray="5 2.5"' );
			text( xs, yb + 8, `status ${ dmy( statusDate ) }`, { size: 6.6, fill: C.status, anchor: 'middle' } );

		}

		// key
		const ky = H - 22;
		if ( note ) text( L, ky, note, { size: 7.8, fill: C.dim } );
		let kx = gx0;
		for ( const [ label, fill ] of [[ 'Complete', C.done ], [ 'Critical (no float)', C.critical ], [ 'Has float', C.float ]] as const ) {

			rect( kx, ky - 4, 24, 8, fill, ` stroke="${ C.bar }" stroke-width="0.4"` );
			text( kx + 29, ky, label, { size: 7.8 } );
			kx += 112;

		}

		p.push( `<path d="M${ kx } ${ ky - 3 } h20 v6 l-3 -3 h-14 l-3 3 Z" fill="${ C.summary }"/>` );
		text( kx + 25, ky, 'phase summary', { size: 7.8 } );
		kx += 96;
		p.push( `<path d="M${ kx + 4 } ${ ky - 4 } l4 4 l-4 4 l-4 -4 Z" fill="${ C.summary }"/>` );
		text( kx + 12, ky, 'milestone reached', { size: 7.8 } );
		kx += 98;
		p.push( `<path d="M${ kx + 4 } ${ ky - 4 } l4 4 l-4 4 l-4 -4 Z" fill="#ffffff" stroke="${ C.summary }" stroke-width="1"/>` );
		text( kx + 12, ky, 'milestone to come', { size: 7.8 } );
		kx += 100;
		if ( showLinks ) {

			p.push( `<path d="M${ kx } ${ ky - 4 } H${ kx + 6 } V${ ky + 3 }" fill="none" stroke="${ C.link }" stroke-width="0.7"/><path d="M${ kx + 4.6 } ${ ky + 1.5 } L${ kx + 7.4 } ${ ky + 1.5 } L${ kx + 6 } ${ ky + 4 } Z" fill="${ C.link }"/>` );
			text( kx + 12, ky, 'link between tasks', { size: 7.8 } );
			kx += 100;

		}

		line( kx + 3, ky - 6, kx + 3, ky + 6, C.status, 1.1, ' stroke-dasharray="3 2"' );
		text( kx + 9, ky, 'status date', { size: 7.8 } );
		kx += 66;
		if ( gap ) {

			rect( kx, ky - 5, 14, 10, 'url(#hatch)' );
			text( kx + 19, ky, 'site closed', { size: 7.8 } );

		}

		return `<svg xmlns="http://www.w3.org/2000/svg" width="${ W }" height="${ H }" viewBox="0 0 ${ W } ${ H }" font-family="${ FONT }"><defs>${ defs.join( '' ) }</defs><rect width="100%" height="100%" fill="#ffffff"/>${ p.join( '' ) }</svg>`;

	} );

}
