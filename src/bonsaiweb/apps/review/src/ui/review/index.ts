// This file was generated with the assistance of an AI coding tool.
//
// The project review: the programme, the cost plan, the resources and the
// orders of an IFC model in one page, linked. Pick a task, a WBS line, a
// crew, a crane, a material or an order: everything linked to it lights up
// in every view, the rest dims, and the details panel lists the links as
// buttons that jump to the other views. The schedule and the resource loads
// share one time axis.
//
//   const review = mountReview( { context, programme, review: () => …, project, rates, extraTabs, progress } );
//   review.open( 'task:A.F.S' )   open on an item (any review key), or open() on the start tab
//   review.showTab( 'cost' )
//
// The window follows the data of the review in the context (the prefs, the
// currency, the progress entered): a change there, an undo or a redo draws
// it again. Escape clears the selection; Backspace goes back to the item
// before.

import { subscribe } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import { cashFlow, inCurrency } from '../../finance/cash-flow.js';
import type { CashFlowData } from '../../finance/cash-flow.js';
import { shownCurrency } from '../../finance/money.js';
import { editReview, reviewData } from '../../plugin.js';
import type { ProgressControl } from '../../progress.js';
import type { ReviewProject } from '../../project.js';
import type { Programme, Review, ReviewTask } from '../../programme/types.js';
import { append, el } from '../dom.js';
import type { ExtraTab } from '../tabs.js';
import { renderCashFlow } from './cash-flow.js';
import { renderCost } from './cost.js';
import { COLUMNS, DAY, idOf, kindOf, parse, TAB_OF, text, titleOf } from './format.js';
import { groupKeys } from './group.js';
import { renderHead } from './head.js';
import { renderInspector } from './inspector.js';
import { renderOrders } from './orders.js';
import { renderResources } from './resources.js';
import { modeOf, renderSchedule } from './schedule.js';
import { fxOf, moneyNow, prefsOf, setPrefs, themeOf, viewState } from './state.js';
import type { View } from './state.js';
import { axis } from './timeline.js';

export interface ReviewOptions {
	context: Context;
	/** the programme of the IFC model: calendar, schedule, links, status date, currency */
	programme: Programme;
	/** the review of the day, with the progress entered; null when there is none */
	review: () => Review | null;
	/** the project: the title, the grouping, the Gantt phases, the name for the PDFs, the cash flow milestones */
	project: ReviewProject;
	/** the exchange rates the currency field starts from: units of each currency for one unit of the model's currency */
	rates?: Record<string, number>;
	/** the tabs of the page (the business tabs) */
	extraTabs?: ExtraTab[];
	/** the progress the user enters, and its save to the IFC file */
	progress?: ProgressControl | null;
	/** opens another IFC file: a button in the header when given */
	openFile?: ( () => void ) | null;
}

/** The review window on the page. */
export interface ReviewWindow {
	/** the root element (in the body of the page) */
	root: HTMLElement;
	/** shows the review, on an item (a review key) when given */
	open: ( key?: string | null ) => void;
	/** opens a tab by its id: schedule, cost, cashflow, resources, orders, or one of the extra tabs */
	showTab: ( id: string ) => void;
}

