// This file was generated with the assistance of an AI coding tool.
//
// The head of the review window: the section bar at the left (when the
// extra tabs name main sections), the tabs, the tools of the open tab, the
// currency and the unit of the amounts, day or night, and the line that
// says the progress entered is not saved yet.

import { knownCodes, shownSymbol, shownUnit } from '../../finance/money.js';
import type { Review } from '../../programme/types.js';
import { append, el } from '../dom.js';
import { COLUMNS, ICONS, kindOf, SECTION_INFO, shortTitle, WORKS_SECTION } from './format.js';
import { groupModes } from './group.js';
import { saveCash } from './cash-flow.js';
import { modeOf, saveGantt } from './schedule.js';
import { themeOf } from './state.js';
import type { View } from './state.js';

interface TabItem {
	id: string;
	label: string;
	count: number | null;
	section: string;
}

interface NavOptions {
	home: string | null;
	controls: HTMLElement[];
	day: boolean;
}

/** A button of the section bar: an icon and a name. */
function navItem( iconName: string, label: string, props: Record<string, unknown> ): HTMLElement {

	const icon = el( 'span', { className: 'cp-nav-icon', 'aria-hidden': 'true' } );
	icon.innerHTML = ICONS[ iconName ] ?? ICONS.dot ?? '';
	return el( 'button', { type: 'button', ...props }, icon, el( 'span', { className: 'cp-nav-text' }, label ) );

}

// The section bar: the name of the review, one button for each main section, and the button that
// opens or closes the bar. Closed, it shows the icons only (their names in the tooltips).
function renderNav( view: View, sections: string[], section: string | null, tabList: TabItem[], { home, controls, day }: NavOptions ): void {

	const { ui, nav } = view;
	nav.hidden = false;
	const prefs = view.prefs();
	const closed = Boolean( prefs.navClosed );
	const switchItem = ( label: string, iconName: string, onclick: () => void, { on = false, title = '', cls = '' } = {} ): HTMLElement => navItem( iconName, label, {
		className: `cp-nav-item${ cls ? ` ${ cls }` : '' }${ on ? ' is-on' : '' }`, title: closed ? title || label : title, 'aria-pressed': cls ? String( on ) : null, onclick,
	} );

	nav.replaceChildren(
		el( 'button', { type: 'button', className: `cp-nav-brand${ home && ui.tab === home ? ' is-on' : '' }`, title: 'Dashboard', 'aria-current': home && ui.tab === home ? 'page' : null, onclick: () => {

			if ( ! home || ui.tab === home ) return;
			ui.tab = home;
			view.render();

		} },
		el( 'b', { className: 'cp-nav-short', 'aria-hidden': 'true' }, shortTitle( view.title ) ),
		el( 'b', { className: 'cp-nav-text' }, view.title ) ),
		...sections.map( ( name ) => {

			const on = name === section;
			return navItem( SECTION_INFO[ name ]?.icon ?? 'dot', name, {
				className: `cp-nav-item${ on ? ' is-on' : '' }`, title: closed ? name : '', 'aria-current': on ? 'page' : null, onclick: () => {

					if ( on ) return;
					ui.tab = ui.lastTab[ name ] ?? tabList.find( ( x ) => x.section === name && x.id !== home )?.id ?? ui.tab;
					if ( ui.selected ) ui.pendingScroll = ui.selected;
					view.render();

				},
			} );

		} ),
		el( 'span', { className: 'cp-review-spacer' } ),
		...( controls.length ? [ el( 'div', { className: 'cp-nav-foot cp-nav-text' }, ...controls ) ] : [] ),
		switchItem( day ? 'Night mode' : 'Day mode', day ? 'moon' : 'sun', () => view.setPrefs( { theme: day ? 'night' : 'day' } ), { title: day ? 'Change to night mode' : 'Change to day mode' } ),
		switchItem( 'Details panel', 'panel', () => view.setPrefs( { sideHidden: ! prefs.sideHidden } ), { on: ! prefs.sideHidden, cls: 'is-switch', title: 'Show or hide the details panel at the right' } ),
		navItem( closed ? 'open' : 'close', 'Collapse', { className: 'cp-nav-item cp-nav-toggle', title: closed ? 'Expand the side bar' : 'Collapse the side bar', 'aria-expanded': String( ! closed ), onclick: () => view.setPrefs( { navClosed: ! prefs.navClosed } ) } ),
	);

}

