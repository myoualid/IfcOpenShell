// This file was generated with the assistance of an AI coding tool.
//
// The Schedule tab: the task list with its columns, nested as the "Group by"
// says, beside the Gantt bars on the time axis; the links between the tasks;
// and the A3 Gantt chart of the whole programme as a PDF.

import { currencyCode, shownCurrency, amountText, shown } from '../../finance/money.js';
import { jpegPagesPdf, savePdf, svgToJpeg } from '../../finance/pdf.js';
import type { JpegImage } from '../../finance/pdf.js';
import type { Links, Review, ReviewTask } from '../../programme/types.js';
import { el } from '../dom.js';
import type { Child } from '../dom.js';
import { ganttPages } from '../gantt-print.js';
import { amount, dmy, PHASE, short, text } from './format.js';
import { bounds, byStart, codeGroupName, codeGroups, ganttRows, groupMode, packageTitle, phasesOf, phaseTitle, rootCode, scheduleTree, taskCode, taskTitle, titleIn, wbsUpTo } from './group.js';
import { stateClass } from './state.js';
import type { View } from './state.js';
import { axis, gridLines, timeHeader } from './timeline.js';
import type { Axis } from './timeline.js';

/** The grouping of the schedule list in use. */
export const modeOf = ( view: View, m: Review ) => groupMode( m, view.project.grouping, view.prefs().groupBy ?? 'programme' );

/** The name of the root row: the work schedule of the IFC. */
const scheduleName = ( view: View ): string => view.programme.schedule ?? 'Construction programme';

const matches = ( view: View, haystack: string ): boolean => ! view.ui.search || haystack.includes( view.ui.search.toLowerCase() );

/** A row shows: no "linked only", or it is linked to the selection. */
export const visible = ( view: View, key: string, links: Links | null ): boolean => ! view.ui.linkedOnly || ! links || key === view.ui.selected || links.keys.has( key ) || links.logic.has( key );

/** The task matches the search. */
export const taskMatches = ( view: View, t: ReviewTask ): boolean => matches( view, text( t.id, t.name, t.wbs, t.trade, t.workPackage ) );

interface ColumnValues {
	wbs?: string;
	start?: string;
	finish: string;
	duration?: number | null;
	float?: number | null;
	done?: number;
	critical?: boolean;
	milestone?: boolean;
}

/** The columns of a row: the WBS code (before the name), then start, end, duration, float, progress. */
function columns( view: View, { wbs = '', start, finish, duration = view.workingDays( start, finish ), float = null, done = 0, critical = false, milestone = false }: ColumnValues ): HTMLElement[] {

	// A milestone is a date, not a task with a duration: one date, no duration, reached or to come.
	if ( milestone ) return [
		el( 'span', { className: 'cp-rv-col is-wbs', title: wbs }, wbs ? el( 'code', {}, wbs ) : '' ),
		el( 'span', { className: 'cp-rv-when is-start' }, '' ),
		el( 'span', { className: 'cp-rv-when is-end' }, dmy( finish ) ),
		el( 'span', { className: 'cp-rv-col is-duration is-mile', title: 'Milestone: a date, no duration' }, '◆' ),
		el( 'span', { className: 'cp-rv-col is-float' }, '' ),
		el( 'span', { className: `cp-rv-col is-progress is-text${ done >= 1 ? ' is-done' : '' }` }, done >= 1 ? 'Reached' : 'To come' ),
	];
	return [
		el( 'span', { className: 'cp-rv-col is-wbs', title: wbs }, wbs ? el( 'code', {}, wbs ) : '' ),
		el( 'span', { className: 'cp-rv-when is-start' }, dmy( start ) ),
		el( 'span', { className: 'cp-rv-when is-end' }, dmy( finish ) ),
		el( 'span', { className: 'cp-rv-col is-duration', title: duration == null ? '' : `${ duration } working days` }, duration == null ? '' : `${ duration }d` ),
		el( 'span', { className: `cp-rv-col is-float${ critical ? ' is-critical' : '' }`, title: critical ? 'Critical: no float' : '' }, float == null ? '' : `${ float }d` ),
		el( 'span', { className: `cp-rv-col is-progress${ done >= 1 ? ' is-done' : '' }` },
			el( 'i', {}, el( 'b', { style: { width: `${ Math.round( done * 100 ) }%` } } ) ), `${ Math.round( done * 100 ) }%` ),
	];

}

