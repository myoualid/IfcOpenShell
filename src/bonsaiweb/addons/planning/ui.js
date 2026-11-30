// This file was generated with the assistance of an AI coding tool.

import '../shared/styles.js';
import {
	Container,
	InputDropdown,
	InputSearch,
	StackPanel,
	SummaryCard,
	Text,
} from '@aeco-dev/gui';

import { Review } from '../review/Review.js';
import {
	editCell,
	element,
	iconButton,
	plural,
	setButtonLabel,
	setDropdown,
	textButton,
} from '../shared/sheet.js';
import { renderSchedule } from '../shared/review-sheet.js';
import { ancestorIds } from '../shared/tree-rows.js';
import { ColumnsDialog, confirmTaskRemoval, durationDays, LinkDialog, ReviewDialog, ScheduleDialog, TaskDialog } from './dialogs.js';
import {
	baselineSummary,
	DAY,
	forecasts,
	isDone,
	isoDay,
	isRunning,
	progressSummary,
	statusTime,
	taskCompletion,
	toTime,
	varianceDays,
} from './progress.js';
import { Panel } from '../../src/shell/panel.js';

// Large schedules open with their top two levels expanded.
const EXPAND_ALL_LIMIT = 300;

const dateFormat = new Intl.DateTimeFormat( undefined, { day: '2-digit', month: 'short', year: '2-digit' } );

function formatDate( value ) {

	const time = toTime( value );
	return Number.isFinite( time ) ? dateFormat.format( time ) : '';

}

// Timeline scale: pixels per day, zoomed with Ctrl+wheel or the buttons.
const ZOOM = { min: 0.5, max: 60, initial: 8 };

// Tick marks for the timeline header: days, weeks, months, quarters or
// years, whichever leaves room for a label at `perDay` pixels a day.
function timelineTicks( start, end, perDay ) {

	const span = end - start;
	const ticks = [];
	const cursor = new Date( start );
	cursor.setHours( 0, 0, 0, 0 );
	let format;
	let step;

	if ( perDay >= 34 ) {

		format = new Intl.DateTimeFormat( undefined, { day: 'numeric', month: 'short' } );
		step = () => cursor.setDate( cursor.getDate() + 1 );

	} else if ( perDay >= 7 ) {

		cursor.setDate( cursor.getDate() - ( ( cursor.getDay() + 6 ) % 7 ) );
		format = new Intl.DateTimeFormat( undefined, { day: 'numeric', month: 'short' } );
		step = () => cursor.setDate( cursor.getDate() + 7 );

	} else if ( perDay * 91 >= 50 ) {

		cursor.setDate( 1 );
		format = new Intl.DateTimeFormat( undefined, { month: 'short', year: '2-digit' } );
		const months = perDay * 30 >= 50 ? 1 : 3;
		cursor.setMonth( cursor.getMonth() - ( cursor.getMonth() % months ) );
		step = () => cursor.setMonth( cursor.getMonth() + months );

	} else {

		cursor.setMonth( 0, 1 );
		format = new Intl.DateTimeFormat( undefined, { year: 'numeric' } );
		step = () => cursor.setFullYear( cursor.getFullYear() + 1 );

	}

	while ( cursor.getTime() <= end ) {

		const time = cursor.getTime();
		if ( time >= start ) ticks.push( { pct: ( ( time - start ) / span ) * 100, label: format.format( time ) } );
		step();

	}

	return ticks;

}

// The active model, schedule and task (STEP ids). Panels read it; only
// sequence.* commands change it.
function sequenceState( bonsai ) {

	return bonsai.plugins.runtime( 'sequence' );

}

// The cells that can be edited in place, in Tab order, by mode: the plan,
// or the progress recorded on site.
const EDITABLE = {
	plan: [ 'identification', 'name', 'start', 'finish', 'duration' ],
	progress: [ 'identification', 'name', 'actualStart', 'actualFinish', 'completion' ],
};

const HINT = {
	plan: 'Double-click a cell to type in it  ·  Drag a bar to move it, its ends to change its dates  ·  Drag from a bar’s ● to another bar to link them, click a link to edit it  ·  Enter opens the task',
	progress: 'Drag on the timeline to record when work happened  ·  S started, F finished on the status date  ·  Double-click % to type it',
	review: 'Drag the cyan line (or anywhere on the timeline) to scrub the construction  ·  Review… has the play and animation settings',
};

// Attributes the sheet always shows itself, so the column chooser locks
// them: code and name on IfcTask, the mode's dates on IfcTaskTime.
const CORE_COLUMNS = new Set( [
	'task:Identification', 'task:Name',
	'time:ScheduleStart', 'time:ScheduleFinish', 'time:ScheduleDuration',
	'time:ActualStart', 'time:ActualFinish', 'time:Completion',
] );

const LINK_TYPES_SHORT = { FINISH_START: 'FS', START_START: 'SS', FINISH_FINISH: 'FF', START_FINISH: 'SF' };

function storedSet( key ) {

	try {

		const value = JSON.parse( localStorage.getItem( key ) || '[]' );
		return new Set( Array.isArray( value ) ? value : [] );

	} catch {

		return new Set();

	}

}

function storeValue( key, value ) {

	try {

		localStorage.setItem( key, typeof value === 'string' ? value : JSON.stringify( value ) );

	} catch { /* private mode */ }

}

// Midnight of a time's day, and that day moved by whole days (local time,
// so a daylight-saving change does not shift it by an hour).
function dayOf( time ) {

	const date = new Date( time );
	date.setHours( 0, 0, 0, 0 );
	return date.getTime();

}

function addDays( time, days ) {

	const date = new Date( time );
	date.setDate( date.getDate() + days );
	return date.getTime();

}

function signedDays( days ) {

	if ( days === null ) return '';
	if ( days === 0 ) return '0d';
	return `${ days > 0 ? '+' : '−' }${ Math.abs( days ) }d`;

}

class SequencePanelUI extends Panel {

	static id = 'sequence';

	static spec = {
		group: 'sequence',
		window: 'plan',
		tab: 'planning',
		id: 'sequence-panel',
		label: 'Planning',
		icon: 'view_timeline',
		title: 'Work Schedule',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.workspacePanel = null;

		this.schedules = [];
		this.rows = [];
		this.byId = new Map();
		this.collapsed = new Set();
		this.linked = new Set();
		this._loadedKey = '';
		this.filter = '';
		this.criticalOnly = false;
		this.range = null;
		this._token = 0;
		this._resumeEdit = null;

		// Plan or progress; the baselines of the open schedule, the one it is
		// compared with (0 for none) and its dates by task id; the status
		// date of the progress, and what follows from it.
		this.mode = 'plan';
		this.baselines = [];
		this.baselineId = 0;
		this.baselineDates = null;
		this.statusDate = isoDay( Date.now() );
		this._statusKey = '';
		this._forecast = new Map();
		this._completion = new Map();
		this._drag = null;
		this.perDay = ZOOM.initial;

		// View choices, kept between sessions: a flat task list instead of
		// the tree, the sequence links on the timeline, and the extra
		// schema columns shown next to the core ones.
		this.flat = false;
		this.showLinks = true;
		try {

			this.flat = localStorage.getItem( 'bonsai.sequence.flat' ) === '1';
			this.showLinks = localStorage.getItem( 'bonsai.sequence.links' ) !== '0';

		} catch { /* keep defaults */ }

		this.columnDefs = { task: [], taskTime: [] };
		this.visibleColumns = storedSet( 'bonsai.sequence.columns' );
		this._extraColumns = [];
		this.reviewState = { active: false, playing: false, t: null };
		this._linkDrag = null;

		const onSaved = ( message ) => this._status.setValue( message );
		this.taskDialog = new TaskDialog( { bonsai: this.bonsai, onSaved } );
		this.scheduleDialog = new ScheduleDialog( { bonsai: this.bonsai, onSaved } );
		this.columnsDialog = new ColumnsDialog( { bonsai: this.bonsai, onSaved: ( keys ) => this._setColumns( keys ) } );
		this.linkDialog = new LinkDialog( { bonsai: this.bonsai, onSaved } );
		this.reviewDialog = new ReviewDialog( { bonsai: this.bonsai, onCompareBaseline: () => this._compareBaseline() } );

		this._build();

		this.listen( 'liveIfcReady', () => this.refresh() );
		this.listen( 'modelCleared', () => this.refresh() );
		this.listen( 'objectPicked', ( pick ) => this._onPick( pick ) );
		this.listen( 'scheduleChanged', ( change ) => {

			if ( change?.module === 'sequence' ) this.refresh();

		} );
		this.listen( 'scheduleActivated', ( change ) => {

			if ( change?.module !== 'sequence' ) return;
			if ( change.show ) this.shell?.panels.toggle( SequencePanelUI.spec.id, true );
			this._onActivated();

		} );
		this.listen( 'reviewState', ( state ) => {

			const wasActive = Boolean( this.reviewState?.active );
			this.reviewState = state ?? { active: false };
			if ( Boolean( this.reviewState.active ) !== wasActive && this.key ) this._render();
			this.reviewDialog.setState( this.reviewState );
			this._reviewBtn?.dom.classList.toggle( 'is-active', Boolean( this.reviewState.active ) );
			this._hint.setValue( this.reviewState.active ? HINT.review : HINT[ this.mode ] );
			this._positionReview();

		} );
		this.refresh();

	}