/** Columns of the schedule list: one button, and one big switch for each column. */
function columnsMenu( view: View ): { wrap: HTMLElement, focus: HTMLElement | null } {

	const { ui } = view;
	const hidden = new Set( view.prefs().hiddenCols ?? [] );
	const panel = el( 'div', { className: 'cp-rv-cols-panel', hidden: true, role: 'group', 'aria-label': 'Columns to show' },
		el( 'b', { className: 'cp-rv-cols-head' }, 'Which columns do you want to see?' ) );
	const button = el( 'button', { type: 'button', className: 'cp-review-icon cp-rv-cols-btn', 'aria-expanded': 'false', title: 'Show or hide the columns of the list' },
		el( 'span', { 'aria-hidden': 'true' }, '▦ ' ), 'Columns' );
	const setOpen = ( open: boolean ): void => {

		ui.colsOpen = open;
		panel.hidden = ! open;
		button.setAttribute( 'aria-expanded', String( open ) );
		button.classList.toggle( 'is-on', open );

	};

	button.onclick = () => setOpen( panel.hidden );
	// the menu stays open after a change: the head is drawn again with it open, and the switch keeps the focus
	const apply = ( focus: string ): void => {

		ui.colsFocus = focus;
		view.setPrefs( { hiddenCols: [ ...hidden ] } );

	};

	let focus: HTMLElement | null = null;
	for ( const c of COLUMNS ) {

		const on = ! hidden.has( c.id );
		const node = el( 'button', {
			type: 'button', className: 'cp-rv-cols-item', role: 'switch', 'aria-checked': String( on ), onclick: () => {

				if ( hidden.has( c.id ) ) hidden.delete( c.id );
				else hidden.add( c.id );
				apply( c.id );

			},
		},
		el( 'span', { className: 'cp-rv-cols-icon', 'aria-hidden': 'true' }, c.icon ),
		el( 'span', { className: 'cp-rv-cols-name' }, c.label ),
		el( 'span', { className: 'cp-rv-cols-word' }, on ? 'Shown' : 'Hidden' ),
		el( 'i', { className: 'cp-rv-cols-knob', 'aria-hidden': 'true' } ) );
		if ( ui.colsFocus === c.id ) focus = node;
		panel.append( node );

	}

	const all = el( 'button', {
		type: 'button', className: 'cp-rv-cols-all', disabled: hidden.size === 0, onclick: () => {

			hidden.clear();
			apply( 'all' );

		},
	}, 'Show all columns' );
	if ( ui.colsFocus === 'all' ) focus = hidden.size ? all : button;
	panel.append( all );
	button.classList.toggle( 'has-hidden', hidden.size > 0 );
	setOpen( ui.colsOpen );
	ui.colsFocus = null;
	const wrap = el( 'span', { className: 'cp-rv-cols' }, button, panel );
	wrap.addEventListener( 'keydown', ( event ) => {

		if ( event.key !== 'Escape' || panel.hidden ) return;
		event.preventDefault();
		event.stopPropagation();
		setOpen( false );
		button.focus();

	} );
	return { wrap, focus };

}

/** Writes the progress entered into the IFC file (the page does the save). */
async function saveProgress( view: View ): Promise<void> {

	if ( ! view.progress ) return;
	try {

		const done = await view.progress.save();
		const count = Number( done?.tasks );
		view.ui.note = done ? `Saved: ${ done.tasks } task${ count > 1 ? 's' : '' } written in ${ done.name }.` : null;

	} catch ( error ) {

		console.error( error );
		view.ui.note = `The file was not saved: ${ ( error as Error ).message }`;

	}

	view.render();

}