export function mountReview( { context, programme, review, project, rates = {}, extraTabs = [], progress = null, openFile = null }: ReviewOptions ): ReviewWindow {

	const ui = viewState( extraTabs );
	const title = titleOf( project.title );

	// --- Frame -------------------------------------------------------------------------

	const root = el( 'section', { className: 'cp-review', hidden: true, 'aria-label': title } );
	const head = el( 'header', { className: 'cp-review-head' } );
	const main = el( 'div', { className: 'cp-review-main', tabindex: '0' } );
	const inspector = el( 'aside', { className: 'cp-review-inspector' } );
	const split = el( 'div', { className: 'cp-review-split', title: 'Drag to resize the details. Double-click: default width.', role: 'separator', 'aria-orientation': 'vertical' } );
	// The main sections, in a bar at the left (open: icon and name; closed: icon only).
	const nav = el( 'nav', { className: 'cp-review-nav', hidden: true, 'aria-label': 'Main sections' } );
	root.append( el( 'div', { className: 'cp-review-shell' }, nav,
		el( 'div', { className: 'cp-review-pane' }, head, el( 'div', { className: 'cp-review-body' }, main, split, inspector ) ) ) );

	// Working days from the start to the end, the two days included (the calendar of the model).
	const spans = new Map<string, number>();
	const workingDays = ( start: string | null | undefined, finish: string | null | undefined ): number | null => {

		if ( ! start || ! finish ) return null;
		const key = `${ start }|${ finish }`;
		const known = spans.get( key );
		if ( known !== undefined ) return known;
		let n = 0;
		for ( let ms = parse( start ), end = parse( finish ); ms <= end; ms += DAY ) if ( programme.calendar.isWorkday( new Date( ms ).toISOString().slice( 0, 10 ) ) ) n ++;
		spans.set( key, n );
		return n;

	};

	// The cash flow, made again for another review or another currency.
	let cashCache: { m: Review, key: string, data: CashFlowData | null } | null = null;
	const cash = ( m: Review ): CashFlowData | null => {

		const c = shownCurrency( view.money() );
		const key = `${ c.code }|${ c.symbol }|${ c.rate }`;
		if ( cashCache?.m !== m || cashCache.key !== key ) {

			const milestones = project.cashflow?.milestones ? new RegExp( project.cashflow.milestones ) : null;
			const data = cashFlow( m, { calendar: programme.calendar, milestones, skip: project.cashflow?.skip ?? [] } );
			cashCache = { m, key, data: inCurrency( data, { symbol: c.symbol, code: c.code, rate: c.rate } ) };

		}

		return cashCache.data;

	};

	const view: View = {
		context, programme, project, extraTabs, progress, openFile, review, ui, root, nav, head, main, inspector, title,
		prefs: () => prefsOf( context ),
		setPrefs: ( change ) => setPrefs( context, change ),
		fx: () => fxOf( context, rates ),
		setFx: ( fx ) => editReview( context, { fx } ),
		money: () => moneyNow( context, programme, rates ),
		select, back, render, renderMain,
		tabContext: () => ( {
			rerender: render,
			showTab,
			calendar: programme.calendar,
			theme: root.classList.contains( 'is-day' ) ? 'day' : 'night',
			money: view.money(),
		} ),
		workingDays,
		cash,
	};

	const applyLook = (): void => {

		const prefs = view.prefs();
		const theme = themeOf( prefs );
		root.classList.toggle( 'is-day', theme === 'day' );
		document.documentElement.dataset.cpTheme = theme;
		root.classList.toggle( 'is-side-hidden', Boolean( prefs.sideHidden ) );
		root.classList.toggle( 'is-nav-closed', Boolean( prefs.navClosed ) );
		root.style.setProperty( '--rv-side', `${ prefs.side ?? 280 }px` );
		for ( const c of COLUMNS ) root.classList.toggle( `no-col-${ c.id }`, ( prefs.hiddenCols ?? [] ).includes( c.id ) );

	};

	applyLook();
	root.classList.add( 'is-page' );
	split.addEventListener( 'dblclick', () => view.setPrefs( { side: undefined } ) );
	split.addEventListener( 'pointerdown', ( event ) => {

		event.preventDefault();
		split.setPointerCapture( event.pointerId );
		const body = ( split.parentElement as HTMLElement ).getBoundingClientRect();
		let side: number | null = null;
		const move = ( e: PointerEvent ): void => {

			side = Math.round( Math.max( 200, Math.min( body.width * 0.6, body.right - e.clientX ) ) );
			root.style.setProperty( '--rv-side', `${ side }px` );

		};

		const up = (): void => {

			split.removeEventListener( 'pointermove', move );
			split.removeEventListener( 'pointerup', up );
			if ( side != null ) view.setPrefs( { side } );

		};

		split.addEventListener( 'pointermove', move );
		split.addEventListener( 'pointerup', up );

	} );
	document.body.append( root );

	// --- Selection ---------------------------------------------------------------------

	function select( key: string | null, { jump = false, record = true } = {} ): void {

		if ( record && ui.selected && ui.selected !== key ) ui.history.push( ui.selected );
		if ( ui.history.length > 30 ) ui.history.shift();
		ui.selected = key;
		const m = review();
		if ( key && m ) {

			const links = m.links( key );
			// A jump from another view starts the WBS afresh on the new item's path.
			if ( jump && TAB_OF[ kindOf( key ) ] !== ui.tab ) ui.expanded.clear();
			// Open the WBS down to the linked lines: all the way for a few, to the packages for many.
			const leaves = links.cost.filter( ( c ) => m.cost?.row( c )?.leaf );
			const deep = leaves.length <= 24;
			for ( const code of links.costPath ) {

				const row = m.cost?.row( code );
				if ( row && ! row.leaf && ( deep || code.split( '.' ).length <= 4 ) ) ui.expanded.add( code );

			}

			if ( kindOf( key ) === 'cost' ) ui.expanded.add( idOf( key ) );
			// Open the programme down to a task the way the cost tree opens its WBS path.
			if ( kindOf( key ) === 'task' ) {

				const task = m.item( key ) as ReviewTask | null;
				if ( task ) {

					for ( const g of groupKeys( task, modeOf( view, m ) ) ) ui.collapsedGroups.delete( g );
					// A jump never lands on a row that a filter hides.
					if ( jump && ui.block && task.block !== ui.block ) ui.block = '';
					if ( jump && ui.search && ! text( task.id, task.name, task.wbs, task.trade, task.workPackage ).includes( ui.search.toLowerCase() ) ) ui.search = '';

				}

			}

			if ( jump ) ui.tab = TAB_OF[ kindOf( key ) ] ?? ui.tab;
			ui.pendingScroll = key;

		}

		// A click on a line always shows its details: the panel opens if it was hidden (that draws again).
		if ( key && view.prefs().sideHidden ) view.setPrefs( { sideHidden: false } );
		else render();

	}

	function back(): void {

		const key = ui.history.pop();
		if ( key ) select( key, { jump: true, record: false } );

	}

	// --- Render --------------------------------------------------------------------------

	function renderMain( m: Review | null ): void {

		if ( ! m ) return;
		const prefs = view.prefs();
		if ( ui.tab !== 'schedule' ) ui.scheduleKey = null;
		root.classList.toggle( 'is-schedule', ui.tab === 'schedule' );
		// The task columns: the width set by hand, else the columns in view and room for the name.
		const viewW = main.clientWidth || 1000;
		const shownCols = COLUMNS.filter( ( c ) => ! ( prefs.hiddenCols ?? [] ).includes( c.id ) ).reduce( ( sum, c ) => sum + c.width + 8, 0 );
		const autoLabel = Math.round( Math.min( Math.max( 380, viewW - 160 ), 12 + Math.max( 200, Math.min( 260, viewW * 0.2 ) ) + shownCols ) );
		if ( ui.tab === 'schedule' ) root.style.setProperty( '--rv-label', `${ prefs.label ?? autoLabel }px` );
		else root.style.removeProperty( '--rv-label' );
		const links = ui.selected ? m.links( ui.selected ) : null;
		const keep = { top: main.scrollTop, left: main.scrollLeft };
		main.replaceChildren();
		main.classList.toggle( 'has-selection', Boolean( links ) );
		const extra = extraTabs.find( ( x ) => x.id === ui.tab );
		const tab = ui.tab === 'schedule' ? renderSchedule( view, m, links )
			: ui.tab === 'cost' ? renderCost( view, m, links )
				: ui.tab === 'resources' ? renderResources( view, m, links )
					: ui.tab === 'orders' ? renderOrders( view, m, links )
						: ui.tab === 'cashflow' ? renderCashFlow( view, m )
							: extra ? extra.render( m, view.tabContext() )
								: renderSchedule( view, m, links );
		append( main, [ tab ] );
		// The colours of the schedule, in a line fixed at the foot of the list.
		if ( ui.scheduleKey && ui.tab === 'schedule' ) main.append( el( 'div', { className: 'cp-rv-keybar' }, ui.scheduleKey ) );
		main.scrollTop = keep.top;
		main.scrollLeft = keep.left;

		// Bring the item (or today) into view after a jump, a zoom or the first open.
		const target = ui.pendingScroll ?? ( ui.tab === 'schedule' && ui.firstSchedule ? 'today' : null );
		ui.pendingScroll = null;
		if ( ui.tab === 'schedule' ) ui.firstSchedule = false;
		if ( ! target ) return;
		requestAnimationFrame( () => {

			const node = target === 'today' ? null : main.querySelector( `[data-key="${ CSS.escape( target ) }"]` )
				?? ( links ? [ ...main.querySelectorAll<HTMLElement>( '[data-key]' ) ].find( ( n ) => links.keys.has( n.dataset.key ?? '' ) ) ?? null : null );
			if ( node ) {

				const box = node.getBoundingClientRect();
				const viewBox = main.getBoundingClientRect();
				if ( box.top < viewBox.top + 40 || box.bottom > viewBox.bottom ) main.scrollTop += box.top - viewBox.top - viewBox.height / 3;

			}

			if ( ui.tab === 'schedule' || ui.tab === 'resources' ) {

				const a = axis( view, m );
				const t = target.startsWith( 'task:' ) ? m.item( target ) as ReviewTask | null : null;
				const day = t?.start ?? m.today;
				if ( day ) main.scrollLeft = Math.max( 0, a.x( day ) - ( main.clientWidth - a.label ) / 3 );

			}

		} );

	}

	function render(): void {

		if ( ! ui.open ) return;
		applyLook();
		const m = review();
		if ( ! m ) {

			head.replaceChildren( el( 'b', { className: 'cp-review-title' }, title ), el( 'span', { className: 'cp-review-spacer' } ) );
			main.replaceChildren( el( 'p', { className: 'cp-muted cp-rv-empty' }, 'No construction programme loaded.' ) );
			inspector.replaceChildren();
			return;

		}

		if ( ui.selected && ! m.item( ui.selected ) ) ui.selected = null;
		renderHead( view, m );
		renderMain( m );
		renderInspector( view, m );

	}

	// --- Open, keys, live updates --------------------------------------------------------

	function open( key: string | null = null ): void {

		ui.open = true;
		root.hidden = false;
		if ( key ) select( key, { jump: true } );
		else render();

	}

	function showTab( id: string ): void {

		ui.tab = id;
		render();

	}

	// A click outside the columns menu closes it.
	document.addEventListener( 'pointerdown', ( event ) => {

		const menu = head.querySelector( '.cp-rv-cols' );
		if ( ! ui.colsOpen || ! menu || menu.contains( event.target as Node ) ) return;
		ui.colsOpen = false;
		const panel = menu.querySelector<HTMLElement>( '.cp-rv-cols-panel' );
		const button = menu.querySelector( '.cp-rv-cols-btn' );
		if ( panel ) panel.hidden = true;
		button?.setAttribute( 'aria-expanded', 'false' );
		button?.classList.remove( 'is-on' );

	} );

	document.addEventListener( 'keydown', ( event ) => {

		if ( event.repeat || event.metaKey || event.ctrlKey || event.altKey ) return;
		const target = event.target as HTMLElement | null;
		if ( target?.closest?.( 'input, textarea, select' ) || target?.isContentEditable ) return;
		if ( ui.open && event.key === 'Escape' ) {

			event.preventDefault();
			if ( ui.selected ) select( null );

		} else if ( ui.open && event.key === 'Backspace' && ui.history.length ) {

			event.preventDefault();
			back();

		}

	}, true );

	// The data of the review in the context: the prefs, the currency, the progress entered (and their undo).
	subscribe( context, ( c ) => reviewData( c ), () => render() );
	window.addEventListener( 'resize', () => {

		if ( ui.open && ui.zoom === 'fit' ) renderMain( review() );

	} );

	return { root, open, showTab };

}