	// shell.panels.request( 'sequence-panel', { dialog: 'review' } ) shows the
	// Gantt with the Review dialog open.
	onRequest( request ) {

		if ( request.show !== false ) this.workspacePanel?.show?.( { open: true, select: true } );
		else this.workspacePanel?.hide?.();
		if ( request.dialog === 'review' ) this.reviewDialog.open();

	}

	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;

	}

	// STATE — read from the sequence runtime (.model, .schedule, .task).

	get state() {

		return sequenceState( this.bonsai );

	}

	get key() {

		const { model, schedule } = this.state;
		return schedule ? `${ model }:${ schedule }` : '';

	}

	get activeId() {

		return this.state.task || 0;

	}

	// UI

	_build() {

		this._schedule = new InputDropdown().addClass( 'PlanReview-select' );
		this._schedule.dom.setAttribute( 'aria-label', 'Work schedule' );
		this._schedule.onChange( () => {

			const { modelId, scheduleId } = this._parseKey( this._schedule.getValue() );
			this.bonsai.run( 'sequence.activate', { options: { model: modelId, schedule: scheduleId, task: 0 } } );

		} );

		this._search = new InputSearch( 'Filter tasks', ( value ) => {

			this.filter = value.trim().toLowerCase();
			this._render();

		} ).addClass( 'PlanReview-search' );

		this._critical = iconButton( 'priority_high', 'Critical tasks only', () => {

			this.criticalOnly = ! this.criticalOnly;
			this._critical.dom.classList.toggle( 'is-active', this.criticalOnly );
			this._render();

		} );

		this._baselineButton = textButton( 'Baseline', 'bookmark_add', () => this._createBaseline(), { title: 'Freeze the plan as it is now, to see later what moved' } );
		this._compare = new InputDropdown();
		this._compare.dom.setAttribute( 'aria-label', 'Compare with a baseline' );
		this._compare.dom.title = 'Compare the plan with a baseline: it shows under each bar';
		this._compare.addClass( 'SequenceGantt-compare' );
		this._compare.onChange( () => this.bonsai.run( 'sequence.activate', { options: { baseline: Number( this._compare.getValue() ) || 0 } } ) );

		this._progress = textButton( 'Progress', 'fact_check', () => this._setMode( this.mode === 'progress' ? 'plan' : 'progress' ), { title: 'Record what happened on site: actual dates and % complete' } );
		this._statusInput = element( 'input', 'bonsai-sheet-input SequenceGantt-statusDate' );
		this._statusInput.type = 'date';
		this._statusInput.title = 'Status date: the day progress was measured';
		this._statusInput.setAttribute( 'aria-label', 'Status date' );
		this._statusInput.addEventListener( 'change', () => this._setStatusDate( this._statusInput.value ) );
		this._statusInput.addEventListener( 'keydown', ( event ) => event.stopPropagation() );
		const status = new Container().addClass( 'SequenceGantt-status' );
		status.dom.append( element( 'span', 'SequenceGantt-statusLabel', 'Status' ), this._statusInput );
		this._progressTools = [
			status,
			iconButton( 'play_circle', 'The active task started on the status date (S)', () => this._quickProgress( 'start' ) ),
			iconButton( 'check_circle', 'The active task finished on the status date (F)', () => this._quickProgress( 'finish' ) ),
		];
		for ( const control of this._progressTools ) control.setHidden( true );

		// View: flat list or tree, sequence links, extra schema columns —
		// and the one Review button that opens the 4D/5D reviewer dialog.
		// This Gantt is the only timeline; the review plays on it.
		this._flatBtn = textButton( 'Flat', 'view_list', () => {

			this.flat = ! this.flat;
			storeValue( 'bonsai.sequence.flat', this.flat ? '1' : '0' );
			this._flatBtn.dom.classList.toggle( 'is-active', this.flat );
			this._render();

		}, { title: 'Flat: every task on one level, in programme order. Again for the tree.' } );
		this._flatBtn.dom.classList.toggle( 'is-active', this.flat );
		this._linksBtn = textButton( 'Links', 'link', () => {

			this.showLinks = ! this.showLinks;
			storeValue( 'bonsai.sequence.links', this.showLinks ? '1' : '0' );
			this._linksBtn.dom.classList.toggle( 'is-active', this.showLinks );
			this._render();

		}, { title: 'Show the sequence links between bars. Drag from a bar’s ● to another bar to link them; click a link to edit it.' } );
		this._linksBtn.dom.classList.toggle( 'is-active', this.showLinks );
		this._compareBaselineBtn = iconButton( 'compare', 'Compare with the chosen baseline on a date: what it said would be done against the plan now', () => this._compareBaseline() );
		this._reviewBtn = textButton( 'Review', 'movie', () => this.reviewDialog.open(), { title: '4D/5D reviewer: play the construction on this Gantt and in the 3D view' } );
		this._reviewBtn.addClass( 'PlanReview-go' );

		const divider = () => new Text( '' ).addClass( 'bonsai-sheet-divider' );
		this._editing = [
			textButton( 'Task', 'add', () => this._addTask( 'sibling' ), { title: 'Add a task below the active one (Insert)' } ),
			textButton( 'Subtask', 'subdirectory_arrow_right', () => this._addTask( 'child' ), { title: 'Add a task inside the active one' } ),
			textButton( 'Open', 'edit_note', () => this._openTask(), { title: 'Everything about the active task: dates, elements, links (Enter)' } ),
			iconButton( 'delete', 'Delete the active task (Delete)', () => this._removeTask() ),
		];
		for ( const control of this._editing ) control.addClass( 'is-authoring' );

		const toolbar = new StackPanel( { isVertical: false } )
			.addClass( 'bonsai-sheet-toolbar PlanReview-tools' )
			.add(
				this._schedule,
				iconButton( 'edit', 'Rename, change or delete this work schedule', () => this._editSchedule() ),
				iconButton( 'calendar_add_on', 'New work schedule', () => this._addSchedule() ),
				divider(),
				...this._editing,
				divider(),
				this._baselineButton,
				this._compare,
				this._compareBaselineBtn,
				this._progress,
				...this._progressTools,
				divider(),
				this._flatBtn,
				this._linksBtn,
				iconButton( 'view_column', 'Choose which task and task-time attributes show as columns (from the IFC schema)', () => this.columnsDialog.open( this.columnDefs, this.visibleColumns, CORE_COLUMNS ) ),
				this._reviewBtn,
				divider(),
				this._search,
				iconButton( 'unfold_more', 'Expand all', () => this._expandAll() ),
				iconButton( 'unfold_less', 'Collapse all', () => this._collapseAll() ),
				this._critical,
				divider(),
				iconButton( 'zoom_out', 'Zoom the timeline out (Ctrl+wheel)', () => this._zoom( 1 / 1.5 ) ),
				iconButton( 'zoom_in', 'Zoom the timeline in (Ctrl+wheel)', () => this._zoom( 1.5 ) ),
				iconButton( 'fit_screen', 'Fit the whole programme in the timeline', () => this._zoomToFit() ),
				divider(),
				iconButton( 'center_focus_strong', 'Show only what the active task builds', () => this._selectActive( { isolate: true } ) ),
				iconButton( 'visibility', 'Show everything again', () => this.bonsai.run( 'viewer.showAll' ) ),
				iconButton( 'refresh', 'Reload schedules from the model', () => this.refresh() ),
			);

		this._summary = new Text( '' ).addClass( 'bonsai-sheet-summary' );
		this._status = new Text( '' ).addClass( 'bonsai-sheet-status' );
		this._hint = new Text( HINT.plan ).addClass( 'bonsai-sheet-hint' );

		// Two panes side by side, each scrolling sideways on its own: the
		// table of tasks and the timeline. They scroll up and down together;
		// the splitter between them sets the table's width.
		this._header = element( 'div', 'bonsai-sheet-row bonsai-sheet-header SequenceGantt-row' );
		this._tableRows = element( 'div', 'bonsai-sheet-body SequenceGantt-rows' );
		this._tablePane = element( 'div', 'SequenceGantt-pane is-table' );
		this._tablePane.append( this._header, this._tableRows );
		this._chartHeader = element( 'div', 'bonsai-sheet-row bonsai-sheet-header SequenceGantt-row' );
		this._chartRows = element( 'div', 'bonsai-sheet-body SequenceGantt-rows' );
		this._chartPane = element( 'div', 'SequenceGantt-pane is-chart' );
		this._chartPane.append( this._chartHeader, this._chartRows );
		this._splitter = element( 'div', 'SequenceGantt-splitter' );
		this._splitter.setAttribute( 'role', 'separator' );
		this._splitter.setAttribute( 'aria-orientation', 'vertical' );
		this._splitter.title = 'Drag to share the width between the table and the timeline';
		this._body = element( 'div', 'SequenceGantt-split' );
		this._body.append( this._tablePane, this._splitter, this._chartPane );
		this._body.tabIndex = 0;
		this._body.setAttribute( 'role', 'tree' );
		this._body.setAttribute( 'aria-label', 'Tasks' );
		this._bindPanes();
		this._empty = element( 'div', 'bonsai-sheet-empty' );
		this._emptyText = element( 'p', 'bonsai-sheet-empty-text' );
		this._emptyAction = textButton( '', 'add', () => this._emptyRun?.() );
		this._emptyAction.addClass( 'primary' );
		this._empty.append( element( 'span', 'bonsai-sheet-empty-icon material-symbols-outlined', 'view_timeline' ), this._emptyText, this._emptyAction.dom );

		// The sequence links, drawn over the chart rows and re-drawn with
		// them. Paths carry data-from / data-to / data-type for clicks.
		this._linkSvg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
		this._linkSvg.setAttribute( 'class', 'SequenceGantt-links' );
		this._linkSvg.setAttribute( 'aria-hidden', 'true' );
		this._linkSvg.addEventListener( 'click', ( event ) => {

			const path = event.target.closest( '[data-link-from]' );
			if ( path ) this._openLink( Number( path.dataset.linkFrom ), Number( path.dataset.linkTo ), path.dataset.linkType );

		} );

		this._grid = new Container().addClass( 'bonsai-sheet-grid SequenceGantt' );
		this._grid.dom.append( this._body, this._empty );

		this._body.addEventListener( 'click', ( event ) => this._onClick( event ) );
		this._body.addEventListener( 'dblclick', ( event ) => this._onDoubleClick( event ) );
		this._body.addEventListener( 'keydown', ( event ) => this._onKey( event ) );
		this._body.addEventListener( 'pointerdown', ( event ) => this._onPointerDown( event ) );
		this._body.addEventListener( 'pointermove', ( event ) => this._onHover( event ) );

		this._view = element( 'div', 'cp-review-sheet-host' );
		this.zoom = 'month';
		const zoom = element( 'div', 'cp-review-seg' );
		zoom.title = 'Time scale';
		for ( const [ id, label ] of [[ 'week', 'Weeks' ], [ 'month', 'Months' ], [ 'fit', 'Fit' ]] ) {

			const button = element( 'button', id === this.zoom ? 'is-on' : '', label );
			button.type = 'button';
			button.addEventListener( 'click', () => {

				this.zoom = id;
				for ( const node of zoom.children ) node.classList.toggle( 'is-on', node === button );
				this._render();

			} );
			zoom.append( button );

		}

		this._zoomBar = zoom;

		toolbar.dom.hidden = true;
		this.root = new StackPanel( { isVertical: true } )
			.addClass( 'bonsai-sheet' );
		this.root.dom.append( toolbar.dom, zoom, this._view );

	}

	// The empty sheet says why, and offers the next step when there is one.
	_setEmpty( message, action = null ) {

		this._emptyText.textContent = message;
		this._emptyAction.setHidden( ! action );
		if ( action ) setButtonLabel( this._emptyAction, action.label );
		this._emptyRun = action?.run ?? null;
		this._empty.hidden = false;

	}

	_keyOf( schedule ) {

		return `${ schedule.modelId }:${ schedule.id }`;

	}

	_parseKey( key ) {

		const [ modelId, scheduleId ] = String( key ).split( ':' ).map( Number );
		return { modelId, scheduleId };

	}

	// DATA

	async refresh() {

		const token = ++ this._token;
		let schedules = [];
		let failure = '';
		try {

			const result = await this.bonsai.run( 'sequence.schedules' );
			schedules = result?.result ?? [];

		} catch ( error ) {

			failure = error?.message || String( error );

		}

		if ( token !== this._token ) return;
		this.schedules = schedules;

		const several = new Set( schedules.map( ( schedule ) => schedule.modelId ) ).size > 1;
		setDropdown( this._schedule, schedules.map( ( schedule ) => ( {
			value: this._keyOf( schedule ),
			label: ( several ? `${ schedule.name } — ${ schedule.modelName }` : schedule.name ) + ( schedule.predefinedType === 'BASELINE' ? '  (baseline)' : '' ),
		} ) ), this.key );

		if ( failure || ! schedules.length ) {

			const hasFile = this.bonsai.models.list().some( ( entry ) => entry.file );
			if ( failure ) this._clear( `The work schedules could not be read: ${ failure }` );
			else if ( hasFile ) this._clear( 'This model has no work schedule yet. Start one, then add tasks as you would on paper.', { label: 'Start a work schedule', run: () => this._addSchedule() } );
			else this._clear( 'Open an IFC model to plan its construction.' );
			if ( this.state.schedule ) this.bonsai.run( 'sequence.activate', { options: { schedule: 0, task: 0 } } );
			return;

		}

		// Reload the active schedule, or make the first one active.
		if ( schedules.some( ( schedule ) => this._keyOf( schedule ) === this.key ) ) await this._open( this.key );
		else this.bonsai.run( 'sequence.activate', { options: { model: schedules[ 0 ].modelId, schedule: schedules[ 0 ].id, task: 0 } } );

	}

	// Load a schedule's rows. Reopening the loaded schedule keeps what is
	// collapsed; the active task stays if it is still there.
	async _open( key ) {

		const token = ++ this._token;
		const keepState = key === this._loadedKey;
		const { modelId, scheduleId } = this._parseKey( key );
		let rows;
		try {

			const result = await this.bonsai.run( 'sequence.tasks', { options: { model: modelId, schedule: scheduleId } } );
			rows = result?.result ?? [];

		} catch ( error ) {

			if ( token === this._token ) this._clear( `Tasks could not be read: ${ error?.message || error }` );
			return;

		}

		if ( token !== this._token ) return;

		this._loadedKey = key;
		this._schedule.setValue( key );
		this.rows = rows;
		this.byId = new Map( rows.map( ( row ) => [ row.id, row ] ) );
		if ( ! keepState ) {

			this.collapsed = new Set( rows.length > EXPAND_ALL_LIMIT
				? rows.filter( ( row ) => row.hasChildren && row.depth >= 1 ).map( ( row ) => row.id )
				: [] );
			this.linked.clear();
			this._status.setValue( '' );

		}

		if ( key !== this._statusKey ) {

			// A schedule opens on the last status date recorded in it, or today.
			this._statusKey = key;
			const recorded = rows.map( ( row ) => row.statusTime?.slice( 0, 10 ) ).filter( Boolean ).sort().pop();
			this.statusDate = recorded || isoDay( Date.now() );

		}

		this._statusInput.value = this.statusDate;
		try {

			this.columnDefs = this.bonsai.run( 'sequence.taskColumns', { options: { model: modelId, schedule: scheduleId } } ).result ?? { task: [], taskTime: [] };

		} catch {

			this.columnDefs = { task: [], taskTime: [] };

		}

		this._computeExtraColumns();
		this._loadBaseline();
		this._derive();
		// A task that is gone stops being active; otherwise show the active one.
		if ( this.activeId && ! this.byId.has( this.activeId ) ) this.bonsai.run( 'sequence.activate', { options: { task: 0 } } );
		else this._applyActive();

	}

	_clear( message, action = null ) {

		this._loadedKey = '';
		this.rows = [];
		this.byId = new Map();
		this.linked.clear();
		this.range = null;
		this.baselines = [];
		this.baselineId = 0;
		this.baselineDates = null;
		setDropdown( this._compare, [ { value: '0', label: 'No baseline' } ], '0' );
		this._compare.dom.disabled = true;
		this._summary.setValue( '' );
		this._status.setValue( '' );
		this._header.replaceChildren();
		this._chartHeader.replaceChildren();
		this._tableRows.replaceChildren();
		this._chartRows.replaceChildren();
		this._view?.replaceChildren( element( 'p', 'cp-rv-empty', message ) );
		this._setEmpty( message, action );
		this._setAuthoring( false );

	}

	// Task buttons work only on an open schedule.
	_setAuthoring( enabled ) {

		for ( const control of this._editing ) control.dom.classList.toggle( 'is-disabled', ! enabled );

	}

	// The timeline spans the plan, the baseline compared with, and in
	// progress mode the actual dates, forecasts and status date.
	_range( rows ) {

		let start = Infinity;
		let end = - Infinity;
		const span = ( a, b ) => {

			if ( Number.isFinite( a ) ) start = Math.min( start, a );
			if ( Number.isFinite( b ) ) end = Math.max( end, b );
			if ( Number.isFinite( a ) && ! Number.isFinite( b ) ) end = Math.max( end, a );

		};

		for ( const row of rows ) {

			span( toTime( row.start ), toTime( row.finish ) );
			const baseline = this.baselineDates?.[ row.id ];
			if ( baseline ) span( toTime( baseline.start ), toTime( baseline.finish ) );
			if ( this.mode === 'progress' ) span( toTime( row.actualStart ), Math.max( toTime( row.actualFinish ) || - Infinity, this._forecast.get( row.id ) ?? - Infinity ) );

		}

		if ( this.mode === 'progress' ) span( statusTime( this.statusDate ), statusTime( this.statusDate ) );

		if ( ! Number.isFinite( start ) || ! Number.isFinite( end ) ) return null;
		if ( end <= start ) end = start + DAY;
		const pad = ( end - start ) * 0.02;
		return { start: start - pad, end: end + pad, first: start, last: end };

	}

	_summarise() {

		const rows = this.rows;
		const leaves = rows.filter( ( row ) => ! row.hasChildren );
		const parts = [];
		const status = statusTime( this.statusDate );

		if ( this.mode === 'progress' ) {

			const progress = progressSummary( rows, status );
			parts.push( `${ Math.round( progress.completion * 100 ) }% complete${ progress.estimated ? ' (partly estimated)' : '' } on ${ dateFormat.format( status ) }` );
			parts.push( `${ progress.finished } done`, `${ progress.running } running` );
			if ( progress.behind ) parts.push( `${ progress.behind } behind` );

		} else {

			parts.push( plural( rows.length, 'task' ) );
			const milestones = rows.filter( ( row ) => row.isMilestone ).length;
			const critical = rows.filter( ( row ) => row.isCritical ).length;
			const undated = leaves.filter( ( row ) => ! row.start && ! row.finish ).length;
			const linked = leaves.filter( ( row ) => row.outputCount + row.inputCount > 0 ).length;
			if ( milestones ) parts.push( plural( milestones, 'milestone' ) );
			if ( critical ) parts.push( `${ critical } critical` );
			if ( undated ) parts.push( `${ undated } undated` );
			parts.push( `${ linked } of ${ plural( leaves.length, 'work task' ) } linked to elements` );
			if ( this.range ) {

				const days = Math.round( ( this.range.last - this.range.first ) / DAY );
				parts.push( `${ dateFormat.format( this.range.first ) } → ${ dateFormat.format( this.range.last ) } (${ plural( days, 'day' ) })` );

			}

		}

		const reference = this._reference();
		if ( reference ) {

			const finishOf = ( row ) => this._current( row );
			const against = reference.label;
			const summary = baselineSummary( rows, reference.dates, finishOf );
			const slips = [ `${ summary.late } late`, `${ summary.early } early` ];
			if ( summary.worstRow ) slips.push( `worst ${ signedDays( summary.worst ) } ${ summary.worstRow.identification || summary.worstRow.name }` );
			if ( summary.finishShift !== null ) slips.push( `end ${ signedDays( summary.finishShift ) }` );
			if ( this.baselineDates && summary.added ) slips.push( `${ summary.added } new since` );
			parts.push( `vs ${ against }: ${ slips.join( ', ' ) }` );

		}

		this._summary.setValue( parts.join( '  ·  ' ) );

	}

	// RENDER

	_render() {

		if ( ! this.key ) return;
		if ( this._view ) {

			renderSchedule( this._view, {
				rows: this.rows,
				collapsed: this.collapsed,
				activeId: this.activeId,
				filter: this.filter,
				zoom: this.zoom,
				onToggle: ( id ) => {

					if ( this.collapsed.has( id ) ) this.collapsed.delete( id );
					else this.collapsed.add( id );
					this._render();

				},
				onSelect: ( id ) => this.bonsai.run( 'sequence.activate', { options: { task: id } } ),
			} );
			return;

		}

	}

	_renderHeader() {

		const progress = this.mode === 'progress';
		const labels = progress ? [ 'Code', 'Task', 'Actual start', 'Actual finish', '%' ] : [ 'Code', 'Task', 'Start', 'Finish', 'Days' ];
		const cells = labels.map( ( label, index ) =>
			element( 'span', `bonsai-sheet-cell ${ [ 'is-code', 'is-name', 'is-date', 'is-date is-finish', 'is-duration' ][ index ] }`, label ) );
		// The table's grid follows the columns actually shown: the core
		// five, one track per extra schema column, then Slip.
		const widths = [ '6.5rem', 'minmax(14rem, 1fr)', '5.25rem', '5.25rem', '3.5rem' ];
		for ( const column of this._extraColumns ) {

			const cell = element( 'span', 'bonsai-sheet-cell is-attr', column.def.name );
			cell.title = `${ column.source === 'task' ? 'IfcTask' : 'IfcTaskTime' }.${ column.def.name }${ column.def.type ? ` — ${ column.def.type }` : '' }. Double-click a cell to edit it.`;
			cells.push( cell );
			widths.push( '7rem' );

		}

		const reference = this._reference();
		if ( reference ) {

			const cell = element( 'span', 'bonsai-sheet-cell is-variance', 'Slip' );
			cell.title = `Days the ${ progress ? 'forecast' : 'planned' } finish moved against ${ reference.label }, late positive`;
			cells.push( cell );
			widths.push( '3.25rem' );

		}

		this._tablePane.style.setProperty( '--sheet-columns', widths.join( ' ' ) );
		this._tablePane.style.setProperty( '--table-min', `${ widths.length * 5 + 12 }rem` );

		const track = element( 'span', 'bonsai-sheet-cell SequenceGantt-track' );
		if ( this.range ) {

			const days = ( this.range.end - this.range.start ) / DAY;
			this._body.style.setProperty( '--chart-width', `${ Math.round( days * this.perDay ) }px` );
			const perDay = Math.max( this.perDay, ( this._chartPane.clientWidth || 0 ) / days );
			for ( const tick of timelineTicks( this.range.start, this.range.end, perDay ) ) {

				const label = element( 'span', 'SequenceGantt-tick', tick.label );
				label.style.left = `${ tick.pct }%`;
				track.append( label );

			}

		}

		this._header.replaceChildren( ...cells );
		this._chartHeader.replaceChildren( track );

		// The dashed line: today in the plan, the status date in progress.
		const now = progress ? statusTime( this.statusDate ) : Date.now();
		const line = this.range && now >= this.range.start && now <= this.range.end
			? ( ( now - this.range.start ) / ( this.range.end - this.range.start ) ) * 100
			: null;
		const grid = this._grid.dom;
		grid.classList.toggle( 'has-today', line !== null );
		grid.classList.toggle( 'has-variance', Boolean( reference ) );
		grid.classList.toggle( 'has-baseline', Boolean( this.baselineDates ) );
		grid.classList.toggle( 'is-progress', progress );
		if ( line !== null ) {

			grid.style.setProperty( '--today', `${ line }%` );
			const flag = element( 'span', 'SequenceGantt-lineLabel', progress ? 'Status' : 'Today' );
			flag.style.left = `${ line }%`;
			track.append( flag );

		}

		this._positionReview();

	}

	// The review playhead: a cyan line on every chart row (CSS, from the
	// --review custom property) plus its flag in the header. Called on
	// every reviewState, so playing does not re-render the sheet.
	_positionReview() {

		const grid = this._grid?.dom;
		if ( ! grid ) return;
		const state = this.reviewState;
		const on = Boolean( state?.active && this.range && state.t != null && state.t >= this.range.start && state.t <= this.range.end );
		grid.classList.toggle( 'has-review', on );
		if ( on ) grid.style.setProperty( '--review', `${ ( ( state.t - this.range.start ) / ( this.range.end - this.range.start ) ) * 100 }%` );
		const headerTrack = this._chartHeader?.querySelector( '.SequenceGantt-track' );
		if ( headerTrack && on && ! headerTrack.querySelector( '.is-review' ) ) {

			headerTrack.append( element( 'span', 'SequenceGantt-lineLabel is-review', '▶ Review' ) );

		}

	}

	// A row is two nodes with the same data-id: its cells in the table pane,
	// its bars in the timeline pane.
	_rowNode( row ) {

		const node = element( 'div', 'bonsai-sheet-row SequenceGantt-row' );
		node.dataset.id = row.id;
		node.classList.toggle( 'is-summary', row.hasChildren );
		node.classList.toggle( 'is-active', row.id === this.activeId );
		node.classList.toggle( 'is-linked', this.linked.has( row.id ) );
		node.classList.toggle( 'is-critical', row.isCritical );
		node.classList.toggle( 'is-unassigned', ! row.hasChildren && row.outputCount + row.inputCount === 0 );
		return node;

	}

	_renderRow( row, filtered ) {

		const node = this._rowNode( row );
		node.setAttribute( 'role', 'treeitem' );
		node.setAttribute( 'aria-level', String( row.depth + 1 ) );
		if ( row.id === this.activeId ) node.setAttribute( 'aria-selected', 'true' );
		const bars = this._rowNode( row );
		bars.setAttribute( 'aria-hidden', 'true' );

		const name = element( 'span', 'bonsai-sheet-cell is-name' );
		name.style.setProperty( '--depth', row.depth );
		if ( row.hasChildren && ! row.flat ) {

			const open = filtered || ! this.collapsed.has( row.id );
			const toggle = element( 'span', 'bonsai-sheet-toggle material-symbols-outlined', open ? 'expand_more' : 'chevron_right' );
			toggle.dataset.toggle = row.id;
			node.setAttribute( 'aria-expanded', String( open ) );
			name.append( toggle );

		} else {

			name.append( element( 'span', 'bonsai-sheet-toggle' ) );

		}

		if ( row.isMilestone ) name.append( element( 'span', 'SequenceGantt-flag material-symbols-outlined', 'flag' ) );
		name.append( element( 'span', 'bonsai-sheet-label', row.name ) );
		const open = element( 'span', 'bonsai-sheet-open material-symbols-outlined', 'open_in_new' );
		open.dataset.open = row.id;
		open.title = 'Open the task';
		name.append( open );
		name.dataset.key = 'name';

		const code = element( 'span', 'bonsai-sheet-cell is-code', row.identification );
		code.dataset.key = 'identification';
		const cells = this.mode === 'progress' ? this._progressCells( row ) : this._planCells( row );
		node.append( code, name, ...cells, ...this._extraCells( row ) );

		const reference = this._reference();
		if ( reference ) node.append( this._varianceCell( row, reference ) );
		bars.append( this._renderTrack( row ) );

		const lines = [ [ row.identification, row.name ].filter( Boolean ).join( ' ' ) ];
		if ( row.start || row.finish ) lines.push( `Plan: ${ formatDate( row.start ) || '?' } → ${ formatDate( row.finish ) || '?' }${ row.duration ? `  (${ row.duration })` : '' }${ row.derived ? '  from subtasks' : '' }` );
		const baseline = this.baselineDates?.[ row.id ];
		if ( baseline ) lines.push( `Baseline: ${ formatDate( baseline.start ) || '?' } → ${ formatDate( baseline.finish ) || '?' }` );
		if ( row.actualStart ) lines.push( `Actual: ${ formatDate( row.actualStart ) } → ${ row.actualFinish ? formatDate( row.actualFinish ) : 'running' }` );
		if ( this.mode === 'progress' && ! row.actualFinish && Number.isFinite( this._forecast.get( row.id ) ) ) lines.push( `Forecast finish: ${ dateFormat.format( this._forecast.get( row.id ) ) }` );
		for ( const link of row.predecessors ?? [] ) lines.push( `After: ${ [ link.identification, link.name ].filter( Boolean ).join( ' ' ) } (${ LINK_TYPES_SHORT[ link.sequenceType ] ?? link.sequenceType }${ link.lagDays ? `, ${ link.lagDays }d lag` : '' })` );
		if ( row.isCritical ) lines.push( 'Critical' );
		if ( row.completion !== null ) lines.push( `${ Math.round( row.completion * 100 ) }% complete` );
		if ( row.status ) lines.push( `Status: ${ row.status }` );
		if ( ! row.hasChildren ) lines.push( `${ plural( row.outputCount, 'output' ) }, ${ plural( row.inputCount, 'input' ) }` );
		node.title = lines.join( '\n' );
		bars.title = node.title;
		return [ node, bars ];

	}

	_planCells( row ) {

		const start = element( 'span', 'bonsai-sheet-cell is-date', formatDate( row.start ) );
		const finish = element( 'span', 'bonsai-sheet-cell is-date is-finish', formatDate( row.finish ) );
		const duration = element( 'span', 'bonsai-sheet-cell is-duration', row.duration );
		start.classList.toggle( 'is-derived', row.derived );
		finish.classList.toggle( 'is-derived', row.derived );
		// A summary task's dates come from its subtasks: open it to give it its own.
		if ( ! ( row.hasChildren && row.derived ) ) {

			start.dataset.key = 'start';
			finish.dataset.key = 'finish';
			duration.dataset.key = 'duration';

		}

		return [ start, finish, duration ];

	}

	// Actual dates and % complete. A summary task's follow its subtasks.
	_progressCells( row ) {

		const start = element( 'span', 'bonsai-sheet-cell is-date is-actual', formatDate( row.actualStart ) );
		// Complete with no date recorded says so; started and not finished runs.
		const running = isRunning( row );
		const finished = row.actualFinish ? formatDate( row.actualFinish ) : isDone( row ) ? 'done' : '';
		const finish = element( 'span', 'bonsai-sheet-cell is-date is-finish is-actual', running ? 'running' : finished );
		finish.classList.toggle( 'is-running', running );
		const completion = this._completion.get( row.id ) ?? { value: 0, estimated: false };
		const percent = element( 'span', 'bonsai-sheet-cell is-duration is-percent', `${ Math.round( completion.value * 100 ) }%` );
		percent.classList.toggle( 'is-estimated', completion.estimated );
		if ( completion.estimated ) percent.title = 'Estimated from the time since it started: type the measured value';
		percent.style.setProperty( '--done', `${ completion.value * 100 }%` );
		if ( row.hasChildren ) {

			start.classList.add( 'is-derived' );
			finish.classList.add( 'is-derived' );
			percent.classList.add( 'is-derived' );

		} else {

			start.dataset.key = 'actualStart';
			finish.dataset.key = 'actualFinish';
			percent.dataset.key = 'completion';

		}

		return [ start, finish, percent ];

	}

	_varianceCell( row, reference ) {

		const days = varianceDays( this._current( row ), toTime( reference.dates[ row.id ]?.finish ) );
		const cell = element( 'span', 'bonsai-sheet-cell is-variance', signedDays( days ) );
		cell.classList.toggle( 'is-late', days > 0 );
		cell.classList.toggle( 'is-early', days < 0 );
		if ( days !== null ) cell.title = `${ this.mode === 'progress' ? 'Forecast' : 'Planned' } finish ${ dateFormat.format( this._current( row ) ) }, ${ reference.label } ${ formatDate( reference.dates[ row.id ].finish ) }`;
		return cell;

	}

	// One cell per chosen schema column. The value is the raw scalar the
	// schema declares for that attribute (row.taskAttrs / .timeAttrs);
	// only its display is dressed up here.
	_extraCells( row ) {

		return this._extraColumns.map( ( column ) => {

			const value = ( column.source === 'task' ? row.taskAttrs : row.timeAttrs )?.[ column.def.name ];
			const cell = element( 'span', `bonsai-sheet-cell is-attr${ column.def.primitive === 'integer' || column.def.primitive === 'float' ? ' is-number' : '' }`, this._formatAttr( column.def, value ) );
			cell.dataset.key = column.key;
			cell.title = `${ column.source === 'task' ? 'IfcTask' : 'IfcTaskTime' }.${ column.def.name }: ${ value ?? '—' }`;
			return cell;

		} );

	}

	_formatAttr( def, value ) {

		if ( value === null || value === undefined || value === '' ) return '';
		if ( typeof value === 'boolean' ) return value ? 'Yes' : 'No';
		if ( typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test( value ) ) return formatDate( value );
		if ( typeof value === 'string' && /^P/.test( value ) ) return durationDays( value ) ? `${ durationDays( value ) }d (${ value })` : value;
		if ( typeof value === 'number' ) return String( Math.round( value * 1000 ) / 1000 );
		return String( value );

	}

	_renderTrack( row ) {

		const track = element( 'span', 'bonsai-sheet-cell SequenceGantt-track' );
		const range = this.range;
		if ( ! range ) return track;

		const span = range.end - range.start;
		const pct = ( time ) => ( ( time - range.start ) / span ) * 100;
		const bar = ( className, a, b ) => {

			const node = element( 'span', className );
			node.style.left = `${ pct( a ) }%`;
			node.style.width = `${ Math.max( 0.4, pct( b ) - pct( a ) ) }%`;
			track.append( node );
			return node;

		};

		const diamond = ( className, time ) => {

			const node = element( 'span', className );
			node.style.left = `${ pct( time ) }%`;
			track.append( node );
			return node;

		};

		// Under the bar, where the baseline had it.
		const baseline = this.baselineDates?.[ row.id ];
		if ( baseline ) {

			const a = toTime( baseline.start );
			const b = toTime( baseline.finish );
			if ( Number.isFinite( a ) || Number.isFinite( b ) ) {

				const from = Number.isFinite( a ) ? a : b;
				const to = Number.isFinite( b ) ? b : a;
				if ( row.isMilestone || to <= from ) diamond( 'SequenceGantt-milestone is-baseline', from );
				else bar( `SequenceGantt-baseline${ row.hasChildren ? ' is-summary' : '' }`, from, to );

			}

		}

		const start = toTime( row.start );
		const finish = toTime( row.finish );
		const progress = this.mode === 'progress';
		const editable = ! row.hasChildren && ! progress;
		if ( Number.isFinite( start ) || Number.isFinite( finish ) ) {

			const a = Number.isFinite( start ) ? start : finish;
			const b = Number.isFinite( finish ) ? finish : start;
			if ( row.isMilestone || b <= a ) {

				const mark = diamond( 'SequenceGantt-milestone', a );
				if ( editable ) mark.dataset.drag = 'plan';

			} else {

				const node = bar( row.hasChildren ? 'SequenceGantt-bar is-summary' : 'SequenceGantt-bar', a, b );
				if ( editable ) node.dataset.drag = 'plan';
				if ( row.completion !== null && ! row.hasChildren && ! progress ) {

					const done = element( 'span', 'SequenceGantt-progress' );
					done.style.width = `${ Math.min( 100, Math.max( 0, row.completion * 100 ) ) }%`;
					node.append( done );

				}

			}

		}

		// Over it, in progress mode: what happened, and when what runs will end.
		if ( progress ) {

			const status = statusTime( this.statusDate );
			const actualStart = toTime( row.actualStart );
			const actualFinish = toTime( row.actualFinish );
			if ( Number.isFinite( actualStart ) ) {

				const end = Number.isFinite( actualFinish ) ? actualFinish : Math.max( actualStart, status );
				const done = Number.isFinite( actualFinish );
				const node = row.isMilestone && done
					? diamond( 'SequenceGantt-milestone is-actual', actualFinish )
					: bar( `SequenceGantt-actual ${ done ? 'is-done' : 'is-running' }${ row.hasChildren ? ' is-summary' : '' }`, actualStart, end );
				if ( ! row.hasChildren ) node.dataset.drag = 'actual';
				const forecast = this._forecast.get( row.id );
				if ( ! done && Number.isFinite( forecast ) && forecast > end + DAY / 4 ) bar( 'SequenceGantt-forecast', end, forecast );

			}

		}

		// Link ports, at the ends the sequence types talk about: drag out
		// of the right ● onto another bar to link it after this task.
		if ( this.showLinks && ! progress && ! this.reviewState.active && ( Number.isFinite( start ) || Number.isFinite( finish ) ) ) {

			const a = Number.isFinite( start ) ? start : finish;
			const b = Number.isFinite( finish ) ? finish : start;
			const port = ( side, time ) => {

				const node = element( 'span', `SequenceGantt-port is-${ side }` );
				node.dataset.linkPort = side;
				node.dataset.id = row.id;
				node.style.left = `${ pct( time ) }%`;
				node.title = side === 'out' ? 'Drag to the task that follows this one' : 'Drop a link here';
				track.append( node );

			};

			port( 'in', a );
			port( 'out', b );

		}

		return track;

	}

	// LINKS — the sequence relationships between the visible bars, as one
	// SVG over the chart rows. Each link is an elbow from the anchor its
	// type names (finish for FS/FF, start for SS/SF) with an arrowhead;
	// lag is labelled at its middle. Clicking one edits it.
	_renderLinks() {

		const svg = this._linkSvg;
		if ( ! svg ) return;
		const NS = 'http://www.w3.org/2000/svg';
		svg.replaceChildren();
		const show = this.showLinks && this.range && this._visible?.length;
		svg.style.display = show ? '' : 'none';
		if ( ! show ) return;

		const width = this._chartRows.scrollWidth || this._chartRows.offsetWidth;
		const height = this._chartRows.scrollHeight || this._chartRows.offsetHeight;
		if ( ! width || ! height ) return;
		this._linkViewport = { width, height };
		svg.setAttribute( 'width', width );
		svg.setAttribute( 'height', height );
		svg.setAttribute( 'viewBox', `0 0 ${ width } ${ height }` );
		// Explicit pixel size: the SVG must not stretch with its container,
		// or its coordinate system stops matching the bars (see the CSS).
		svg.style.width = `${ width }px`;
		svg.style.height = `${ height }px`;

		const defs = document.createElementNS( NS, 'defs' );
		const marker = document.createElementNS( NS, 'marker' );
		marker.setAttribute( 'id', 'gantt-arrow' );
		marker.setAttribute( 'viewBox', '0 0 10 10' );
		marker.setAttribute( 'refX', '9' );
		marker.setAttribute( 'refY', '5' );
		marker.setAttribute( 'markerWidth', '7' );
		marker.setAttribute( 'markerHeight', '7' );
		marker.setAttribute( 'orient', 'auto-start-reverse' );
		const head = document.createElementNS( NS, 'path' );
		head.setAttribute( 'd', 'M0,0 L10,5 L0,10 z' );
		head.setAttribute( 'class', 'SequenceGantt-linkHead' );
		marker.append( head );
		defs.append( marker );
		svg.append( defs );

		const base = this._chartRows.getBoundingClientRect();
		const yOf = new Map();
		for ( const node of this._chartRows.querySelectorAll( '.bonsai-sheet-row' ) ) {

			const rect = node.getBoundingClientRect();
			yOf.set( Number( node.dataset.id ), rect.top - base.top + rect.height / 2 );

		}

		const span = this.range.end - this.range.start;
		const xOf = ( time ) => ( ( time - this.range.start ) / span ) * width;
		const visible = new Set( this._visible.map( ( row ) => row.id ) );
		const anchor = ( row, end ) => {

			const start = toTime( row.start );
			const finish = toTime( row.finish );
			const a = Number.isFinite( start ) ? start : finish;
			const b = Number.isFinite( finish ) ? finish : start;
			return end === 'start' ? a : b;

		};

		for ( const row of this._visible ) {

			for ( const link of row.predecessors ?? [] ) {

				if ( ! visible.has( link.id ) ) continue;
				const before = this.byId.get( link.id );
				if ( ! before ) continue;
				const fromEnd = link.sequenceType.startsWith( 'START' ) ? 'start' : 'finish';
				const toEnd = link.sequenceType.endsWith( 'START' ) ? 'start' : 'finish';
				const x1 = xOf( anchor( before, fromEnd ) );
				const x2 = xOf( anchor( row, toEnd ) );
				const y1 = yOf.get( link.id );
				const y2 = yOf.get( row.id );
				if ( ! Number.isFinite( x1 + x2 + y1 + y2 ) ) continue;
				const dx = Math.max( 18, Math.abs( x2 - x1 ) / 2 );
				const d = `M${ x1 },${ y1 } C${ x1 + dx },${ y1 } ${ x2 - dx },${ y2 } ${ x2 },${ y2 }`;
				const hit = document.createElementNS( NS, 'path' );
				hit.setAttribute( 'd', d );
				hit.setAttribute( 'class', 'SequenceGantt-linkHit' );
				hit.dataset.linkFrom = link.id;
				hit.dataset.linkTo = row.id;
				hit.dataset.linkType = link.sequenceType;
				const title = document.createElementNS( NS, 'title' );
				title.textContent = `${ before.identification || before.name } → ${ row.identification || row.name }: ${ link.sequenceType }${ link.lagDays ? `, ${ link.lagDays }d lag` : '' }. Click to edit.`;
				hit.append( title );
				const path = document.createElementNS( NS, 'path' );
				path.setAttribute( 'd', d );
				path.setAttribute( 'class', 'SequenceGantt-linkPath' );
				path.setAttribute( 'marker-end', 'url(#gantt-arrow)' );
				svg.append( path, hit );
				if ( link.lagDays ) {

					const label = document.createElementNS( NS, 'text' );
					label.setAttribute( 'x', ( x1 + x2 ) / 2 );
					label.setAttribute( 'y', ( y1 + y2 ) / 2 - 3 );
					label.setAttribute( 'class', 'SequenceGantt-linkLag' );
					label.textContent = `${ link.lagDays }d`;
					svg.append( label );

				}

			}

		}

	}

	// The bars are positioned in percent, so they follow any resize on
	// their own; the links are drawn in pixels and must be redrawn. This
	// is called by the ResizeObserver on the chart pane (window, panel
	// and splitter resizes all change it), coalesced to one redraw a
	// frame and skipped when the pane did not actually change size.
	_scheduleRenderLinks() {

		if ( this._linksQueued ) return;
		const pane = this._chartPane?.getBoundingClientRect();
		if ( ! pane ) return;
		const size = `${ Math.round( pane.width ) }x${ Math.round( pane.height ) }`;
		if ( size === this._linkPaneSize && this._linkViewport ) return;
		this._linkPaneSize = size;
		this._linksQueued = true;
		const run = () => {

			this._linksQueued = false;
			this._renderLinks();

		};

		if ( typeof requestAnimationFrame === 'function' ) requestAnimationFrame( run );
		else run();

	}

	_openLink( fromId, toId, sequenceType ) {

		const from = this.byId.get( fromId );
		const to = this.byId.get( toId );
		if ( ! from || ! to ) return;
		const link = ( to.predecessors ?? [] ).find( ( entry ) => entry.id === fromId && ( ! sequenceType || entry.sequenceType === sequenceType ) );
		this._setActive( toId );
		this.linkDialog.open( {
			create: false,
			fromId,
			toId,
			fromLabel: [ from.identification, from.name ].filter( Boolean ).join( ' ' ),
			toLabel: [ to.identification, to.name ].filter( Boolean ).join( ' ' ),
			sequenceType: link?.sequenceType ?? sequenceType ?? 'FINISH_START',
			lagDays: link?.lagDays ?? null,
		} );

	}

	// BASELINE AND PROGRESS

	// What the Slip column measures against: the baseline compared with,
	// or in progress mode without one, the plan itself.
	_reference() {

		if ( this.baselineDates ) {

			const baseline = this.baselines.find( ( entry ) => entry.id === this.baselineId );
			return { label: baseline?.name ?? 'the baseline', dates: this.baselineDates };

		}

		if ( this.mode !== 'progress' ) return null;
		this._planDates ??= Object.fromEntries( this.rows.map( ( row ) => [ row.id, { start: row.start, finish: row.finish } ] ) );
		return { label: 'the plan', dates: this._planDates };

	}

	// The finish measured: forecast in progress mode, planned otherwise.
	_current( row ) {

		return this.mode === 'progress' ? this._forecast.get( row.id ) : toTime( row.finish );

	}

	// The baselines of the open schedule, and the one it is compared with:
	// the active one when it belongs here, none when "No baseline" was
	// chosen, else the latest.
	_loadBaseline() {

		const { modelId, scheduleId } = this._parseKey( this.key );
		const schedule = this.schedules.find( ( entry ) => this._keyOf( entry ) === this.key );
		const planned = schedule?.predefinedType === 'PLANNED';
		this.baselines = planned ? this.bonsai.run( 'sequence.baselines', { options: { model: modelId, schedule: scheduleId } } ).result ?? [] : [];

		const wanted = this.state.baseline;
		let id = 0;
		if ( this.baselines.some( ( entry ) => entry.id === wanted ) ) id = wanted;
		else if ( wanted !== 0 && this.baselines.length ) id = this.baselines[ this.baselines.length - 1 ].id;
		this.baselineId = id;
		this.baselineDates = id ? this.bonsai.run( 'sequence.baselineDates', { options: { model: modelId, baseline: id } } ).result ?? null : null;

		setDropdown( this._compare, [
			{ value: '0', label: this.baselines.length ? 'No baseline' : 'No baseline yet' },
			...this.baselines.map( ( entry ) => ( { value: String( entry.id ), label: `vs ${ entry.name }` } ) ),
		], String( id ) );
		this._compare.dom.disabled = ! this.baselines.length;
		this._compareBaselineBtn.dom.classList.toggle( 'is-disabled', ! id );
		this._baselineButton.dom.classList.toggle( 'is-disabled', ! planned );
		this._baselineButton.dom.title = planned
			? 'Freeze the plan as it is now, to see later what moved'
			: 'Only a planned schedule can be baselined';

	}

	// The chosen extra columns, in schema order: every IfcTask attribute
	// first, then every IfcTaskTime one. Core columns are not repeated.
	_computeExtraColumns() {

		this._extraColumns = [];
		for ( const [ source, defs ] of [[ 'task', this.columnDefs.task ], [ 'time', this.columnDefs.taskTime ]] ) {

			for ( const def of defs ?? [] ) {

				const key = `${ source }:${ def.name }`;
				if ( CORE_COLUMNS.has( key ) || ! this.visibleColumns.has( key ) ) continue;
				this._extraColumns.push( { key, source, def } );

			}

		}

	}

	_setColumns( keys ) {

		this.visibleColumns = new Set( keys );
		storeValue( 'bonsai.sequence.columns', keys );
		this._computeExtraColumns();
		this._render();
		this._status.setValue( keys.length ? `${ plural( keys.length, 'extra column' ) } shown` : 'Only the core columns shown' );

	}

	// Everything that follows from the rows, the baseline and the status
	// date: forecasts, completion per row, the timeline span; then draw.
	_derive() {

		const status = statusTime( this.statusDate );
		this._planDates = null;
		this._forecast = forecasts( this.rows, status );

		// Completion: work tasks by taskCompletion, summary tasks weighted by
		// the planned span of their work tasks.
		const weights = new Map();
		this._completion = new Map();
		for ( let i = this.rows.length - 1; i >= 0; i -- ) {

			const row = this.rows[ i ];
			if ( ! row.hasChildren ) {

				const span = Math.max( DAY, ( toTime( row.finish ) - toTime( row.start ) ) || DAY );
				const completion = taskCompletion( row, status );
				this._completion.set( row.id, completion );
				weights.set( row.id, { weight: span, done: span * completion.value, estimated: completion.estimated } );

			} else {

				const own = weights.get( row.id ) ?? { weight: 0, done: 0, estimated: false };
				this._completion.set( row.id, { value: own.weight ? own.done / own.weight : 0, estimated: own.estimated } );

			}

			const own = weights.get( row.id );
			if ( row.parentId && own ) {

				const parent = weights.get( row.parentId ) ?? { weight: 0, done: 0, estimated: false };
				weights.set( row.parentId, { weight: parent.weight + own.weight, done: parent.done + own.done, estimated: parent.estimated || own.estimated } );

			}

		}

		this.range = this._range( this.rows );
		this._summarise();
		this._render();

	}

	_setMode( mode ) {

		this.mode = mode;
		const progress = mode === 'progress';
		this._progress.dom.classList.toggle( 'is-active', progress );
		for ( const control of this._progressTools ) control.setHidden( ! progress );
		this._hint.setValue( HINT[ mode ] );
		if ( this.key ) this._derive();

	}

	_setStatusDate( day ) {

		if ( ! /^\d{4}-\d{2}-\d{2}$/.test( day ) ) return;
		this.statusDate = day;
		this._statusInput.value = day;
		if ( this.key ) this._derive();

	}

	async _createBaseline() {

		const schedule = this.schedules.find( ( entry ) => this._keyOf( entry ) === this.key );
		if ( schedule?.predefinedType !== 'PLANNED' ) {

			this._status.setValue( 'Only a planned schedule can be baselined: open the plan first.' );
			return;

		}

		const result = await this._run( () => this.bonsai.run( 'sequence.createBaseline' ), '' );
		if ( ! result ) return;
		const baseline = this.baselines.find( ( entry ) => entry.id === result.result );
		this._status.setValue( `${ baseline?.name ?? 'Baseline' } saved: it shows under each bar, and the Slip column says what moves from now on.` );

	}

	// BASELINE COMPARE — not two moments of one programme, but two
	// programmes at one date: what the chosen baseline said would be
	// done by then, against what the plan says now (Review.compareAt).
	// The date is the review date while reviewing, else the status date
	// in progress mode, else today; the overlay lets it be changed.
	async _compareBaseline( atTime = null ) {

		if ( ! this.baselineId || ! this.baselineDates ) {

			this._status.setValue( 'Choose a baseline next to “Compare” first — or freeze one with Baseline.' );
			return;

		}

		const { modelId, scheduleId } = this._parseKey( this.key );
		const baseline = this.baselines.find( ( entry ) => entry.id === this.baselineId );
		this._status.setValue( 'Comparing with the baseline…' );
		let current;
		let expected;
		try {

			const cost = this.bonsai.plugins.runtime( 'cost' )?.model === modelId ? this.bonsai.plugins.runtime( 'cost' ).schedule : 0;
			current = ( await this.bonsai.run( 'review.timeline', { options: { model: modelId, schedule: scheduleId, cost } } ) )?.result;
			expected = ( await this.bonsai.run( 'review.timeline', { options: { model: modelId, schedule: this.baselineId, cost } } ) )?.result;

		} catch ( error ) {

			this._status.setValue( `The comparison could not be read: ${ error?.message || error }` );
			return;

		}

		if ( ! current || ! expected || current.start == null || expected.start == null ) {

			this._status.setValue( 'The baseline and the plan need dated tasks to compare.' );
			return;

		}

		let t = atTime ?? ( this.reviewState.active && this.reviewState.t != null ? this.reviewState.t : this.mode === 'progress' ? statusTime( this.statusDate ) : Date.now() );
		t = Math.min( Math.max( t, Math.min( current.start, expected.start ) ), Math.max( current.finish, expected.finish ) );
		const diff = Review.compareAt( expected, current, t );
		this._status.setValue( '' );
		this._showBaselineCompare( diff, baseline?.name ?? 'Baseline', t, { min: Math.min( current.start, expected.start ), max: Math.max( current.finish, expected.finish ) } );

	}

	_showBaselineCompare( diff, baselineName, t, range ) {

		document.querySelector( '.ReviewCompare.is-baseline' )?.remove();
		const overlay = element( 'div', 'ReviewCompare is-baseline' );
		const dialog = element( 'div', 'ReviewCompare-dialog' );
		dialog.setAttribute( 'role', 'dialog' );
		dialog.setAttribute( 'aria-label', 'Compare with baseline' );
		const close = () => {

			overlay.remove();
			document.removeEventListener( 'keydown', onKey );

		};

		const onKey = ( event ) => {

			if ( event.key === 'Escape' ) close();

		};

		const date = element( 'input', 'ReviewDate' );
		date.type = 'date';
		date.value = isoDay( t );
		date.min = isoDay( range.min );
		date.max = isoDay( range.max );
		date.setAttribute( 'aria-label', 'Compare on this date' );
		date.addEventListener( 'change', () => {

			const next = Date.parse( `${ date.value }T12:00:00` );
			if ( Number.isFinite( next ) ) {

				close();
				this._compareBaseline( next );

			}

		} );
		const icon = ( name ) => element( 'span', 'material-symbols-outlined', name );
		const button = element( 'button', 'ReviewButton ReviewCompare-close', '' );
		button.type = 'button';
		button.title = 'Close (Esc)';
		button.append( icon( 'close' ) );
		button.addEventListener( 'click', close );

		const head = element( 'div', 'ReviewCompare-head is-baseline' );
		head.append(
			element( 'div', 'ReviewCompare-side', `${ baselineName } (baseline)` ),
			element( 'div', 'ReviewCompare-delta', 'on' ),
			date,
			element( 'div', 'ReviewCompare-side is-right', 'Plan now' ),
			button,
		);

		const facts = element( 'div', 'ReviewCompare-facts' );
		const fact = ( value, label ) => {

			const node = element( 'div', 'ReviewCompare-fact' );
			node.append( element( 'b', '', value ), element( 'span', '', label ) );
			return node;

		};

		const pct = ( state ) => `${ Math.round( state.built * 100 ) }% built`;
		facts.append(
			fact( pct( diff.expected ), 'baseline said' ),
			fact( pct( diff.actual ), 'plan now says' ),
			fact( String( diff.behind.length ), 'should be done, are not' ),
			fact( String( diff.ahead.length ), 'done ahead of baseline' ),
			fact( diff.builtOnlyActual || diff.builtOnlyExpected ? `+${ diff.builtOnlyActual } / −${ diff.builtOnlyExpected }` : '0', 'elements ahead / behind' ),
			...( diff.spentExpected > 0 && diff.spentActual > 0 ? [ fact( `${ Math.round( diff.spentActual ).toLocaleString() } vs ${ Math.round( diff.spentExpected ).toLocaleString() }`, 'spent now vs baseline' ) ] : [] ),
		);

		const list = element( 'div', 'ReviewCompare-list' );
		const line = ( iconName, text, kind ) => {

			const node = element( 'div', `ReviewCompare-line is-${ kind }` );
			node.append( icon( iconName ), element( 'span', '', text ) );
			return node;

		};

		const when = ( task ) => `${ formatDate( task.finish ) }`;
		for ( const task of diff.behind ) list.append( line( 'error', `${ task.identification ? `${ task.identification } ` : '' }${ task.name } — should be done; plan now finishes ${ when( task ) }`, 'behind' ) );
		for ( const task of diff.ahead ) list.append( line( 'check_circle', `${ task.identification ? `${ task.identification } ` : '' }${ task.name } finished ahead (now ${ when( task ) })`, 'ahead' ) );
		for ( const task of diff.startedOnlyExpected ) list.append( line( 'play_circle', `${ task.name } should have started`, 'behind' ) );
		for ( const task of diff.newTasks ) list.append( line( 'add_circle', `${ task.name } is new since the baseline`, 'ahead' ) );
		for ( const task of diff.droppedTasks ) list.append( line( 'remove_circle', `${ task.name } was in the baseline, gone now`, 'behind' ) );
		if ( ! list.children.length ) list.append( line( 'hourglass_empty', 'The plan matches the baseline on this date.' ) );

		const note = element( 'p', 'ReviewHint', '“Done” means the task’s finish has passed by this date in each programme. Open the task or drag its bar to bring the plan back.' );
		dialog.append( head, facts, list, note );
		overlay.append( dialog );
		document.body.append( overlay );
		document.addEventListener( 'keydown', onKey );
		overlay.addEventListener( 'click', ( event ) => {

			if ( event.target === overlay ) close();

		} );
		date.focus();

	}

	// S and F: the active task started or finished on the status date.
	async _quickProgress( what ) {

		const row = this.byId.get( this.activeId );
		if ( ! row || row.hasChildren ) {

			this._status.setValue( 'Choose a work task first: a summary task follows its subtasks.' );
			return;

		}

		const attributes = what === 'start'
			? { actualStart: this.statusDate, statusDate: this.statusDate }
			: { actualFinish: this.statusDate, statusDate: this.statusDate };
		const label = row.identification || row.name;
		const done = what === 'start' ? `${ label } started ${ formatDate( this.statusDate ) }` : `${ label } finished ${ formatDate( this.statusDate ) }`;
		this._run( () => this.bonsai.run( 'sequence.recordProgress', { attributes, options: { task: row.id } } ), done );

	}

	// DRAGGING ON THE TIMELINE — in the plan, a work task's bar moves and
	// its ends change its dates; in progress, the same on its actual bar,
	// and dragging across an empty track records when the work happened.
	// A bar dragged up to the status line is still running.

	// What a press at the pointer would do: { row, track, action, bar }.
	_dragTarget( event ) {

		const track = event.target.closest( '.bonsai-sheet-body .SequenceGantt-track' );
		if ( ! track || ! this.range ) return null;
		const row = this.byId.get( this._rowId( event ) );
		if ( ! row || row.hasChildren ) return null;

		const progress = this.mode === 'progress';
		const bar = track.querySelector( progress ? '[data-drag="actual"]' : '[data-drag="plan"]' );
		const x = event.clientX;
		if ( bar ) {

			const box = bar.getBoundingClientRect();
			const point = bar.classList.contains( 'SequenceGantt-milestone' );
			const edge = Math.min( 6, box.width / 3 );
			if ( ! point && Math.abs( x - box.left ) <= edge ) return { row, track, bar, action: 'start' };
			if ( ! point && Math.abs( x - box.right ) <= edge ) return { row, track, bar, action: 'finish' };
			if ( x >= box.left - 2 && x <= box.right + 2 ) return { row, track, bar, action: 'move' };

		}

		if ( progress ) return { row, track, bar, action: 'paint' };
		if ( ! row.start && ! row.finish ) return { row, track, bar: null, action: 'paint' };
		return null;

	}

	_onHover( event ) {

		if ( this._drag ) return;
		const target = this._dragTarget( event );
		const track = event.target.closest( '.SequenceGantt-track' );
		if ( ! track ) return;
		const cursors = { start: 'ew-resize', finish: 'ew-resize', move: 'grab', paint: 'crosshair' };
		track.style.cursor = target ? cursors[ target.action ] : '';

	}

	_onPointerDown( event ) {

		if ( event.button !== 0 || event.target.closest( '.bonsai-sheet-input' ) ) return;

		// Dragging out of a bar's ● starts a link, not a bar drag.
		const port = event.target.closest( '[data-link-port="out"]' );
		if ( port && this.showLinks ) {

			this._startLinkDrag( event, Number( port.dataset.id ) );
			return;

		}

		// While the review plays on this Gantt, dragging on the timeline
		// scrubs it instead of editing bars.
		if ( this.reviewState.active ) {

			const track = event.target.closest( '.bonsai-sheet-body .SequenceGantt-track' );
			if ( track && this.range ) this._startReviewScrub( event, track );
			return;

		}

		const target = this._dragTarget( event );
		if ( ! target ) return;

		const { row, track, action } = target;
		const progress = this.mode === 'progress';
		const box = track.getBoundingClientRect();
		const range = this.range;
		const dayAt = ( x ) => dayOf( range.start + ( ( x - box.left ) / box.width ) * ( range.end - range.start ) );
		const statusDay = dayOf( statusTime( this.statusDate ) );

		let from;
		let to;
		if ( progress ) {

			from = dayOf( toTime( row.actualStart ) );
			to = row.actualFinish ? dayOf( toTime( row.actualFinish ) ) : statusDay;

		} else {

			from = dayOf( toTime( row.start ) || toTime( row.finish ) );
			to = dayOf( toTime( row.finish ) || toTime( row.start ) );

		}

		const origin = dayAt( event.clientX );
		this._drag = { row, track, action, progress, origin, startX: event.clientX, from, to, a: from, b: to, moved: false, statusDay, dayAt };
		track.setPointerCapture( event.pointerId );

		const move = ( e ) => this._onDragMove( e );
		const up = ( e ) => {

			track.removeEventListener( 'pointermove', move );
			track.removeEventListener( 'pointerup', up );
			track.removeEventListener( 'pointercancel', up );
			if ( track.hasPointerCapture( e.pointerId ) ) track.releasePointerCapture( e.pointerId );
			this._onDragEnd( e.type === 'pointerup' );

		};

		track.addEventListener( 'pointermove', move );
		track.addEventListener( 'pointerup', up );
		track.addEventListener( 'pointercancel', up );

	}

	// LINK DRAG — from a bar's out port to another bar. A preview line
	// follows the pointer (mouse or touch); letting go on a task opens
	// the link editor for the new link, anywhere else cancels.
	_startLinkDrag( event, fromId ) {

		const from = this.byId.get( fromId );
		if ( ! from || ! this.range ) return;
		event.preventDefault();
		const svg = this._linkSvg;
		const NS = 'http://www.w3.org/2000/svg';
		const preview = document.createElementNS( NS, 'path' );
		preview.setAttribute( 'class', 'SequenceGantt-linkPreview' );
		svg.append( preview );
		const point = ( e ) => {

			const rect = svg.getBoundingClientRect();
			return { x: e.clientX - rect.left, y: e.clientY - rect.top };

		};

		const origin = point( event );
		this._linkDrag = { fromId };
		const move = ( e ) => {

			const p = point( e );
			preview.setAttribute( 'd', `M${ origin.x },${ origin.y } C${ origin.x + 40 },${ origin.y } ${ p.x - 40 },${ p.y } ${ p.x },${ p.y }` );

		};

		const up = ( e ) => {

			window.removeEventListener( 'pointermove', move );
			window.removeEventListener( 'pointerup', up );
			window.removeEventListener( 'pointercancel', up );
			preview.remove();
			this._linkDrag = null;
			const target = document.elementFromPoint( e.clientX, e.clientY )?.closest( '.bonsai-sheet-body .bonsai-sheet-row' );
			const toId = Number( target?.dataset.id ) || 0;
			const to = this.byId.get( toId );
			if ( ! to || toId === fromId ) {

				if ( to && toId === fromId ) this._status.setValue( 'A task cannot follow itself.' );
				return;

			}

			const label = ( row ) => [ row.identification, row.name ].filter( Boolean ).join( ' ' );
			const existing = ( to.predecessors ?? [] ).find( ( link ) => link.id === fromId );
			if ( existing ) {

				this._openLink( fromId, toId, existing.sequenceType );
				this._status.setValue( 'Those tasks are already linked: edit the link instead.' );
				return;

			}

			this._setActive( toId );
			this.linkDialog.open( {
				create: true,
				fromId,
				toId,
				fromLabel: label( from ),
				toLabel: label( to ),
				sequenceType: 'FINISH_START',
				lagDays: null,
			} );

		};

		window.addEventListener( 'pointermove', move );
		window.addEventListener( 'pointerup', up );
		window.addEventListener( 'pointercancel', up );

	}

	// REVIEW SCRUB — drag on the timeline while the review is active.
	_startReviewScrub( event, track ) {

		const box = track.getBoundingClientRect();
		const range = this.range;
		const seek = ( e ) => {

			const ratio = Math.min( 1, Math.max( 0, ( e.clientX - box.left ) / Math.max( 1, box.width ) ) );
			this.bonsai.run( 'review.seek', { date: isoDay( range.start + ratio * ( range.end - range.start ) ), instant: true } );

		};

		seek( event );
		const move = ( e ) => seek( e );
		const up = () => {

			window.removeEventListener( 'pointermove', move );
			window.removeEventListener( 'pointerup', up );
			window.removeEventListener( 'pointercancel', up );

		};

		window.addEventListener( 'pointermove', move );
		window.addEventListener( 'pointerup', up );
		window.addEventListener( 'pointercancel', up );

	}

	_onDragMove( event ) {

		const drag = this._drag;
		if ( ! drag ) return;
		if ( ! drag.moved && Math.abs( event.clientX - drag.startX ) < 4 ) return;
		if ( ! drag.moved ) {

			drag.moved = true;
			drag.track.classList.add( 'is-dragging' );
			drag.preview = element( 'span', `SequenceGantt-drag${ drag.progress ? ' is-actual' : '' }` );
			drag.label = element( 'span', 'SequenceGantt-dragLabel' );
			drag.track.append( drag.preview, drag.label );

		}

		const day = drag.dayAt( event.clientX );
		const shift = Math.round( ( day - drag.origin ) / DAY );
		let a = drag.from;
		let b = drag.to;
		if ( drag.action === 'move' ) {

			a = addDays( drag.from, shift );
			b = addDays( drag.to, shift );

		} else if ( drag.action === 'start' ) {

			a = Math.min( addDays( drag.from, shift ), drag.to );

		} else if ( drag.action === 'finish' ) {

			b = Math.max( addDays( drag.to, shift ), drag.from );

		} else {

			a = Math.min( drag.origin, day );
			b = Math.max( drag.origin, day );

		}

		// Work cannot have started after the status date.
		if ( drag.progress && a > drag.statusDay ) {

			b = addDays( b, Math.round( ( drag.statusDay - a ) / DAY ) );
			a = drag.statusDay;

		}

		drag.a = a;
		drag.b = b;
		const running = drag.progress && b >= drag.statusDay && ! ( drag.row.actualFinish && drag.action !== 'finish' && drag.action !== 'paint' );
		drag.running = running;

		const range = this.range;
		const pct = ( time ) => ( ( time - range.start ) / ( range.end - range.start ) ) * 100;
		const end = running ? drag.statusDay + DAY : addDays( b, 1 );
		drag.preview.style.left = `${ pct( a ) }%`;
		drag.preview.style.width = `${ Math.max( 0.4, pct( end ) - pct( a ) ) }%`;
		drag.preview.classList.toggle( 'is-running', running );
		const days = Math.round( ( addDays( b, 1 ) - a ) / DAY );
		drag.label.textContent = running
			? `${ dateFormat.format( a ) } → running`
			: `${ dateFormat.format( a ) } → ${ dateFormat.format( b ) }  ·  ${ plural( days, 'day' ) }`;
		drag.label.style.left = `${ pct( a ) }%`;

	}

	async _onDragEnd( commit ) {

		const drag = this._drag;
		this._drag = null;
		if ( ! drag ) return;
		drag.track.classList.remove( 'is-dragging' );
		drag.preview?.remove();
		drag.label?.remove();
		if ( ! commit || ! drag.moved ) return;

		const { row } = drag;
		const label = row.identification || row.name;
		const start = isoDay( drag.a );
		const finish = isoDay( Math.min( drag.b, drag.running ? drag.statusDay : drag.b ) );
		if ( row.id !== this.activeId ) this._setActive( row.id );

		if ( drag.progress ) {

			if ( drag.a === drag.from && drag.b === drag.to && ! drag.running === Boolean( row.actualFinish ) ) return;
			const attributes = { actualStart: start, actualFinish: drag.running ? null : finish, statusDate: this.statusDate };
			const done = drag.running ? `${ label } running since ${ formatDate( start ) }` : `${ label } done ${ formatDate( start ) } → ${ formatDate( finish ) }`;
			this._run( () => this.bonsai.run( 'sequence.recordProgress', { attributes, options: { task: row.id } } ), done );
			return;

		}

		if ( drag.a === drag.from && drag.b === drag.to ) return;
		const task = { task: row.id };
		const time = this.bonsai.run( 'sequence.taskDetails', { options: task } ).result?.time;
		const hasDuration = Boolean( time?.scheduleDuration );
		const steps = [];
		if ( drag.action === 'finish' ) {

			steps.push( { ScheduleFinish: `${ finish }T17:00:00` } );

		} else {

			// A new start keeps the duration; a resize or an undated task
			// then gets its finish back.
			steps.push( { ScheduleStart: `${ start }T09:00:00` } );
			if ( drag.action !== 'move' || ! hasDuration ) steps.push( { ScheduleFinish: `${ finish }T17:00:00` } );

		}

		for ( const attributes of steps ) {

			if ( ! await this._run( () => this.bonsai.run( 'sequence.editTaskTime', { attributes, options: task } ), '' ) ) return;

		}

		const after = this.bonsai.run( 'sequence.taskDetails', { options: task } ).result;
		const kept = after?.time?.scheduleStart?.slice( 0, 10 );
		if ( drag.action !== 'finish' && kept && kept !== start ) {

			const link = after.predecessors[ 0 ];
			const why = link ? `its link to ${ link.identification || link.name } holds it` : 'the schedule holds it';
			this._status.setValue( `${ label } stays on ${ formatDate( kept ) }: ${ why }. Open the task to change its links.` );

		} else {

			this._status.setValue( `${ label }: ${ formatDate( after?.time?.scheduleStart ) } → ${ formatDate( after?.time?.scheduleFinish ) }` );

		}

	}

	// PANES

	_bindPanes() {

		// Up and down together: whichever pane scrolls, the other follows.
		// The table hides its vertical scrollbar and passes the wheel on.
		const follow = ( from, to ) => from.addEventListener( 'scroll', () => {

			if ( to.scrollTop !== from.scrollTop ) to.scrollTop = from.scrollTop;

		}, { passive: true } );
		follow( this._tablePane, this._chartPane );
		follow( this._chartPane, this._tablePane );
		this._tablePane.addEventListener( 'wheel', ( event ) => {

			if ( event.shiftKey || ! event.deltaY || Math.abs( event.deltaX ) > Math.abs( event.deltaY ) ) return;
			event.preventDefault();
			this._chartPane.scrollTop += event.deltaY;

		}, { passive: false } );

		// Ctrl (or Cmd) + wheel zooms the timeline about the pointer.
		this._chartPane.addEventListener( 'wheel', ( event ) => {

			if ( ! event.ctrlKey && ! event.metaKey ) return;
			event.preventDefault();
			const x = event.clientX - this._chartPane.getBoundingClientRect().left;
			this._zoom( event.deltaY < 0 ? 1.2 : 1 / 1.2, x );

		}, { passive: false } );

		// The row under the pointer lights up in both panes.
		this._body.addEventListener( 'pointerover', ( event ) => {

			const id = event.target.closest( '.bonsai-sheet-body .bonsai-sheet-row' )?.dataset.id ?? '';
			if ( id === this._hoverId ) return;
			for ( const node of this._body.querySelectorAll( '.bonsai-sheet-row.is-hover' ) ) node.classList.remove( 'is-hover' );
			this._hoverId = id;
			if ( id ) for ( const node of this._body.querySelectorAll( `[data-id="${ id }"]` ) ) node.classList.add( 'is-hover' );

		} );
		this._body.addEventListener( 'pointerleave', () => {

			this._hoverId = '';
			for ( const node of this._body.querySelectorAll( '.bonsai-sheet-row.is-hover' ) ) node.classList.remove( 'is-hover' );

		} );

		// Redraw the pixel-drawn sequence links whenever the chart can
		// have changed size: window resizes, dock/panel resizes and
		// splitter drags (live, not just on release) all resize the pane.
		if ( typeof ResizeObserver === 'function' ) {

			this._linksObserver = new ResizeObserver( () => this._scheduleRenderLinks() );
			this._linksObserver.observe( this._chartPane );
			this._linksObserver.observe( this._body );

		} else if ( typeof window !== 'undefined' ) {

			window.addEventListener( 'resize', () => this._scheduleRenderLinks() );

		}

		// The splitter: the table pane's width, kept for next time.
		const key = 'bonsai.sequence.tableWidth';
		try {

			const saved = Number( localStorage.getItem( key ) );
			if ( saved > 0 ) this._body.style.setProperty( '--table-width', `${ saved }px` );

		} catch {}

		this._splitter.addEventListener( 'pointerdown', ( event ) => {

			if ( event.button !== 0 ) return;
			event.preventDefault();
			const startX = event.clientX;
			const startWidth = this._tablePane.getBoundingClientRect().width;
			const total = this._body.getBoundingClientRect().width;
			let width = startWidth;
			this._splitter.setPointerCapture( event.pointerId );
			this._splitter.classList.add( 'is-dragging' );
			const move = ( e ) => {

				width = Math.min( total - 120, Math.max( 120, startWidth + e.clientX - startX ) );
				this._body.style.setProperty( '--table-width', `${ Math.round( width ) }px` );

			};

			const up = () => {

				this._splitter.removeEventListener( 'pointermove', move );
				this._splitter.removeEventListener( 'pointerup', up );
				this._splitter.removeEventListener( 'pointercancel', up );
				this._splitter.classList.remove( 'is-dragging' );
				try {

					localStorage.setItem( key, String( Math.round( width ) ) );

				} catch {}

				if ( this.key ) {

					this._renderHeader();
					this._renderLinks();

				}

			};

			this._splitter.addEventListener( 'pointermove', move );
			this._splitter.addEventListener( 'pointerup', up );
			this._splitter.addEventListener( 'pointercancel', up );

		} );

	}

	// Scroll a row into view up and down only: the panes keep where they
	// are sideways.
	_scrollToRow( node ) {

		const pane = this._chartPane;
		const header = this._chartHeader.offsetHeight;
		const top = node.offsetTop;
		const bottom = top + node.offsetHeight;
		if ( top - header < pane.scrollTop ) pane.scrollTop = top - header;
		else if ( bottom > pane.scrollTop + pane.clientHeight ) pane.scrollTop = bottom - pane.clientHeight;

	}

	// Change the timeline scale by `factor`, keeping the day at `x` (pixels
	// from the pane's left edge, its middle by default) where it is.
	_zoom( factor, x = this._chartPane.clientWidth / 2 ) {

		if ( ! this.range ) return;
		const pane = this._chartPane;
		const days = ( this.range.end - this.range.start ) / DAY;
		const fit = pane.clientWidth / days;
		const perDay = Math.min( ZOOM.max, Math.max( Math.min( ZOOM.min, fit ), this._effectivePerDay() * factor ) );
		const at = ( pane.scrollLeft + x ) / Math.max( 1, pane.scrollWidth );
		this.perDay = perDay;
		this._renderHeader();
		this._renderLinks();
		pane.scrollLeft = at * pane.scrollWidth - x;

	}

	_zoomToFit() {

		if ( ! this.range ) return;
		const days = ( this.range.end - this.range.start ) / DAY;
		this.perDay = Math.max( ZOOM.min / 4, this._chartPane.clientWidth / days );
		this._renderHeader();
		this._renderLinks();
		this._chartPane.scrollLeft = 0;

	}

	// Pixels a day as drawn: the scale, or more when the pane is wider.
	_effectivePerDay() {

		if ( ! this.range ) return this.perDay;
		const days = ( this.range.end - this.range.start ) / DAY;
		return Math.max( this.perDay, this._chartPane.clientWidth / days );

	}

	// INTERACTION

	_rowId( event ) {

		return Number( event.target.closest( '.bonsai-sheet-row' )?.dataset.id ) || 0;

	}

	_onClick( event ) {

		const toggle = event.target.closest( '[data-toggle]' );
		if ( toggle ) {

			const id = Number( toggle.dataset.toggle );
			if ( this.collapsed.has( id ) ) this.collapsed.delete( id );
			else this.collapsed.add( id );
			this._render();
			return;

		}

		const open = event.target.closest( '[data-open]' );
		if ( open ) {

			this._setActive( Number( open.dataset.open ) );
			this._openTask();
			return;

		}

		const id = this._rowId( event );
		if ( id && id !== this.activeId ) this._setActive( id, { select: true } );

	}

	// Double-click types into a cell; elsewhere on the row it opens the task.
	_onDoubleClick( event ) {

		if ( event.target.closest( '[data-toggle], [data-open], .bonsai-sheet-input' ) ) return;
		const id = this._rowId( event );
		if ( ! id ) return;
		this._setActive( id );
		const key = event.target.closest( '[data-key]' )?.dataset.key;
		if ( key ) this._editCell( id, key );
		else this._openTask();

	}

	_onKey( event ) {

		const rows = this._visible ?? [];
		if ( ! rows.length ) return;
		const index = rows.findIndex( ( row ) => row.id === this.activeId );
		const row = rows[ index ];
		let handled = true;

		switch ( event.key ) {

			case 'ArrowDown':
				this._setActive( rows[ Math.min( rows.length - 1, index + 1 ) ].id, { select: true } );
				break;
			case 'ArrowUp':
				this._setActive( rows[ Math.max( 0, index - 1 ) ].id, { select: true } );
				break;
			case 'Home':
				this._setActive( rows[ 0 ].id, { select: true } );
				break;
			case 'End':
				this._setActive( rows[ rows.length - 1 ].id, { select: true } );
				break;
			case 'ArrowRight':
				if ( row?.hasChildren && this.collapsed.has( row.id ) ) {

					this.collapsed.delete( row.id );
					this._render();

				} else if ( row?.hasChildren && rows[ index + 1 ] ) {

					this._setActive( rows[ index + 1 ].id, { select: true } );

				}

				break;
			case 'ArrowLeft':
				if ( row?.hasChildren && ! this.collapsed.has( row.id ) && ! this.filter && ! this.criticalOnly ) {

					this.collapsed.add( row.id );
					this._render();

				} else if ( row?.parentId && this.byId.has( row.parentId ) ) {

					this._setActive( row.parentId, { select: true } );

				}

				break;
			case 'Enter':
				this._openTask();
				break;
			case 'F2':
				if ( row ) this._editCell( row.id, 'name' );
				break;
			case 'Insert':
				this._addTask( event.shiftKey ? 'child' : 'sibling' );
				break;
			case 'Delete':
				this._removeTask();
				break;
			case ' ':
				if ( ! this.reviewState.active ) handled = false;
				else this.bonsai.run( 'review.play' );
				break;
			case 'c':
			case 'C':
				if ( ! this.reviewState.active || event.ctrlKey || event.metaKey || event.altKey ) handled = false;
				else this.bonsai.run( 'review.capture' );
				break;
			case 's':
			case 'S':
			case 'f':
			case 'F':
				if ( this.mode !== 'progress' || event.ctrlKey || event.metaKey || event.altKey ) handled = false;
				else this._quickProgress( event.key.toLowerCase() === 's' ? 'start' : 'finish' );
				break;
			default:
				handled = false;

		}

		if ( handled ) {

			event.preventDefault();
			event.stopPropagation();

		}

	}

	_setActive( id, { select = false } = {} ) {

		this.bonsai.run( 'sequence.activate', { options: { task: id } } );
		if ( select ) this._selectActive();

	}

	// scheduleActivated: open another schedule, or show the active task.
	_onActivated() {

		const key = this.key;
		if ( key !== this._loadedKey ) {

			if ( key ) this._open( key );
			return;

		}

		// Another baseline to compare with.
		if ( this.state.baseline !== undefined && this.state.baseline !== this.baselineId ) {

			this._loadBaseline();
			this._derive();

		}

		this._applyActive();

	}

	// Highlight the active task and scroll to it, expanding its parents and
	// dropping a filter that would hide it.
	_applyActive() {

		const id = this.activeId;
		for ( const parent of ancestorIds( this.byId, id ) ) this.collapsed.delete( parent );
		if ( this._view ) {

			this._render();
			return;

		}

		let render = false;
		for ( const parent of ancestorIds( this.byId, id ) ) {

			if ( this.collapsed.delete( parent ) ) render = true;

		}

		if ( id && ( this.filter || this.criticalOnly ) && ! this._visible?.some( ( row ) => row.id === id ) ) {

			this.filter = '';
			this._search.setValue( '' );
			this.criticalOnly = false;
			this._critical.dom.classList.remove( 'is-active' );
			render = true;

		}

		if ( render ) this._render();
		for ( const node of this._body.querySelectorAll( '.bonsai-sheet-row.is-active' ) ) {

			node.classList.remove( 'is-active' );
			node.removeAttribute( 'aria-selected' );

		}

		const nodes = id ? [ ...this._body.querySelectorAll( `[data-id="${ id }"]` ) ] : [];
		for ( const node of nodes ) node.classList.add( 'is-active' );
		if ( nodes.length ) {

			nodes[ 0 ].setAttribute( 'aria-selected', 'true' );
			this._scrollToRow( nodes[ 0 ] );

		}

	}

	async _selectActive( { isolate = false } = {} ) {

		const row = this.byId.get( this.activeId );
		if ( ! row ) return;
		const { modelId } = this._parseKey( this.key );
		const result = await this.bonsai.run( 'sequence.selectTask', { options: { model: modelId, task: row.id, isolate } } );
		if ( row.id !== this.activeId ) return;
		if ( result?.status === 'CANCELLED' ) {

			this._status.setValue( 'The viewer is not ready yet.' );
			return;

		}

		const { ids = [], products = 0 } = result?.result ?? {};
		const label = row.identification || row.name;
		let message = `${ label }: no elements assigned`;
		if ( products && ids.length ) message = `${ label }: ${ plural( products, 'element' ) } ${ isolate ? 'isolated' : 'selected' }`;
		else if ( products ) message = `${ label }: ${ plural( products, 'element' ) } assigned, none drawn in the viewer`;
		this._status.setValue( message );

	}

	async _onPick( pick ) {

		if ( ! this.key ) return;
		const token = this._token;
		const result = pick?.guid ? await this.bonsai.run( 'sequence.productTasks', { pick } ) : null;
		if ( token !== this._token ) return;

		const { scheduleId } = this._parseKey( this.key );
		const tasks = result?.result ? [ ...result.result.outputs, ...result.result.inputs ] : [];
		this.linked = new Set( tasks.filter( ( task ) => task.scheduleId === scheduleId ).map( ( task ) => task.id ) );

		let reveal = false;
		for ( const id of this.linked ) {

			for ( const parent of ancestorIds( this.byId, id ) ) {

				if ( this.collapsed.delete( parent ) ) reveal = true;

			}

		}

		if ( reveal ) this._render();
		for ( const node of this._body.querySelectorAll( '.bonsai-sheet-row' ) ) {

			node.classList.toggle( 'is-linked', this.linked.has( Number( node.dataset.id ) ) );

		}

		if ( this.linked.size && ! this.linked.has( this.activeId ) ) {

			const linked = this._tableRows.querySelector( '.bonsai-sheet-row.is-linked' );
			if ( linked ) this._scrollToRow( linked );

		}

	}

	_expandAll() {

		this.collapsed.clear();
		this._render();

	}

	// AUTHORING

	// Run an authoring operator; report a refusal or an error on the status line.
	async _run( run, done ) {

		let result;
		try {

			result = await run();

		} catch ( error ) {

			result = { status: 'CANCELLED', message: error?.message || String( error ) };

		}

		if ( result?.status === 'CANCELLED' ) {

			this._status.setValue( result.message || 'The change could not be made.' );
			return null;

		}

		if ( done ) this._status.setValue( done );
		return result;

	}

	// Sequence.AddTask places it below or inside the active task and makes
	// it active; the reload that follows shows it, with its name ready to type.
	async _addTask( placement ) {

		if ( ! this.key ) return;
		if ( placement === 'child' && ! this.activeId ) {

			this._status.setValue( 'Choose the task to add a subtask to.' );
			return;

		}

		const result = await this._run( () => this.bonsai.run( 'sequence.addTask', { options: { placement, name: 'New task' } } ), 'Task added: type its name' );
		if ( result?.result ) this._resumeEdit = { id: result.result, key: 'name' };
		this._resume();

	}

	async _removeTask() {

		const row = this.byId.get( this.activeId );
		if ( ! row ) {

			this._status.setValue( 'Choose the task to delete.' );
			return;

		}

		if ( ! await confirmTaskRemoval( row ) ) return;
		this._run( () => this.bonsai.run( 'sequence.removeTask', { options: { task: row.id } } ), `Deleted ${ row.identification || row.name }` );

	}

	_openTask() {

		if ( ! this.activeId ) {

			this._status.setValue( 'Choose a task first.' );
			return;

		}

		this.taskDialog.open( this.activeId );

	}

	_addSchedule() {

		if ( ! this.bonsai.models.list().some( ( entry ) => entry.file ) ) {

			this._status.setValue( 'Open an IFC model first.' );
			return;

		}

		this.scheduleDialog.open( null );

	}

	_editSchedule() {

		const schedule = this.schedules.find( ( entry ) => this._keyOf( entry ) === this.key );
		if ( schedule ) this.scheduleDialog.open( schedule );
		else this._addSchedule();

	}

	// IN-PLACE EDITING

	_editCell( id, key ) {

		const row = this.byId.get( id );
		const node = this._body.querySelector( `[data-id="${ id }"]` );
		let cell = node?.querySelector( `[data-key="${ key }"]` );
		if ( ! row || ! cell ) return;
		if ( key === 'name' ) cell = cell.querySelector( '.bonsai-sheet-label' );

		// An extra schema column ('task:Priority', 'time:TotalFloat', …):
		// its raw scalar, edited generically by its schema primitive.
		const column = this._extraColumns.find( ( entry ) => entry.key === key );
		if ( column ) {

			const raw = ( column.source === 'task' ? row.taskAttrs : row.timeAttrs )?.[ column.def.name ];
			const isDate = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test( raw );
			editCell( cell, {
				value: isDate ? raw.slice( 0, 10 ) : raw ?? '',
				type: isDate ? 'date' : ( column.def.primitive === 'integer' || column.def.primitive === 'float' ) ? 'number' : 'text',
				placeholder: column.def.name,
				onCommit: ( text, move ) => this._commitCell( row, key, text.trim(), move ),
				onMove: () => {},
			} );
			return;

		}

		const details = [ 'start', 'finish', 'duration' ].includes( key ) ? this.bonsai.run( 'sequence.taskDetails', { options: { task: id } } ).result : null;
		const values = {
			identification: row.identification,
			name: row.name,
			start: details?.time?.scheduleStart?.slice( 0, 10 ) ?? '',
			finish: details?.time?.scheduleFinish?.slice( 0, 10 ) ?? '',
			duration: durationDays( details?.time?.scheduleDuration ),
			actualStart: row.actualStart?.slice( 0, 10 ) ?? '',
			actualFinish: row.actualFinish?.slice( 0, 10 ) ?? '',
			completion: row.completion === null ? '' : String( Math.round( row.completion * 100 ) ),
		};
		const types = { start: 'date', finish: 'date', duration: 'number', actualStart: 'date', actualFinish: 'date', completion: 'number' };
		const placeholders = { identification: 'Code', name: 'Task name', duration: 'Days', completion: '%' };

		editCell( cell, {
			value: values[ key ],
			type: types[ key ] ?? 'text',
			placeholder: placeholders[ key ] ?? '',
			onCommit: ( text, move ) => this._commitCell( row, key, text.trim(), move ),
			onMove: ( move ) => this._moveEdit( row.id, key, move ),
		} );

	}

	// The next editable cell of the row, wrapping to the next row.
	_moveEdit( id, key, move ) {

		const rows = this._visible ?? [];
		let index = rows.findIndex( ( row ) => row.id === id );
		const editable = EDITABLE[ this.mode ];
		let column = editable.indexOf( key );
		if ( column < 0 ) return;
		while ( index >= 0 && index < rows.length ) {

			column += move;
			if ( column >= editable.length ) {

				column = 0;
				index ++;

			} else if ( column < 0 ) {

				column = editable.length - 1;
				index --;

			}

			const row = rows[ index ];
			if ( ! row ) return;
			const cell = this._body.querySelector( `[data-id="${ row.id }"] [data-key="${ editable[ column ] }"]` );
			if ( cell ) {

				if ( row.id !== this.activeId ) this._setActive( row.id );
				this._editCell( row.id, editable[ column ] );
				return;

			}

		}

	}

	// After the reload a change causes, carry on where the edit left off.
	_resume() {

		const next = this._resumeEdit;
		if ( ! next || ! this.byId.has( next.id ) ) return;
		if ( ! this._body.querySelector( `[data-id="${ next.id }"]` ) ) return;
		this._resumeEdit = null;
		if ( next.move ) this._moveEdit( next.id, next.key, next.move );
		else this._editCell( next.id, next.key );

	}

	async _commitCell( row, key, text, move ) {

		const task = { task: row.id };
		let run;
		// An extra schema column: parse by the attribute's primitive from
		// the schema, then write it by its schema name — IfcTask straight
		// to the task, IfcTaskTime through its task time.
		const column = this._extraColumns.find( ( entry ) => entry.key === key );
		if ( column ) {

			const { def, source } = column;
			let value = null;
			if ( text ) {

				if ( def.primitive === 'integer' || def.primitive === 'float' ) {

					value = Number( text );
					if ( ! Number.isFinite( value ) ) {

						this._status.setValue( `${ def.name } is a number.` );
						return;

					}

					if ( def.primitive === 'integer' ) value = Math.round( value );

				} else if ( def.primitive === 'boolean' ) {

					if ( /^(true|yes|1)$/i.test( text ) ) value = true;
					else if ( /^(false|no|0)$/i.test( text ) ) value = false;
					else {

						this._status.setValue( `${ def.name } is Yes or No.` );
						return;

					}

				} else if ( def.primitive === 'enum' && def.enumItems.length ) {

					value = def.enumItems.find( ( item ) => item.toLowerCase() === text.toLowerCase() );
					if ( ! value ) {

						this._status.setValue( `${ def.name } is one of: ${ def.enumItems.join( ', ' ) }.` );
						return;

					}

				} else {

					value = text;
					const raw = ( source === 'task' ? row.taskAttrs : row.timeAttrs )?.[ def.name ];
					if ( typeof raw === 'string' && raw.includes( 'T' ) && /^\d{4}-\d{2}-\d{2}$/.test( text ) ) value = `${ text }T09:00:00`;

				}

			}

			run = source === 'task'
				? () => this.bonsai.run( 'sequence.editTask', { attributes: { [ def.name ]: value }, options: task } )
				: () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { [ def.name ]: value }, options: task } );

		} else if ( key === 'identification' ) run = () => this.bonsai.run( 'sequence.editTask', { attributes: { Identification: text || null }, options: task } );
		else if ( key === 'name' ) run = () => this.bonsai.run( 'sequence.editTask', { attributes: { Name: text || 'Unnamed' }, options: task } );
		else if ( key === 'start' && text ) run = () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: `${ text }T09:00:00` }, options: task } );
		else if ( key === 'finish' && text ) run = () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleFinish: `${ text }T17:00:00` }, options: task } );
		else if ( key === 'duration' && text ) {

			const days = Math.round( Number( text ) );
			if ( ! Number.isFinite( days ) || days < 1 ) {

				this._status.setValue( 'Working days must be a whole number of 1 or more.' );
				return;

			}

			run = () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleDuration: `P${ days }D` }, options: task } );

		} else if ( key === 'actualStart' || key === 'actualFinish' ) {

			// Clearing an actual date is allowed here: it was a mistake.
			run = () => this.bonsai.run( 'sequence.recordProgress', { attributes: { [ key ]: text || null, statusDate: this.statusDate }, options: task } );

		} else if ( key === 'completion' && text ) {

			const percent = Number( text.replace( '%', '' ) );
			if ( ! Number.isFinite( percent ) || percent < 0 || percent > 100 ) {

				this._status.setValue( '% complete is a number from 0 to 100.' );
				return;

			}

			run = () => this.bonsai.run( 'sequence.recordProgress', { attributes: { completion: percent / 100, statusDate: this.statusDate }, options: task } );

		}

		if ( ! run ) {

			// Clearing a date is done from the task dialog.
			if ( move ) this._moveEdit( row.id, key, move );
			return;

		}

		if ( move ) this._resumeEdit = { id: row.id, key, move };
		const result = await this._run( run, '' );
		if ( ! result ) {

			this._resumeEdit = null;
			return;

		}

		// A link can hold a date where it is: say so rather than ignore the edit.
		if ( key === 'start' || key === 'finish' ) {

			const task = this.bonsai.run( 'sequence.taskDetails', { options: { task: row.id } } ).result;
			const kept = key === 'start' ? task?.time?.scheduleStart : task?.time?.scheduleFinish;
			if ( kept && kept.slice( 0, 10 ) !== text ) {

				const link = task.predecessors[ 0 ];
				const why = link ? ` its link to ${ link.identification || link.name } holds it` : ' the schedule holds it';
				this._status.setValue( `The ${ key } stays ${ formatDate( kept ) }:${ why }. Open the task to change its links.` );

			}

		}

	}

	_collapseAll() {

		this.collapsed = new Set( this.rows.filter( ( row ) => row.hasChildren ).map( ( row ) => row.id ) );
		this._render();
		const row = this.byId.get( this.activeId );
		if ( row?.parentId ) this.bonsai.run( 'sequence.activate', { options: { task: [ row.id, ...ancestorIds( this.byId, row.id ) ].pop() } } );

	}

}