/** The currency of the amounts (a code of the model, a known code, or any code typed) and its rate. */
function currencyBox( view: View, base: string ): HTMLElement {

	const { ui } = view;
	const fx = view.fx();
	const rateText = ( r: number | undefined ): string => ( r != null && r > 0 ? String( Number( r.toPrecision( 6 ) ) ) : '' );
	const codeInput = el( 'input', { className: 'cp-fx-code', list: 'cp-fx-codes', value: fx.code ?? base, maxlength: '3', title: `Currency to show the amounts in (${ base } = the cost plan)`, 'aria-label': 'Currency' } );
	const rateInput = el( 'input', { className: 'cp-fx-rate', type: 'number', min: '0', step: 'any', value: fx.code ? rateText( fx.rates[ fx.code ] ) : 1, disabled: ! fx.code, title: `Units of the currency for 1 ${ base }`, 'aria-label': 'Exchange rate' } );
	const note = el( 'span', { className: 'cp-fx-note' } );
	const set = (): void => {

		const code = codeInput.value.trim().toUpperCase();
		if ( ! /^[A-Z]{3}$/.test( code ) ) {

			note.textContent = 'Type a 3-letter code';
			return;

		}

		const rate = Number( rateInput.value );
		const rates = { ...view.fx().rates };
		if ( code !== base && rate > 0 ) rates[ code ] = rate;
		if ( code !== base && ! ( ( rates[ code ] ?? 0 ) > 0 ) ) {

			// A new code with no rate yet: wait for its rate before the amounts change.
			rateInput.disabled = false;
			rateInput.value = '';
			note.textContent = `Type the rate: ${ code } for 1 ${ base }`;
			rateInput.focus();
			ui.pendingCode = code;
			return;

		}

		ui.pendingCode = null;
		view.setFx( { code: code === base ? null : code, rates } );

	};

	codeInput.addEventListener( 'change', () => {

		const code = codeInput.value.trim().toUpperCase();
		rateInput.value = code === base ? '1' : rateText( view.fx().rates[ code ] );
		set();

	} );
	rateInput.addEventListener( 'change', () => {

		if ( ui.pendingCode ) codeInput.value = ui.pendingCode;
		set();

	} );
	return el( 'span', { className: 'cp-fx', title: 'The currency of all the amounts in the review and in the PDF' },
		el( 'small', {}, 'Currency' ), codeInput,
		el( 'small', {}, `1 ${ base } =` ), rateInput, note,
		el( 'datalist', { id: 'cp-fx-codes' }, ...knownCodes().map( ( c ) => el( 'option', { value: c } ) ) ) );

}

