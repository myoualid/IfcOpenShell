// This file was generated with the assistance of an AI coding tool.
//
// What the schedule sheets (bim.sequence, bim.cost) share: the schedule key,
// the active row, clicks and keys on the rows, select and isolate, and the
// status line. A sheet sets
//
//   static domain           'sequence' | 'cost': the domain of its operations
//   static rowKey           'task' | 'item': the option that names a row
//   static selectOperation  the operation that selects a row's elements
//
// and writes _openRow() (the dialog of the active row), _editCell(),
// _moveEdit() and _renderReview( view, props ) (the plan review sheet).

import { Panel } from '@aeco-dev/bonsaiweb/full';

import { plural, setButtonLabel } from './sheet.js';
import { ancestorIds } from './tree-rows.js';

export class SchedulePanel extends Panel {

	// Makes the row with `id` the active one.
	_activate( id ) {

		this.run( `${ this.constructor.domain }.activate`, { options: { [ this.constructor.rowKey ]: id } } );

	}

	// The empty sheet says why, and offers the next step when there is one.
	_setEmpty( message, action = null ) {

		this._emptyText.textContent = message;
		this._emptyAction.setHidden( ! action );
		if ( action ) setButtonLabel( this._emptyAction, action.label );
		this._emptyRun = action?.run ?? null;
		this._empty.hidden = false;

	}

	// Row buttons work only on an open schedule.
	_setAuthoring( enabled ) {

		for ( const control of this._editing ) control.dom.classList.toggle( 'is-disabled', ! enabled );

	}

	// Run an authoring operator; report a refusal or an error on the status line.
	// Resolves { value } when it ran, null when it was refused.
	async _run( run, done ) {

		let value;
		try {

			value = await run();

		} catch ( error ) {

			this._status.setValue( error?.message || 'The change could not be made.' );
			return null;

		}

		if ( done ) this._status.setValue( done );
		return { value };

	}

	_rowId( event ) {

		return Number( event.target.closest( '.bonsai-sheet-row' )?.dataset.id ) || 0;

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

	// A schedule's key is "<model id>:<schedule STEP id>". The model id is a
	// string (a UUID), the schedule id a number.
	_parseKey( key ) {

		const text = String( key );
		const at = text.lastIndexOf( ':' );
		return { modelId: text.slice( 0, at ), scheduleId: Number( text.slice( at + 1 ) ) };

	}

	_keyOf( schedule ) {

		return `${ schedule.modelId }:${ schedule.id }`;

	}

	_expandAll() {

		this.collapsed.clear();
		this._render();

	}

	_editSchedule() {

		const schedule = this.schedules.find( ( entry ) => this._keyOf( entry ) === this.key );
		if ( schedule ) this.scheduleDialog.open( schedule );
		else this._addSchedule();

	}

	_addSchedule() {

		if ( ! this.bonsai.tool.Models.list().some( ( entry ) => entry.file ) ) {

			this._status.setValue( 'Open an IFC model first.' );
			return;

		}

		this.scheduleDialog.open( null );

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
			this._openRow();
			return;

		}

		const id = this._rowId( event );
		if ( id && id !== this.activeId ) this._setActive( id, { select: true } );

	}

	// Double-click types into a cell; elsewhere on the row it opens the row.
	_onDoubleClick( event ) {

		if ( event.target.closest( '[data-toggle], [data-open], .bonsai-sheet-input' ) ) return;
		const id = this._rowId( event );
		if ( ! id ) return;
		this._setActive( id );
		const key = event.target.closest( '[data-key]' )?.dataset.key;
		if ( key ) this._editCell( id, key );
		else this._openRow();

	}

	async _selectActive( { isolate = false } = {} ) {

		const row = this.byId.get( this.activeId );
		if ( ! row ) return;
		const { modelId } = this._parseKey( this.key );
		let result;
		try {

			result = await this.bonsai.ops.run( this.constructor.selectOperation, { options: { model: modelId, [ this.constructor.rowKey ]: row.id, isolate } } );

		} catch ( error ) {

			if ( row.id === this.activeId ) this._status.setValue( error.message );
			return;

		}

		if ( row.id !== this.activeId ) return;
		const { ids = [], products = 0 } = result ?? {};
		const label = row.identification || row.name;
		let message = `${ label }: no elements assigned`;
		if ( products && ids.length ) message = `${ label }: ${ plural( products, 'element' ) } ${ isolate ? 'isolated' : 'selected' }`;
		else if ( products ) message = `${ label }: ${ plural( products, 'element' ) } assigned, none drawn in the viewer`;
		this._status.setValue( message );

	}

	_collapseAll() {

		this.collapsed = new Set( this.rows.filter( ( row ) => row.hasChildren ).map( ( row ) => row.id ) );
		this._render();
		const row = this.byId.get( this.activeId );
		if ( row?.parentId ) this._activate( [ row.id, ...ancestorIds( this.byId, row.id ) ].pop() );

	}

	_setActive( id, { select = false } = {} ) {

		this._activate( id );
		if ( select ) this._selectActive();

	}

	// The review sheet (plan review mode), drawn by _renderReview.
	_render() {

		if ( ! this.key || ! this._view ) return;
		this._renderReview( this._view, {
			rows: this.rows,
			collapsed: this.collapsed,
			activeId: this.activeId,
			filter: this.filter,
			onToggle: ( id ) => {

				if ( this.collapsed.has( id ) ) this.collapsed.delete( id );
				else this.collapsed.add( id );
				this._render();

			},
			onSelect: ( id ) => this._activate( id ),
		} );

	}

}