/** Code and name on the first line, the count or progress under it, indented with the parent. */
function nameCell( depth: number, { twist, code = null, title, meta = null }: { twist: Child, code?: string | null, title: string, meta?: string | null } ): HTMLElement {

	return el( 'span', { className: 'cp-rv-name', style: { paddingLeft: `${ depth * 14 }px` } },
		el( 'span', { className: 'cp-rv-line' },
			twist,
			code ? el( 'code', {}, code ) : null,
			el( 'span', { className: 'cp-rv-title' }, title ),
		),
		meta ? el( 'small', {}, meta ) : null,
	);

}

function taskRow( view: View, t: ReviewTask, a: Axis, links: Links | null, depth = 1, title: string | null = null ): HTMLElement {

	const state = stateClass( t.key, view.ui.selected, links );
	if ( t.milestone ) {

		// A milestone: a diamond on its date, with the date beside it. No bar, no duration.
		const reached = t.completion >= 1;
		const cols = columns( view, { wbs: t.id, finish: t.finish, done: t.completion, milestone: true } );
		const tip = `Milestone: ${ t.name }\n${ dmy( t.finish ) } · ${ reached ? 'reached' : 'to come' }`;
		return el( 'div', { className: `cp-rv-row cp-rv-task is-milestone${ state }`, dataset: { key: t.key }, onclick: () => view.select( t.key ) },
			el( 'div', { className: 'cp-rv-label', title: tip },
				cols[ 0 ],
				nameCell( depth, { twist: el( 'i', { className: 'cp-rv-twist cp-rv-mile' }, '◆' ), title: title ?? taskTitle( t ) } ),
				...cols.slice( 1 ),
			),
			el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } },
				el( 'i', { className: `cp-rv-diamond${ reached ? ' done' : '' }`, style: { left: `${ a.x( t.finish ) + a.pxDay / 2 }px` }, title: tip } ),
				el( 'span', { className: 'cp-rv-bar-label', style: { left: `${ a.x( t.finish ) + a.pxDay / 2 + 11 }px` } }, short( t.finish ) ),
			),
		);

	}

	const money = view.money();
	const w = ( from: string, to: string ): number => Math.max( 3, a.x( to ) - a.x( from ) + a.pxDay );
	const cls = [ 'live', t.critical ? 'critical' : '', t.slip > 0 ? 'late' : '', t.completion >= 1 ? 'done' : '' ].filter( Boolean ).join( ' ' );
	const cols = columns( view, { wbs: t.id, start: t.start, finish: t.finish, duration: t.duration ?? undefined, float: t.float, done: t.completion, critical: t.critical } );
	return el( 'div', { className: `cp-rv-row cp-rv-task${ state }`, dataset: { key: t.key }, onclick: () => view.select( t.key ) },
		el( 'div', { className: 'cp-rv-label', title: `${ t.name }${ t.wbs ? `\nCost WBS ${ t.wbs }` : '' }${ t.slip > 0 ? `\n${ t.slip } days late` : '' }` },
			cols[ 0 ],
			nameCell( depth, { twist: el( 'i', { className: 'cp-rv-twist' } ), code: taskCode( t ), title: title ?? taskTitle( t ) } ),
			...cols.slice( 1 ),
		),
		el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } },
			el( 'i', { className: 'cp-rv-base', style: { left: `${ a.x( t.baselineStart ) }px`, width: `${ w( t.baselineStart, t.baselineFinish ) }px` } } ),
			el( 'i', { className: `cp-rv-bar ${ cls }`, style: { left: `${ a.x( t.start ) }px`, width: `${ w( t.start, t.finish ) }px` }, title: `${ t.name }\nLive ${ dmy( t.start ) } – ${ dmy( t.finish ) } · baseline ${ dmy( t.baselineStart ) } – ${ dmy( t.baselineFinish ) }\n${ t.trade } · ${ t.equipment.join( ', ' ) || 'no lifting' }\n${ t.wbs } · budget ${ amount( money, t.cost?.budget ) }` },
				el( 'b', { style: { width: `${ t.completion * 100 }%` } } ),
			),
			t.cost ? el( 'span', { className: 'cp-rv-bar-label', style: { left: `${ a.x( t.finish ) + a.pxDay + 4 }px` } }, amount( money, t.cost.budget ) ) : null,
		),
	);

}

