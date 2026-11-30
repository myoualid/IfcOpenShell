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

import {
	editCell,
	element,
	iconButton,
	plural,
	setButtonLabel,
	setDropdown,
	textButton,
} from '../shared/sheet.js';
import { renderCost } from '../shared/review-sheet.js';
import { ancestorIds } from '../shared/tree-rows.js';
import { confirmItemRemoval, CostItemDialog, CostScheduleDialog, itemLabel } from './dialogs.js';
import { Panel } from '../../src/shell/panel.js';

// Large schedules open with their top two levels expanded.
const EXPAND_ALL_LIMIT = 300;

const COLUMNS = [
	{ key: 'identification', label: 'Code', className: 'is-code' },
	{ key: 'name', label: 'Description', className: 'is-name' },
	{ key: 'quantity', label: 'Qty', className: 'is-number' },
	{ key: 'unitSymbol', label: 'Unit', className: 'is-unit' },
	{ key: 'appliedValue', label: 'Rate', className: 'is-number' },
	{ key: 'totalCost', label: 'Total', className: 'is-number is-total' },
	{ key: 'share', label: 'Share', className: 'is-share' },
];

const quantityFormat = new Intl.NumberFormat( undefined, { maximumFractionDigits: 3 } );
const percentFormat = new Intl.NumberFormat( undefined, { style: 'percent', maximumFractionDigits: 1 } );

// Money in the project currency when it is an ISO 4217 code, else as a
// plain number with the code after it.
function moneyFormat( currency ) {

	try {

		if ( currency ) {

			const format = new Intl.NumberFormat( undefined, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 } );
			return ( value ) => format.format( value );

		}

	} catch { /* not an ISO code, such as a user-defined currency */ }

	const format = new Intl.NumberFormat( undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 } );
	return currency ? ( value ) => `${ format.format( value ) } ${ currency }` : ( value ) => format.format( value );

}

function isPriced( row ) {

	return row.values.length > 0;

}