export function renderHead( view: View, m: Review ): void {

	const { ui, head, extraTabs } = view;
	const prefs = view.prefs();
	const money = view.money();
	head.replaceChildren();
	const zoom = el( 'div', { className: 'cp-review-seg', title: 'Time scale' },
		...( [[ 'week', 'Weeks' ], [ 'month', 'Months' ], [ 'fit', 'Fit' ]] as const ).map( ( [ id, label ] ) => el( 'button', {
			type: 'button', className: ui.zoom === id ? 'is-on' : '', onclick: () => {

				ui.zoom = id;
				ui.pendingScroll = ui.selected ?? 'today';
				view.render();

			},
		}, label ) ),
	);

	const tab = ( id: string, label: string, count: number | null ): HTMLElement => el( 'button', {
		type: 'button', className: `cp-review-tab${ ui.tab === id ? ' is-on' : '' }`, onclick: () => {

			ui.tab = id;
			if ( ui.selected ) ui.pendingScroll = ui.selected;
			view.render();

		},
	}, label, count != null ? el( 'small', {}, String( count ) ) : null );

	const links = ui.selected ? m.links( ui.selected ) : null;
	const linkedCount = ( kinds: string[] ): number | null => ( links ? [ ...links.keys ].filter( ( k ) => kinds.includes( kindOf( k ) ) ).length : null );
	const search = el( 'input', { type: 'search', placeholder: 'Type to find a task, a code, a crew…', value: ui.search, className: 'cp-review-search' } );
	search.addEventListener( 'input', () => {

		ui.search = search.value;
		view.renderMain( view.review() );

	} );
	const blocks = [ ...new Set( m.tasks.map( ( t ) => t.block ) ) ];
	const blockSelect = el( 'select', { className: 'cp-review-select', title: 'Block' },
		el( 'option', { value: '' }, 'Whole project' ),
		...blocks.map( ( b ) => el( 'option', { value: b, selected: ui.block === b }, m.tasks.find( ( t ) => t.block === b )?.blockName ?? b ) ),
	);
	blockSelect.addEventListener( 'change', () => {

		ui.block = blockSelect.value;
		// Bring the block's work into view: what runs today, else its first task.
		const mine = m.tasks.filter( ( t ) => ! ui.block || t.block === ui.block );
		ui.pendingScroll = ui.selected ?? ( mine.find( ( t ) => t.running ) ?? mine[ 0 ] )?.key ?? null;
		view.render();

	} );

	const fxBox = currencyBox( view, money.code );
	const icon = ( label: string, title: string, onclick: () => void, on = false ): HTMLElement => el( 'button', { type: 'button', className: `cp-review-icon${ on ? ' is-on' : '' }`, title, onclick }, label );
	const day = themeOf( prefs ) === 'day';
	// The tabs. When the extra tabs name a main section (project development, sales), the bar has two
	// levels: the main sections, then the tabs of the open section. The tabs of the works make the last section.
	const sectioned = extraTabs.some( ( x ) => x.section );
	const works = [
		{ id: 'schedule', label: 'Schedule', count: linkedCount( [ 'task' ] ) ?? m.tasks.length },
		{ id: 'cost', label: 'Cost', count: linkedCount( [ 'cost' ] ) },
		{ id: 'orders', label: 'Work orders', count: linkedCount( [ 'order' ] ) ?? m.orders.length },
		{ id: 'resources', label: 'Resources', count: linkedCount( [ 'crew', 'equip', 'mat' ] ) ?? m.crews.length + m.equipment.length + m.materials.length },
	];
	const tabList: TabItem[] = [
		...extraTabs.map( ( x ) => ( { id: x.id, label: x.label, count: null, section: x.section ?? WORKS_SECTION } ) ),
		...( sectioned ? [] : [ { id: 'cashflow', label: 'Cash flow', count: null } ] ),
		...works,
		...( sectioned ? [ { id: 'cashflow', label: 'Works by month', count: null } ] : [] ),
	].map( ( x ) => ( { section: WORKS_SECTION, ...x } ) );
	// The home tab (the dashboard) is opened by the name at the top of the side bar, not by a section.
	const home = extraTabs.find( ( x ) => x.home )?.id ?? null;
	const sections = [ ...new Set( tabList.filter( ( x ) => x.id !== home ).map( ( x ) => x.section ) ) ];
	const section = tabList.find( ( x ) => x.id === ui.tab )?.section ?? WORKS_SECTION;
	if ( ui.tab !== home ) ui.lastTab[ section ] = ui.tab;
	// The unit of the amounts, in the currency of the top bar: whole, thousands or millions.
	const sym = shownSymbol( money ).trim();
	const unitBox = el( 'span', { className: 'cp-fx', title: 'Show the amounts whole, in thousands or in millions (all the tabs)' },
		el( 'small', {}, 'Amounts in' ),
		el( 'div', { className: 'cp-review-seg' }, ...[[ '1', sym ], [ 'k', `${ sym }k` ], [ 'M', `${ sym }M` ]].map( ( [ id, label ] ) => el( 'button', { type: 'button', className: shownUnit( money ) === id ? 'is-on' : '', onclick: () => view.setPrefs( { unit: id } ) }, label ) ) ) );
	const lookButtons = [
		icon( day ? '☾ Night' : '☀ Day', day ? 'Change to night mode' : 'Change to day mode', () => view.setPrefs( { theme: day ? 'night' : 'day' } ) ),
		icon( prefs.sideHidden ? 'Show details' : 'Hide details', 'Show or hide the details panel at the right', () => view.setPrefs( { sideHidden: ! prefs.sideHidden } ), ! prefs.sideHidden ),
	];
	// a phone has no room for the look: it keeps the tabs and the tools
	for ( const item of lookButtons ) item.classList.add( 'is-look' );
	// With the side bar, the currency, the unit and the look are at its foot: the header keeps the tabs and the tools.
	if ( sectioned ) renderNav( view, sections, ui.tab === home ? null : section, tabList, { home, controls: [ fxBox, unitBox ], day } );
	else view.nav.hidden = true;
	const global = el( 'div', { className: 'cp-review-row is-global' },
		sectioned
			? ui.tab === home
				? el( 'b', { className: 'cp-review-page-title' }, extraTabs.find( ( x ) => x.id === home )?.label ?? 'Dashboard' )
				: el( 'nav', { className: 'cp-review-tabs is-sub', 'aria-label': `Tabs of ${ section }` }, ...tabList.filter( ( x ) => x.section === section && x.id !== home ).map( ( x ) => tab( x.id, x.label, x.count ) ) )
			: [ el( 'b', { className: 'cp-review-title' }, view.title ), el( 'nav', { className: 'cp-review-tabs' }, ...tabList.map( ( x ) => tab( x.id, x.label, x.count ) ) ) ],
		el( 'span', { className: 'cp-review-spacer' } ),
		view.openFile ? icon( 'Open IFC…', 'Open an IFC file of this computer (you can also drop it on the page)', view.openFile ) : null,
		...( sectioned ? [] : [ fxBox, unitBox, ...lookButtons ] ),
	);

	// The tools of the open tab, from left to right: find, filter, view, action.
	const extra = extraTabs.find( ( x ) => x.id === ui.tab );
	const listTab = ui.tab !== 'cashflow' && ! extra;
	const tools = el( 'div', { className: 'cp-review-row is-tools' } );
	let focus: HTMLElement | null = null;
	if ( listTab ) tools.append( search, blockSelect );
	if ( ui.tab === 'schedule' ) {

		// Group by: the programme nesting, or a part of the task code (floor, type of work, work package).
		const modes = groupModes( m, view.project.grouping );
		const current = modeOf( view, m );
		const groupSelect = el( 'select', { className: 'cp-review-select', title: 'How the list of tasks is grouped', 'aria-label': 'Group the tasks by' },
			...modes.map( ( g ) => el( 'option', { value: g.id, selected: current.id === g.id }, g.label ) ) );
		groupSelect.addEventListener( 'change', () => {

			ui.collapsedGroups.clear();
			ui.pendingScroll = ui.selected ?? 'today';
			view.setPrefs( { groupBy: groupSelect.value } );

		} );
		if ( modes.length > 1 ) tools.append( el( 'small', { className: 'cp-review-lbl' }, 'Group by' ), groupSelect );

	}

	if ( listTab && ui.selected ) tools.append( el( 'label', { className: 'cp-review-check', title: 'Hide everything that is not linked to the line you selected' },
		el( 'input', {
			type: 'checkbox', checked: ui.linkedOnly, onchange: ( e: Event ) => {

				ui.linkedOnly = ( e.target as HTMLInputElement ).checked;
				view.render();

			},
		} ), ' Show only what is linked to my selection' ) );
	if ( ui.tab === 'schedule' || ui.tab === 'resources' ) tools.append( el( 'small', { className: 'cp-review-lbl' }, 'Scale' ), zoom );
	if ( ui.tab === 'schedule' ) {

		const menu = columnsMenu( view );
		focus = menu.focus;
		tools.append( menu.wrap );
		// The A3 Gantt chart (task table + timeline) of the whole programme, as a PDF.
		const status = el( 'span', { className: 'cp-cf-status' } );
		const save = el( 'button', { type: 'button', className: 'cp-review-icon is-primary', title: 'Make the A3 Gantt chart of the whole programme (task table and timeline) and save it as a PDF' }, 'Gantt PDF' );
		save.onclick = () => saveGantt( view, save, status );
		tools.append( el( 'label', { className: 'cp-review-check', title: 'Draw the links between the tasks (on the schedule and on the Gantt PDF)' },
			el( 'input', { type: 'checkbox', checked: ui.ganttLinks, onchange: ( e: Event ) => {

				ui.ganttLinks = ( e.target as HTMLInputElement ).checked;
				view.render();

			} } ), ' Show links' ), save, status );

	}

	if ( extra?.tools ) append( tools, extra.tools( m, view.tabContext() ) );
	else tools.append( el( 'span', { className: 'cp-review-spacer' } ) );
	if ( ui.selected ) tools.append( icon( 'Clear selection', 'Clear the selection', () => view.select( null ) ) );
	if ( ui.tab === 'cashflow' ) {

		const status = el( 'span', { className: 'cp-cf-status' } );
		const save = el( 'button', { type: 'button', className: 'cp-review-icon is-primary', title: 'Make the A3 cash flow page and save it as a PDF' }, 'Save as PDF' );
		save.onclick = () => saveCash( view, save, status );
		tools.append( status, save );

	}

	// Progress changed in this page and not yet saved in the IFC file: say so, on every tab.
	const progress = view.progress;
	const edits = progress?.edits() ?? [];
	const target = progress?.target() ?? null;
	const unsaved = el( 'div', { className: 'cp-review-row is-unsaved' } );
	if ( progress && edits.length ) unsaved.append(
		el( 'span', {}, `You changed the progress of ${ edits.length } task${ edits.length > 1 ? 's' : '' }. The change is kept on this computer only.` ),
		el( 'button', { type: 'button', className: 'cp-rv-save', title: target ? `Replace ${ target } with the new progress` : 'Choose the IFC file of the project one time. The next saves replace it.', onclick: () => saveProgress( view ) }, target ? `Save (replace ${ target })` : 'Save in the IFC file…' ),
		target ? el( 'button', { type: 'button', className: 'cp-rv-undo', title: 'Save in a different file, and use that file from now on', onclick: async () => {

			await progress.forget();
			await saveProgress( view );

		} }, 'Save in another file…' ) : el( 'span', { className: 'cp-muted' }, 'The first time, choose the IFC file of the project. After that, one click replaces it.' ),
		el( 'button', { type: 'button', className: 'cp-rv-undo', title: 'Go back to the progress that is in the IFC file', onclick: () => {

			ui.note = null;
			progress.undoAll();
			view.render();

		} }, 'Undo my changes' ),
	);
	else if ( ui.note ) unsaved.append( el( 'span', { className: 'cp-rv-saved' }, ui.note ) );
	// One header row: the tabs, the tools of the open tab, then the review controls at the right.
	// The tab names say what each tab shows: no line of description. The schedule keeps its colour key.
	const toolItems = [ ...tools.childNodes ].filter( ( n ) => ! ( n instanceof Element && n.classList.contains( 'cp-review-spacer' ) ) );
	if ( ui.tab === 'schedule' ) ui.scheduleKey = el( 'span', { className: 'cp-rv-key' },
		el( 'span', {}, el( 'i', { className: 'k-done' } ), 'Done' ),
		el( 'span', {}, el( 'i', { className: 'k-todo' } ), 'To do' ),
		el( 'span', {}, el( 'i', { className: 'k-crit' } ), 'To do, no spare time' ),
		el( 'span', {}, el( 'i', { className: 'k-mile' } ), 'Milestone' ),
		el( 'span', {}, el( 'i', { className: 'k-today' } ), 'Today' ),
	);
	global.querySelector( ':scope > .cp-review-spacer' )?.before( ...toolItems );
	head.append( global, unsaved );
	focus?.focus();

}