/**
 * After the sheet is on the page: put the grid (month lines, status line) on
 * the real left edge of the timeline, and when "Show links" is on, draw the
 * links between the task rows that show.
 */
function linkLayer( view: View, wrap: HTMLElement, m: Review, a: Axis ): void {

	if ( ! wrap.isConnected ) return;
	const head = wrap.querySelector<HTMLElement>( '.cp-rv-axis .cp-rv-track' );
	const left = head ? head.offsetLeft : a.label;
	const grid = wrap.querySelector<HTMLElement>( ':scope > .cp-rv-grid' );
	if ( grid ) grid.style.left = `${ left }px`;
	wrap.querySelector( ':scope > svg.cp-rv-links' )?.remove();
	if ( ! view.ui.ganttLinks ) return;
	const byId = new Map( m.tasks.map( ( t ) => [ t.id, t ] ) );
	const rowY = new Map<string, number>();
	for ( const row of wrap.querySelectorAll<HTMLElement>( ':scope > .cp-rv-task[data-key]' ) ) rowY.set( row.dataset.key ?? '', row.offsetTop + row.offsetHeight / 2 );
	const svg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
	svg.setAttribute( 'class', 'cp-rv-links' );
	Object.assign( svg.style, { left: `${ left }px`, width: `${ a.span }px`, height: `${ wrap.scrollHeight }px` } );
	const paths: string[] = [];
	for ( const l of view.programme.links ) {

		const type = String( l.type ?? 'FINISH_START' );
		if ( ! [ 'FINISH_START', 'START_START' ].includes( type ) ) continue;
		const p = byId.get( l.from );
		const s = byId.get( l.to );
		if ( ! p || ! s || ! p.start || ! s.start ) continue;
		const yp = rowY.get( p.key );
		const ys = rowY.get( s.key );
		if ( yp == null || ys == null ) continue;
		const xp = type === 'FINISH_START' ? a.x( p.finish ) + a.pxDay : a.x( p.start );
		const xs = a.x( s.start ) + ( s.milestone ? a.pxDay / 2 : Math.min( 6, a.pxDay ) );
		const xv = Math.max( xp + 4, xs );
		const down = ys > yp;
		const ye = ys + ( down ? - 7 : 7 );
		paths.push( `<path d="M${ xp.toFixed( 1 ) } ${ yp.toFixed( 1 ) } H${ xv.toFixed( 1 ) } V${ ye.toFixed( 1 ) }"/>`,
			`<path class="tip" d="M${ ( xv - 3 ).toFixed( 1 ) } ${ ( ye - ( down ? 4 : - 4 ) ).toFixed( 1 ) } L${ ( xv + 3 ).toFixed( 1 ) } ${ ( ye - ( down ? 4 : - 4 ) ).toFixed( 1 ) } L${ xv.toFixed( 1 ) } ${ ye.toFixed( 1 ) } Z"/>` );

	}

	svg.innerHTML = paths.join( '' );
	wrap.append( svg );

}