function csvCell( value ) {

	const cell = value == null ? '' : String( value );
	return /[",\n\r]/.test( cell ) ? `"${ cell.replace( /"/g, '""' ) }"` : cell;

}

// The active model, cost schedule and cost item (STEP ids). Panels read
// it; only cost.* commands change it.
function costState( bonsai ) {

	return bonsai.plugins.runtime( 'cost' );

}

// The cells that can be edited in place, in Tab order.
const EDITABLE = [ 'identification', 'name', 'quantity', 'rate' ];

const HINT = 'Double-click a cell to type in it  ·  Enter opens the item  ·  Insert adds an item';

class CostPanelUI extends Panel {

	static id = 'cost';

	static spec = {
		group: 'cost',
		window: 'plan',
		tab: 'cost',
		id: 'cost-panel',
		label: '5D',
		icon: 'payments',
		title: 'Cost Schedule',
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
		this.unpricedOnly = false;
		this.sort = { key: '', descending: false };
		this.grandTotal = 0;
		this.money = moneyFormat( '' );
		this._token = 0;
		this._resumeEdit = null;

		const onSaved = ( message ) => this._status.setValue( message );
		this.itemDialog = new CostItemDialog( { bonsai: this.bonsai, onSaved } );
		this.scheduleDialog = new CostScheduleDialog( { bonsai: this.bonsai, onSaved } );

		this._build();

		this.listen( 'liveIfcReady', () => this.refresh() );
		this.listen( 'modelCleared', () => this.refresh() );
		this.listen( 'objectPicked', ( pick ) => this._onPick( pick ) );
		this.listen( 'scheduleChanged', ( change ) => {

			if ( change?.module === 'cost' ) this.refresh();

		} );
		this.listen( 'scheduleActivated', ( change ) => {

			if ( change?.module !== 'cost' ) return;
			if ( change.show ) this.shell?.panels.toggle( CostPanelUI.spec.id, true );
			this._onActivated();

		} );
		this.refresh();

	}

	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;

	}

	// STATE — read from the cost runtime (.model, .schedule, .item).

	get state() {

		return costState( this.bonsai );

	}

	get key() {

		const { model, schedule } = this.state;
		return schedule ? `${ model }:${ schedule }` : '';

	}

	get activeId() {

		return this.state.item || 0;

	}

	// UI

	_build() {

		this._schedule = new InputDropdown().addClass( 'PlanReview-select' );
		this._schedule.dom.setAttribute( 'aria-label', 'Cost schedule' );
		this._schedule.onChange( () => {

			const { modelId, scheduleId } = this._parseKey( this._schedule.getValue() );
			this.bonsai.run( 'cost.activate', { options: { model: modelId, schedule: scheduleId, item: 0 } } );

		} );

		this._search = new InputSearch( 'Filter items', ( value ) => {

			this.filter = value.trim().toLowerCase();
			this._render();

		} ).addClass( 'PlanReview-search' );

		this._unpriced = iconButton( 'money_off', 'Unpriced items only', () => {

			this.unpricedOnly = ! this.unpricedOnly;
			this._unpriced.dom.classList.toggle( 'is-active', this.unpricedOnly );
			this._render();

		} );

		const divider = () => new Text( '' ).addClass( 'bonsai-sheet-divider' );
		this._editing = [
			textButton( 'Item', 'add', () => this._addItem( 'sibling' ), { title: 'Add an item below the active one (Insert)' } ),
			textButton( 'Nested', 'subdirectory_arrow_right', () => this._addItem( 'child' ), { title: 'Add an item inside the active one' } ),
			textButton( 'Open', 'edit_note', () => this._openItem(), { title: 'Everything about the active item: quantities, rates, elements (Enter)' } ),
			iconButton( 'delete', 'Delete the active item (Delete)', () => this._removeItem() ),
		];

		const toolbar = new StackPanel( { isVertical: false } )
			.addClass( 'bonsai-sheet-toolbar PlanReview-tools' )
			.add(
				this._schedule,
				iconButton( 'edit', 'Rename, change or delete this cost schedule', () => this._editSchedule() ),
				iconButton( 'request_quote', 'New cost schedule', () => this._addSchedule() ),
				divider(),
				...this._editing,
				divider(),
				this._search,
				iconButton( 'unfold_more', 'Expand all', () => this._expandAll() ),
				iconButton( 'unfold_less', 'Collapse all', () => this._collapseAll() ),
				this._unpriced,
				divider(),
				iconButton( 'center_focus_strong', 'Show only what the active item prices', () => this._selectActive( { isolate: true } ) ),
				iconButton( 'visibility', 'Show everything again', () => this.bonsai.run( 'viewer.showAll' ) ),
				iconButton( 'download', 'Export the schedule as CSV (opens in Excel)', () => this._exportCsv() ),
				iconButton( 'refresh', 'Reload schedules from the model', () => this.refresh() ),
			);

		this._summary = new Text( '' ).addClass( 'bonsai-sheet-summary' );
		this._status = new Text( '' ).addClass( 'bonsai-sheet-status' );
		this._hint = new Text( HINT ).addClass( 'bonsai-sheet-hint' );

		this._header = element( 'div', 'bonsai-sheet-row bonsai-sheet-header CostSheet-row' );
		this._header.addEventListener( 'click', ( event ) => this._onSort( event ) );
		this._body = element( 'div', 'bonsai-sheet-body' );
		this._body.tabIndex = 0;
		this._body.setAttribute( 'role', 'tree' );
		this._body.setAttribute( 'aria-label', 'Cost items' );
		this._empty = element( 'div', 'bonsai-sheet-empty' );
		this._emptyText = element( 'p', 'bonsai-sheet-empty-text' );
		this._emptyAction = textButton( '', 'add', () => this._emptyRun?.() );
		this._emptyAction.addClass( 'primary' );
		this._empty.append( element( 'span', 'bonsai-sheet-empty-icon material-symbols-outlined', 'payments' ), this._emptyText, this._emptyAction.dom );

		this._grid = new Container().addClass( 'bonsai-sheet-grid CostSheet' );
		this._grid.dom.append( this._header, this._body, this._empty );

		this._body.addEventListener( 'click', ( event ) => this._onClick( event ) );
		this._body.addEventListener( 'dblclick', ( event ) => this._onDoubleClick( event ) );
		this._body.addEventListener( 'keydown', ( event ) => this._onKey( event ) );

		this._view = element( 'div', 'cp-review-sheet-host' );
		toolbar.dom.hidden = true;
		this.root = new StackPanel( { isVertical: true } )
			.addClass( 'bonsai-sheet' );
		this.root.dom.append( toolbar.dom, this._view );

	}

	// The empty sheet says why, and offers the next step when there is one.
	_setEmpty( message, action = null ) {

		this._emptyText.textContent = message;
		this._emptyAction.setHidden( ! action );
		if ( action ) setButtonLabel( this._emptyAction, action.label );
		this._emptyRun = action?.run ?? null;
		this._empty.hidden = false;

	}

	// Item buttons work only on an open schedule.
	_setAuthoring( enabled ) {

		for ( const control of this._editing ) control.dom.classList.toggle( 'is-disabled', ! enabled );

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

			const result = await this.bonsai.run( 'cost.schedules' );
			schedules = result?.result ?? [];

		} catch ( error ) {

			failure = error?.message || String( error );

		}

		if ( token !== this._token ) return;
		this.schedules = schedules;

		const several = new Set( schedules.map( ( schedule ) => schedule.modelId ) ).size > 1;
		setDropdown( this._schedule, schedules.map( ( schedule ) => ( {
			value: this._keyOf( schedule ),
			label: `${ schedule.name }${ schedule.predefinedType ? ` (${ schedule.predefinedType.toLowerCase() })` : '' }${ several ? ` — ${ schedule.modelName }` : '' }`,
		} ) ), this.key );

		if ( failure || ! schedules.length ) {

			const hasFile = this.bonsai.models.list().some( ( entry ) => entry.file );
			if ( failure ) this._clear( `The cost schedules could not be read: ${ failure }` );
			else if ( hasFile ) this._clear( 'This model has no cost schedule yet. Start one, then add items, quantities and rates as you would on a bill.', { label: 'Start a cost schedule', run: () => this._addSchedule() } );
			else this._clear( 'Open an IFC model to price it.' );
			if ( this.state.schedule ) this.bonsai.run( 'cost.activate', { options: { schedule: 0, item: 0 } } );
			return;

		}

		// Reload the active schedule, or make the first one active.
		if ( schedules.some( ( schedule ) => this._keyOf( schedule ) === this.key ) ) await this._open( this.key );
		else this.bonsai.run( 'cost.activate', { options: { model: schedules[ 0 ].modelId, schedule: schedules[ 0 ].id, item: 0 } } );

	}

	// Load a schedule's rows. Reopening the loaded schedule keeps what is
	// collapsed; the active item stays if it is still there.
	async _open( key ) {

		const token = ++ this._token;
		const keepState = key === this._loadedKey;
		const { modelId, scheduleId } = this._parseKey( key );
		let rows;
		try {

			const result = await this.bonsai.run( 'cost.items', { options: { model: modelId, schedule: scheduleId } } );
			rows = result?.result ?? [];

		} catch ( error ) {

			if ( token === this._token ) this._clear( `Cost items could not be read: ${ error?.message || error }` );
			return;

		}

		if ( token !== this._token ) return;

		this._loadedKey = key;
		this._schedule.setValue( key );
		this.rows = rows;
		this.byId = new Map( rows.map( ( row ) => [ row.id, row ] ) );
		const schedule = this.schedules.find( ( entry ) => this._keyOf( entry ) === key );
		this.money = moneyFormat( schedule?.currency ?? '' );
		this.grandTotal = rows.filter( ( row ) => ! row.parentId ).reduce( ( sum, row ) => sum + row.totalCost, 0 );
		if ( ! keepState ) {

			this.collapsed = new Set( rows.length > EXPAND_ALL_LIMIT
				? rows.filter( ( row ) => row.hasChildren && row.depth >= 1 ).map( ( row ) => row.id )
				: [] );
			this.linked.clear();
			this._status.setValue( '' );

		}

		this._summarise( schedule );
		this._render();
		// An item that is gone stops being active; otherwise show the active one.
		if ( this.activeId && ! this.byId.has( this.activeId ) ) this.bonsai.run( 'cost.activate', { options: { item: 0 } } );
		else this._applyActive();

	}

	_clear( message, action = null ) {

		this._loadedKey = '';
		this.rows = [];
		this.byId = new Map();
		this.linked.clear();
		this.grandTotal = 0;
		this._summary.setValue( '' );
		this._status.setValue( '' );
		this._header.replaceChildren();
		this._body.replaceChildren();
		this._view?.replaceChildren( element( 'p', 'cp-rv-empty', message ) );
		this._setEmpty( message, action );
		this._setAuthoring( false );

	}

	_summarise( schedule ) {

		const leaves = this.rows.filter( ( row ) => ! row.hasChildren );
		const unpriced = leaves.filter( ( row ) => ! isPriced( row ) ).length;
		const linked = this.rows.filter( ( row ) => row.productCount > 0 ).length;
		const parts = [
			`Total ${ this.money( this.grandTotal ) }`,
			plural( this.rows.length, 'item' ),
		];
		if ( unpriced ) parts.push( `${ unpriced } unpriced` );
		parts.push( `${ linked } linked to elements` );
		if ( schedule?.predefinedType ) parts.push( schedule.predefinedType.toLowerCase() );
		this._summary.setValue( parts.join( '  ·  ' ) );

	}

	// Rows in tree order, with each item's children sorted by the chosen column.
	_ordered() {

		const { key, descending } = this.sort;
		if ( ! key ) return this.rows;

		const children = new Map();
		for ( const row of this.rows ) {

			if ( ! children.has( row.parentId ) ) children.set( row.parentId, [] );
			children.get( row.parentId ).push( row );

		}

		const value = ( row ) => ( key === 'share' ? row.totalCost : row[ key ] );
		const compare = ( a, b ) => {

			const x = value( a );
			const y = value( b );
			if ( x == null && y == null ) return 0;
			if ( x == null ) return 1;
			if ( y == null ) return - 1;
			const order = typeof x === 'number' && typeof y === 'number'
				? x - y
				: String( x ).localeCompare( String( y ), undefined, { numeric: true, sensitivity: 'base' } );
			return descending ? - order : order;

		};

		const result = [];
		const walk = ( parentId ) => {

			for ( const row of [ ...( children.get( parentId ) ?? [] ) ].sort( compare ) ) {

				result.push( row );
				walk( row.id );

			}

		};

		walk( 0 );
		return result;

	}

	// RENDER

	_render() {

		if ( ! this.key ) return;
		if ( this._view ) {

			renderCost( this._view, {
				rows: this.rows,
				collapsed: this.collapsed,
				activeId: this.activeId,
				filter: this.filter,
				money: this.money,
				onToggle: ( id ) => {

					if ( this.collapsed.has( id ) ) this.collapsed.delete( id );
					else this.collapsed.add( id );
					this._render();

				},
				onSelect: ( id ) => this.bonsai.run( 'cost.activate', { options: { item: id } } ),
			} );
			return;

		}

	}

	_renderHeader() {

		const { key, descending } = this.sort;
		this._header.replaceChildren( ...COLUMNS.map( ( column ) => {

			const cell = element( 'span', `bonsai-sheet-cell ${ column.className } is-sortable`, column.label );
			cell.dataset.sort = column.key;
			cell.title = column.key === 'identification' ? 'Sort by code (click again for model order)' : `Sort by ${ column.label.toLowerCase() }`;
			if ( key === column.key ) {

				cell.classList.add( 'is-sorted' );
				cell.append( element( 'span', 'CostSheet-arrow material-symbols-outlined', descending ? 'arrow_downward' : 'arrow_upward' ) );

			}

			return cell;

		} ) );

	}

	_renderRow( row, filtered ) {

		const node = element( 'div', 'bonsai-sheet-row CostSheet-row' );
		node.dataset.id = row.id;
		node.setAttribute( 'role', 'treeitem' );
		node.setAttribute( 'aria-level', String( row.depth + 1 ) );
		node.classList.toggle( 'is-summary', row.hasChildren );
		node.classList.toggle( 'is-active', row.id === this.activeId );
		node.classList.toggle( 'is-linked', this.linked.has( row.id ) );
		node.classList.toggle( 'is-unpriced', ! row.hasChildren && ! isPriced( row ) );
		if ( row.id === this.activeId ) node.setAttribute( 'aria-selected', 'true' );

		const name = element( 'span', 'bonsai-sheet-cell is-name' );
		name.style.setProperty( '--depth', row.depth );
		if ( row.hasChildren ) {

			const open = filtered || ! this.collapsed.has( row.id );
			const toggle = element( 'span', 'bonsai-sheet-toggle material-symbols-outlined', open ? 'expand_more' : 'chevron_right' );
			toggle.dataset.toggle = row.id;
			node.setAttribute( 'aria-expanded', String( open ) );
			name.append( toggle );

		} else {

			name.append( element( 'span', 'bonsai-sheet-toggle' ) );

		}

		name.append( element( 'span', 'bonsai-sheet-label', row.name ) );
		if ( row.productCount ) name.append( element( 'span', 'CostSheet-linked material-symbols-outlined', 'deployed_code' ) );
		if ( row.rateItem ) name.append( element( 'span', 'CostSheet-rate material-symbols-outlined', 'link' ) );
		const open = element( 'span', 'bonsai-sheet-open material-symbols-outlined', 'open_in_new' );
		open.dataset.open = row.id;
		open.title = 'Open the item';
		name.append( open );
		name.dataset.key = 'name';

		const priced = isPriced( row );
		const rate = element( 'span', 'bonsai-sheet-cell is-number', priced ? this.money( row.appliedValue ) : '—' );
		rate.dataset.key = 'rate';
		const total = element( 'span', 'bonsai-sheet-cell is-number is-total', priced ? this.money( row.totalCost ) : '—' );
		const share = element( 'span', 'bonsai-sheet-cell is-share' );
		if ( priced && this.grandTotal > 0 ) {

			const ratio = row.totalCost / this.grandTotal;
			const bar = element( 'span', 'CostSheet-bar' );
			bar.style.width = `${ Math.max( 0, Math.min( 100, ratio * 100 ) ) }%`;
			share.append( bar, element( 'span', 'CostSheet-percent', percentFormat.format( ratio ) ) );

		}

		const code = element( 'span', 'bonsai-sheet-cell is-code', row.identification );
		code.dataset.key = 'identification';
		const quantity = element( 'span', 'bonsai-sheet-cell is-number', row.quantity == null ? '' : quantityFormat.format( row.quantity ) );
		quantity.dataset.key = 'quantity';

		node.append(
			code,
			name,
			quantity,
			element( 'span', 'bonsai-sheet-cell is-unit', row.quantity == null ? '' : row.unitSymbol ),
			rate,
			total,
			share,
		);

		node.title = this._describe( row );
		return node;

	}

	_describe( row ) {

		const lines = [ [ row.identification, row.name ].filter( Boolean ).join( ' ' ) ];
		for ( const value of row.values ) {

			const label = value.name || ( value.category === '*' ? 'Sum' : value.category ) || 'Value';
			lines.push( `${ label }: ${ this.money( value.applied ) } = ${ value.formula }` );

		}

		if ( row.rateItem ) lines.push( `Rate from ${ [ row.rateItem.identification, row.rateItem.name ].filter( Boolean ).join( ' ' ) }` );
		if ( isPriced( row ) ) {

			const quantity = row.quantity ?? 1;
			const basis = row.unitBasis ? ` / ${ quantityFormat.format( row.unitBasis ) }` : '';
			lines.push( `${ quantityFormat.format( quantity ) }${ row.quantity == null ? '' : ` ${ row.unitSymbol }` } × ${ this.money( row.appliedValue ) }${ basis } = ${ this.money( row.totalCost ) }` );

		} else if ( ! row.hasChildren ) {

			lines.push( 'Unpriced: no cost value' );

		}

		lines.push( row.productCount ? plural( row.productCount, 'element' ) + ' assigned' : 'No elements assigned' );
		return lines.join( '\n' );

	}

	// INTERACTION

	_rowId( event ) {

		return Number( event.target.closest( '.bonsai-sheet-row' )?.dataset.id ) || 0;

	}

	_onSort( event ) {

		const key = event.target.closest( '[data-sort]' )?.dataset.sort;
		if ( ! key ) return;
		const numeric = [ 'quantity', 'appliedValue', 'totalCost', 'share' ].includes( key );
		if ( this.sort.key !== key ) this.sort = { key, descending: numeric };
		else if ( this.sort.descending === numeric ) this.sort = { key, descending: ! numeric };
		else this.sort = { key: '', descending: false };
		this._render();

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
			this._openItem();
			return;

		}

		const id = this._rowId( event );
		if ( id && id !== this.activeId ) this._setActive( id, { select: true } );

	}

	// Double-click types into a cell; elsewhere on the row it opens the item.
	_onDoubleClick( event ) {

		if ( event.target.closest( '[data-toggle], [data-open], .bonsai-sheet-input' ) ) return;
		const id = this._rowId( event );
		if ( ! id ) return;
		this._setActive( id );
		const key = event.target.closest( '[data-key]' )?.dataset.key;
		if ( key ) this._editCell( id, key );
		else this._openItem();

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
				if ( row?.hasChildren && ! this.collapsed.has( row.id ) && ! this.filter && ! this.unpricedOnly ) {

					this.collapsed.add( row.id );
					this._render();

				} else if ( row?.parentId && this.byId.has( row.parentId ) ) {

					this._setActive( row.parentId, { select: true } );

				}

				break;
			case 'Enter':
				this._openItem();
				break;
			case 'F2':
				if ( row ) this._editCell( row.id, 'name' );
				break;
			case 'Insert':
				this._addItem( event.shiftKey ? 'child' : 'sibling' );
				break;
			case 'Delete':
				this._removeItem();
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

		this.bonsai.run( 'cost.activate', { options: { item: id } } );
		if ( select ) this._selectActive();

	}

	// scheduleActivated: open another schedule, or show the active item.
	_onActivated() {

		const key = this.key;
		if ( key !== this._loadedKey ) {

			if ( key ) this._open( key );
			return;

		}

		this._applyActive();

	}

	// Highlight the active item and scroll to it, expanding its parents and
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

		if ( id && ( this.filter || this.unpricedOnly ) && ! this._visible?.some( ( row ) => row.id === id ) ) {

			this.filter = '';
			this._search.setValue( '' );
			this.unpricedOnly = false;
			this._unpriced.dom.classList.remove( 'is-active' );
			render = true;

		}

		if ( render ) this._render();
		for ( const node of this._body.querySelectorAll( '.bonsai-sheet-row.is-active' ) ) {

			node.classList.remove( 'is-active' );
			node.removeAttribute( 'aria-selected' );

		}

		const node = id ? this._body.querySelector( `[data-id="${ id }"]` ) : null;
		if ( node ) {

			node.classList.add( 'is-active' );
			node.setAttribute( 'aria-selected', 'true' );
			node.scrollIntoView( { block: 'nearest' } );

		}

	}

	async _selectActive( { isolate = false } = {} ) {

		const row = this.byId.get( this.activeId );
		if ( ! row ) return;
		const { modelId } = this._parseKey( this.key );
		const result = await this.bonsai.run( 'cost.selectItem', { options: { model: modelId, item: row.id, isolate } } );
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
		const result = pick?.guid ? await this.bonsai.run( 'cost.productItems', { pick } ) : null;
		if ( token !== this._token ) return;

		const { scheduleId } = this._parseKey( this.key );
		const items = result?.result ?? [];
		this.linked = new Set( items.filter( ( item ) => item.scheduleId === scheduleId ).map( ( item ) => item.id ) );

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

			this._body.querySelector( '.bonsai-sheet-row.is-linked' )?.scrollIntoView( { block: 'nearest' } );

		}

	}

	_expandAll() {

		this.collapsed.clear();
		this._render();

	}

	_collapseAll() {

		this.collapsed = new Set( this.rows.filter( ( row ) => row.hasChildren ).map( ( row ) => row.id ) );
		this._render();
		const row = this.byId.get( this.activeId );
		if ( row?.parentId ) this.bonsai.run( 'cost.activate', { options: { item: [ row.id, ...ancestorIds( this.byId, row.id ) ].pop() } } );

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

	// Cost.AddCostItem places it below or inside the active item and makes
	// it active; the reload that follows shows it, with its description
	// ready to type.
	async _addItem( placement ) {

		if ( ! this.key ) return;
		if ( placement === 'child' && ! this.activeId ) {

			this._status.setValue( 'Choose the item to add a nested item to.' );
			return;

		}

		const result = await this._run( () => this.bonsai.run( 'cost.addCostItem', { options: { placement, name: 'New item' } } ), 'Item added: type its description' );
		if ( result?.result ) this._resumeEdit = { id: result.result, key: 'name' };
		this._resume();

	}

	async _removeItem() {

		const row = this.byId.get( this.activeId );
		if ( ! row ) {

			this._status.setValue( 'Choose the item to delete.' );
			return;

		}

		if ( ! await confirmItemRemoval( row ) ) return;
		this._run( () => this.bonsai.run( 'cost.removeCostItem', { options: { item: row.id } } ), `Deleted ${ row.identification || row.name }` );

	}

	_openItem() {

		if ( ! this.activeId ) {

			this._status.setValue( 'Choose an item first.' );
			return;

		}

		this.itemDialog.open( this.activeId, this.money );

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

	// Quantity and rate cells edit the item's only quantity or value; an
	// item with several opens its dialog instead.
	_editCell( id, key ) {

		const row = this.byId.get( id );
		const node = this._body.querySelector( `[data-id="${ id }"]` );
		let cell = node?.querySelector( `[data-key="${ key }"]` );
		if ( ! row || ! cell ) return;
		if ( key === 'name' ) cell = cell.querySelector( '.bonsai-sheet-label' );

		let value = key === 'identification' ? row.identification : row.name;
		if ( key === 'quantity' || key === 'rate' ) {

			const item = this.bonsai.run( 'cost.itemDetails', { options: { item: id } } ).result;
			const parts = key === 'quantity' ? item?.quantities ?? [] : item?.values ?? [];
			if ( parts.length > 1 ) {

				this._status.setValue( `This item has ${ parts.length } ${ key === 'quantity' ? 'quantities' : 'rates' }: change them here.` );
				this._openItem();
				return;

			}

			value = key === 'quantity' ? parts[ 0 ]?.value ?? '' : parts[ 0 ]?.formula ?? '';

		}

		const placeholders = { identification: 'Code', name: 'Description', quantity: 'Qty', rate: 'e.g. 45.50' };
		editCell( cell, {
			value: value ?? '',
			type: key === 'quantity' ? 'number' : 'text',
			placeholder: placeholders[ key ],
			onCommit: ( text, move ) => this._commitCell( row, key, text.trim(), move ),
			onMove: ( move ) => this._moveEdit( row.id, key, move ),
		} );

	}

	// The next editable cell of the row, wrapping to the next row.
	_moveEdit( id, key, move ) {

		const rows = this._visible ?? [];
		let index = rows.findIndex( ( row ) => row.id === id );
		let column = EDITABLE.indexOf( key );
		while ( index >= 0 && index < rows.length ) {

			column += move;
			if ( column >= EDITABLE.length ) {

				column = 0;
				index ++;

			} else if ( column < 0 ) {

				column = EDITABLE.length - 1;
				index --;

			}

			const row = rows[ index ];
			if ( ! row ) return;
			if ( this._body.querySelector( `[data-id="${ row.id }"] [data-key="${ EDITABLE[ column ] }"]` ) ) {

				if ( row.id !== this.activeId ) this._setActive( row.id );
				this._editCell( row.id, EDITABLE[ column ] );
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

	// What one cell edit runs: attributes, or the only quantity or value
	// (added as a count or a fixed rate when there is none, removed when
	// cleared).
	_cellRun( row, key, text ) {

		const item = { item: row.id };
		if ( key === 'identification' ) return () => this.bonsai.run( 'cost.editCostItem', { attributes: { Identification: text || null }, options: item } );
		if ( key === 'name' ) return () => this.bonsai.run( 'cost.editCostItem', { attributes: { Name: text || 'Unnamed' }, options: item } );

		const details = this.bonsai.run( 'cost.itemDetails', { options: item } ).result;
		if ( key === 'quantity' ) {

			const quantity = details?.quantities[ 0 ];
			if ( ! text ) return quantity ? () => this.bonsai.run( 'cost.removeQuantity', { quantity: quantity.id, options: item } ) : null;
			const value = Number( text );
			if ( ! Number.isFinite( value ) ) throw new Error( 'The quantity must be a number.' );
			if ( quantity ) return () => this.bonsai.run( 'cost.editQuantity', { quantity: quantity.id, value, options: item } );
			this._note = 'Counted as a number of items; open the item to measure an area or a length instead.';
			return () => this.bonsai.run( 'cost.addQuantity', { options: { ...item, ifcClass: 'IfcQuantityCount', value } } );

		}

		const current = details?.values[ 0 ];
		if ( ! text ) return current ? () => this.bonsai.run( 'cost.removeValue', { value: current.id, options: item } ) : null;
		const check = this.bonsai.run( 'cost.checkFormula', { formula: text } );
		if ( check.status === 'CANCELLED' ) throw new Error( `“${ text }” is not a rate: ${ check.message }` );
		if ( current ) return () => this.bonsai.run( 'cost.editValueFormula', { value: current.id, formula: text, options: item } );
		return async () => {

			const added = await this.bonsai.run( 'cost.addValue', { options: { ...item, type: 'FIXED' } } );
			if ( added?.status === 'CANCELLED' ) return added;
			return this.bonsai.run( 'cost.editValueFormula', { value: added.result, formula: text, options: item } );

		};

	}

	async _commitCell( row, key, text, move ) {

		let run;
		this._note = '';
		try {

			run = this._cellRun( row, key, text );

		} catch ( error ) {

			this._status.setValue( error.message );
			return;

		}

		if ( ! run ) {

			if ( move ) this._moveEdit( row.id, key, move );
			return;

		}

		if ( move ) this._resumeEdit = { id: row.id, key, move };
		const result = await this._run( run, '' );
		if ( ! result ) {

			this._resumeEdit = null;
			return;

		}

		// Say what the line comes to now, as a check against the paper.
		if ( key === 'quantity' || key === 'rate' ) {

			const item = this.bonsai.run( 'cost.itemDetails', { options: { item: row.id } } ).result;
			if ( item?.values.length ) {

				const quantity = item.quantity == null ? '' : `${ quantityFormat.format( item.quantity ) } ${ item.unitSymbol } × `;
				this._status.setValue( `${ itemLabel( item ) }: ${ quantity }${ this.money( item.appliedValue ) } = ${ this.money( item.totalCost ) }${ this._note ? `. ${ this._note }` : '' }` );

			} else if ( this._note ) {

				this._status.setValue( this._note );

			}

		}

	}

	// Every item in the current order, whatever is collapsed or filtered.
	_exportCsv() {

		if ( ! this.rows.length ) return;
		const schedule = this.schedules.find( ( entry ) => this._keyOf( entry ) === this.key );
		const currency = schedule?.currency ?? '';
		const suffix = currency ? ` (${ currency })` : '';
		const header = [ 'Level', 'Code', 'Description', 'Quantity', 'Unit', `Rate${ suffix }`, `Total${ suffix }`, 'Formula', 'Elements' ];
		const lines = [ header ];
		for ( const row of this._ordered() ) {

			const priced = isPriced( row );
			lines.push( [
				row.depth + 1,
				row.identification,
				row.name,
				row.quantity ?? '',
				row.quantity == null ? '' : row.unitSymbol,
				priced ? row.appliedValue : '',
				priced ? row.totalCost : '',
				row.values.map( ( value ) => value.formula ).join( '; ' ),
				row.productCount,
			] );

		}

		const csv = lines.map( ( line ) => line.map( csvCell ).join( ',' ) ).join( '\r\n' );
		const url = URL.createObjectURL( new Blob( [ '\ufeff', csv ], { type: 'text/csv;charset=utf-8' } ) );
		const link = document.createElement( 'a' );
		link.href = url;
		link.download = `${ ( schedule?.name || 'cost-schedule' ).replace( /[\\/:*?"<>|]+/g, '_' ) }.csv`;
		document.body.append( link );
		link.click();
		link.remove();
		setTimeout( () => URL.revokeObjectURL( url ), 0 );
		this._status.setValue( `Exported ${ plural( this.rows.length, 'item' ) } to ${ link.download }` );

	}

}

// The cost items that price the selected element.
class CostElementPanelUI extends Panel {

	static id = 'cost-element';

	static spec = {
		group: 'cost',
		position: 'right',
		id: 'cost-element-panel',
		label: 'Cost',
		icon: 'payments',
		title: 'Element Cost',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.workspacePanel = null;
		this._token = 0;

		this._card = new SummaryCard( { icon: 'deployed_code' } );
		this._list = new StackPanel( { isVertical: true } ).addClass( 'CostElement-list' );
		this.root = new StackPanel( { isVertical: true } )
			.addClass( 'CostElement' )
			.gap( '10px' )
			.add( this._card, this._list );

		this.listen( 'objectPicked', () => this._refresh() );
		this.listen( 'scheduleChanged', ( change ) => {

			if ( change?.module === 'cost' ) this._refresh();

		} );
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
		const result = pick?.guid ? await this.bonsai.run( 'cost.productItems', { pick } ) : null;
		if ( token !== this._token ) return;

		const items = result?.result ?? [];
		const row = this._pickedRow( pick );
		this._card
			.setTitle( row?.name || row?.type || ( pick?.guid ? 'Element' : 'No element selected' ) )
			.setSubtitle( pick?.guid
				? `${ row?.type ? `${ row.type }  ·  ` : '' }priced in ${ plural( items.length, 'cost item' ) }`
				: 'Select an element to see what prices it.' );

		this._list.clear();
		if ( ! pick?.guid ) return;
		if ( ! items.length ) {

			this._list.add( new Text( 'No cost item is assigned to this element.' ).addClass( 'CostElement-empty' ) );
			return;

		}

		const money = moneyFormat( items[ 0 ].currency );
		for ( const item of items ) {

			const entry = new Container().addClass( 'CostElement-item' );
			entry.dom.tabIndex = 0;
			entry.dom.setAttribute( 'role', 'button' );
			entry.dom.title = 'Show in the cost schedule';
			const priced = item.values.length > 0;
			const quantity = item.quantity == null ? '' : `${ quantityFormat.format( item.quantity ) } ${ item.unitSymbol } × `;
			entry.dom.append(
				element( 'span', 'CostElement-name', [ item.identification, item.name ].filter( Boolean ).join( '  ' ) ),
				element( 'span', 'CostElement-figures', priced ? `${ quantity }${ money( item.appliedValue ) } = ${ money( item.totalCost ) }` : 'Unpriced' ),
				element( 'span', 'CostElement-schedule', item.schedule ),
			);
			const open = () => this.bonsai.run( 'cost.activate', { options: { model: pick.sourceId, schedule: item.scheduleId, item: item.id, show: true } } );
			entry.onClick( open );
			entry.dom.addEventListener( 'keydown', ( event ) => {

				if ( event.key !== 'Enter' && event.key !== ' ' ) return;
				event.preventDefault();
				event.stopPropagation();
				open();

			} );
			this._list.add( entry );

		}

	}

	_pickedRow( pick ) {

		if ( ! pick?.objectId ) return null;
		try {

			return this.bonsai.viewer.api?.getSelectedObjects().find( ( row ) => row.objectId === pick.objectId ) ?? null;

		} catch {

			return null;

		}

	}

}

export default [ CostPanelUI, CostElementPanelUI ];

export { windows } from '../shared/plan-window.js';