// The tasks that build or use the selected element.
class SequenceTasksPanelUI extends Panel {

	static id = 'sequence-tasks';

	static spec = {
		group: 'sequence',
		position: 'right',
		id: 'sequence-tasks-panel',
		label: 'Tasks',
		icon: 'event_note',
		title: 'Element Tasks',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.workspacePanel = null;
		this._token = 0;

		this._card = new SummaryCard( { icon: 'deployed_code' } );
		this._outputs = new StackPanel( { isVertical: true } ).addClass( 'SequenceTasks-list' );
		this._inputs = new StackPanel( { isVertical: true } ).addClass( 'SequenceTasks-list' );
		this._outputsTitle = new Text( 'Built by' ).addClass( 'SequenceTasks-title' );
		this._inputsTitle = new Text( 'Used by' ).addClass( 'SequenceTasks-title' );

		this.root = new StackPanel( { isVertical: true } )
			.addClass( 'SequenceTasks' )
			.gap( '10px' )
			.add( this._card, this._outputsTitle, this._outputs, this._inputsTitle, this._inputs );

		this.listen( 'objectPicked', () => this._refresh() );
		this.listen( 'liveIfcReady', () => this._refresh() );
		this.listen( 'modelCleared', () => this._refresh() );
		this._refresh();

	}

	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;

	}

	async _refresh() {

		const token = ++ this._token;
		const pick = this.bonsai.state.get().session.active;
		const result = pick?.guid ? await this.bonsai.run( 'sequence.productTasks', { pick } ) : null;
		if ( token !== this._token ) return;

		const { outputs = [], inputs = [] } = result?.result ?? {};
		const row = this._pickedRow( pick );
		this._card
			.setTitle( row?.name || row?.type || ( pick?.guid ? 'Element' : 'No element selected' ) )
			.setSubtitle( pick?.guid
				? `${ row?.type ? `${ row.type }  ·  ` : '' }${ plural( outputs.length + inputs.length, 'task' ) }`
				: 'Select an element to see when it is built.' );

		this._fill( this._outputs, this._outputsTitle, outputs, pick, 'No task builds this element.' );
		this._fill( this._inputs, this._inputsTitle, inputs, pick, 'No task uses this element.' );

	}

	_pickedRow( pick ) {

		if ( ! pick?.objectId ) return null;
		try {

			return this.bonsai.viewer.api?.getSelectedObjects().find( ( row ) => row.objectId === pick.objectId ) ?? null;

		} catch {

			return null;

		}

	}

	_fill( list, title, tasks, pick, emptyText ) {

		list.clear();
		title.setHidden( ! pick?.guid );
		list.setHidden( ! pick?.guid );
		if ( ! pick?.guid ) return;

		if ( ! tasks.length ) {

			list.add( new Text( emptyText ).addClass( 'SequenceTasks-empty' ) );
			return;

		}

		for ( const task of tasks ) {

			const item = new Container().addClass( 'SequenceTasks-item' );
			item.dom.tabIndex = 0;
			item.dom.setAttribute( 'role', 'button' );
			item.dom.title = 'Show in the work schedule';
			item.dom.append(
				element( 'span', 'SequenceTasks-name', [ task.identification, task.name ].filter( Boolean ).join( '  ' ) ),
				element( 'span', 'SequenceTasks-schedule', task.schedule ),
			);
			const open = () => this.bonsai.run( 'sequence.activate', { options: { model: pick.sourceId, schedule: task.scheduleId, task: task.id, show: true } } );
			item.onClick( open );
			item.dom.addEventListener( 'keydown', ( event ) => {

				if ( event.key !== 'Enter' && event.key !== ' ' ) return;
				event.preventDefault();
				event.stopPropagation();
				open();

			} );
			list.add( item );

		}

	}

}

export default [ SequencePanelUI, SequenceTasksPanelUI ];

export { windows } from '../shared/plan-window.js';