export function renderSchedule( view: View, m: Review, links: Links | null ): HTMLElement {

	const { ui } = view;
	const a = axis( view, m );
	const wrap = el( 'div', { className: 'cp-rv-sheet is-dated', style: { width: `${ a.label + a.span + a.tail }px` } } );
	wrap.append( timeHeader( view, m, a, { dated: true } ), gridLines( m, a ) );
	const tasks = m.tasks.filter( ( t ) => ( ! ui.block || t.block === ui.block ) && taskMatches( view, t ) && visible( view, t.key, links ) );
	const summary = ( start: string, finish: string, done: number ): HTMLElement => el( 'i', {
		className: 'cp-rv-summary',
		style: { left: `${ a.x( start ) }px`, width: `${ Math.max( 3, a.x( finish ) - a.x( start ) + a.pxDay ) }px` },
	}, el( 'b', { style: { width: `${ done * 100 }%` } } ) );
	// every level one step in: the root row (the work schedule) is depth 0
	const row = ( t: ReviewTask, depth = 1, title: string | null = null ): HTMLElement => taskRow( view, t, a, links, depth + 1, title );
	const branch = ( key: string, level: number, code: string | null, title: string | null, list: ReviewTask[], costKey: string | null, shownCode: string | null = null ): boolean => {

		const depth = level + 1;
		const open = ! ui.collapsedGroups.has( key ) || Boolean( ui.search );
		const { start, finish, done } = bounds( list );
		const cols = columns( view, { wbs: shownCode ?? ( /^[\w-]+(\.[\w-]+)+$/.test( code ?? '' ) ? code ?? '' : '' ), start, finish, done } );
		wrap.append( el( 'div', { className: `cp-rv-row cp-rv-group${ costKey ? stateClass( `cost:${ costKey }`, ui.selected, links ) : '' }` },
			el( 'div', {
				className: 'cp-rv-label', onclick: () => {

					if ( ui.collapsedGroups.has( key ) ) ui.collapsedGroups.delete( key );
					else ui.collapsedGroups.add( key );
					view.renderMain( view.review() );

				},
			},
			cols[ 0 ],
			nameCell( depth, {
				twist: el( 'i', { className: 'cp-rv-twist' }, open ? '▾' : '▸' ),
				title: `${ title && title !== 'null' ? title : 'Other work' } (${ list.length })`,
			} ),
			...cols.slice( 1 ),
			),
			el( 'div', { className: 'cp-rv-track', style: { width: `${ a.span }px` } }, summary( start, finish, done ) ),
		) );
		return open;

	};

	const done = (): HTMLElement => {

		requestAnimationFrame( () => linkLayer( view, wrap, m, a ) );
		return wrap;

	};

	// Root row: the work schedule of the IFC (its root task), with the sum of all the tasks.
	const root = rootCode( m );
	if ( tasks.length && ! branch( 'root', - 1, root, scheduleName( view ), tasks, null, root ) ) return done();

	// Grouped by a part of the task code (floor, type of work) or by work package: one level of groups,
	// then the phases inside a group that has more than one, then the tasks by date.
	const mode = modeOf( view, m );
	if ( mode.id !== 'programme' && mode.id !== 'ifc' ) {

		for ( const g of codeGroups( tasks, mode ) ) {

			const name = codeGroupName( g, mode );
			const key = `g:${ mode.id }:${ g.id }`;
			// One task only: the task itself, no group line above it.
			if ( g.tasks.length === 1 ) {

				wrap.append( row( g.tasks[ 0 ] as ReviewTask, 0 ) );
				continue;

			}

			if ( ! branch( key, 0, g.code, name, g.tasks, null, g.code ) ) continue;
			const phases = phasesOf( g.tasks );
			for ( const [ phase, list ] of phases ) {

				if ( phases.size > 1 && ! branch( `${ key }|${ phase }`, 1, '', phaseTitle( phase ), list, null ) ) continue;
				for ( const t of [ ...list ].sort( byStart ) ) wrap.append( row( t, phases.size > 1 ? 2 : 1, titleIn( t, name ) ) );

			}

		}

	} else for ( const block of scheduleTree( tasks ).values() ) {

		if ( ! branch( `b:${ block.id }`, 0, block.id, block.name, block.tasks, wbsUpTo( block.tasks[ 0 ], block.id ) ) ) continue;
		for ( const phase of block.phases.values() ) {

			const phaseName = ( phase.id != null ? PHASE[ phase.id ] : null ) ?? phase.id ?? 'Other work';
			// a block of milestones has one phase with the name of the block: no phase row
			const own = phase.id === block.name;
			if ( ! own && ! branch( `p:${ block.id }|${ phase.id }`, 1, phase.id, phaseName, phase.tasks, wbsUpTo( phase.tasks[ 0 ], phase.id ) ) ) continue;
			const d = own ? 1 : 2;
			// The work schedule of the IFC: the tasks are the children of the phase (no work level).
			if ( mode.id === 'ifc' || own ) {

				for ( const t of phase.tasks ) wrap.append( row( t, d ) );
				continue;

			}

			for ( const pkg of phase.packages.values() ) {

				// tasks with no work package: no "Other work" row, the tasks go under the phase
				const name = packageTitle( pkg.tasks );
				if ( ! name || name === 'null' ) {

					for ( const t of pkg.tasks ) wrap.append( row( t, d ) );
					continue;

				}

				if ( ! branch( `k:${ block.id }|${ phase.id }|${ pkg.id }`, d, String( pkg.id ), name, pkg.tasks, wbsUpTo( pkg.tasks[ 0 ], pkg.id ) ) ) continue;
				for ( const t of pkg.tasks ) wrap.append( row( t, d + 1 ) );

			}

		}

	}

	if ( ! tasks.length ) wrap.append( el( 'p', { className: 'cp-muted cp-rv-empty' }, 'No task matches.' ) );
	return done();

}

/** The pages of the A3 Gantt chart of the whole programme (SVG strings). */
function ganttSvgPages( view: View ): string[] {

	const m = view.review();
	if ( ! m?.tasks.length ) return [];
	const { programme, project } = view;
	const money = view.money();
	const statusDate = programme.statusDate;
	const handover = m.tasks.filter( ( t ) => t.milestone && /handover/i.test( t.name ) ).map( ( t ) => t.finish ).sort().pop();
	const cur = shownCurrency( money );
	const mode = modeOf( view, m );
	return ganttPages( m.tasks, {
		rows: ganttRows( m, mode, scheduleName( view ) ),
		groupedBy: mode.label,
		links: programme.links,
		showLinks: view.ui.ganttLinks,
		statusDate,
		workingDays: view.workingDays,
		money: ( v ) => amountText( money, shown( money, v ), { unit: 'k' } ),
		phaseOrder: project.gantt?.phases ?? null,
		title: `${ ( project.name || 'Project' ).toUpperCase() } · CONSTRUCTION PROGRAMME (GANTT CHART)`,
		subtitle: [ statusDate && `status date ${ short( statusDate ) } ${ statusDate.slice( 0, 4 ) }`, handover && `handover ${ short( handover ) } ${ handover.slice( 0, 4 ) }`, project.gantt?.calendar ?? 'Dur. = working days of the site calendar' ].filter( Boolean ).join( ' · ' ),
		note: `Budget = cost plan amount of the task, ${ cur.code }${ cur.converted ? ` at 1 ${ currencyCode( money ) } = ${ cur.rate } ${ cur.code }` : '' }. Made ${ new Date().toISOString().slice( 0, 10 ) } in the project review.`,
	} );

}

/** Makes the A3 Gantt chart of the programme and saves it as a PDF. */
export async function saveGantt( view: View, save: HTMLButtonElement, status: HTMLElement ): Promise<void> {

	save.disabled = true;
	status.textContent = 'Making the PDF…';
	try {

		const pages = ganttSvgPages( view );
		if ( ! pages.length ) throw new Error( 'no task with dates' );
		const images: JpegImage[] = [];
		for ( const [ i, svg ] of pages.entries() ) {

			status.textContent = `Making the PDF… page ${ i + 1 } of ${ pages.length }`;
			images.push( await svgToJpeg( svg, 3 ) );

		}

		const title = `${ view.project.name || 'Project' } - Construction Schedule (Gantt)`;
		const name = await savePdf( jpegPagesPdf( images, { title } ), `${ title }${ view.ui.ganttLinks ? ' with links' : '' }.pdf` );
		status.textContent = name ? `Saved: ${ name }` : 'Not saved';

	} catch ( error ) {

		console.error( error );
		status.textContent = `The PDF failed: ${ ( error as Error ).message }`;

	} finally {

		save.disabled = false;

	}

}
