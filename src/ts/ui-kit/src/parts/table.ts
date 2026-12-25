// This file was generated with the assistance of an AI coding tool.

import { make, send, swap } from './send.js';

export interface Column {
	id: string;
	label: string;
	/** What a person can change in it. Without it, the cells only show their values. */
	edit?: 'text' | 'number' | 'date' | 'switch';
	/** The cells are bars: `[ from, to ]`, of 0 to 1 over the width of the column. */
	bars?: boolean;
	/** Digits after the point. */
	digits?: number;
}
export interface Row {
	id: string;
	cells: Readonly<Record<string, unknown>>;
	/** How deep it is under the rows above it. */
	level?: number;
	/** A heading or a total. */
	strong?: boolean;
	/** A colour that says what the row stands for. */
	mark?: string;
	/** Cells of this row that nobody can change. */
	fixed?: readonly string[];
}

export interface TableData {
	columns: readonly Column[];
	rows: readonly Row[];
	/** The id of the row that is marked. */
	current?: string | null;
}

const PAGE = 200;

/** A table from plain data. A click sends `ui-row`, and a new value `ui-change` with the row and the column. */
export class UiTable extends HTMLElement {

	#columns: readonly Column[] = [];
	#rows: readonly Row[] = [];
	#current: string | null = null;
	#shown = PAGE;

	set data( { columns, rows, current = null }: TableData ) {

		this.#columns = columns;
		this.#rows = rows;
		this.#current = current;
		this.#draw();

	}

	#draw(): void {

		const isNumber = new Set( this.#columns.filter( ( { id, bars } ) => ! bars && this.#rows.some( ( { cells } ) => typeof cells[ id ] === 'number' ) ).map( ( { id } ) => id ) );
		const table = make( 'table', {}, [
			make( 'thead', {}, [ make( 'tr', {}, this.#columns.map( ( { id, label } ) => make( 'th', { textContent: label, className: isNumber.has( id ) ? 'number' : '' } ) ) ) ] ),
			make( 'tbody', {}, this.#rows.slice( 0, this.#shown ).map( ( row ) => this.#row( row, isNumber ) ) ),
		] );
		const more = make( 'button', { type: 'button', className: 'pick more', textContent: `Show more of ${ this.#rows.length.toLocaleString() }` } );
		more.onclick = () => {

			this.#shown += PAGE * 5;
			this.#draw();

		};
		swap( this, this.#rows.length > this.#shown ? [ table, more ] : [ table ] );

	}
	#row( { id, cells, level = 0, strong, mark, fixed = [] }: Row, isNumber: ReadonlySet<string> ): HTMLElement {

		const row = make( 'tr', { className: strong ? 'strong' : '', ariaSelected: String( id === this.#current ) }, this.#columns.map( ( { id: column, edit, bars, digits = 2 }, i ) => {

			const value = cells[ column ];
			const cell = make( 'td', { className: isNumber.has( column ) ? 'number' : bars ? 'bars' : '' } );
			if ( i === 0 && level ) cell.style.paddingLeft = `${ 8 + level * 14 }px`;
			if ( i === 0 && mark ) cell.append( make( 'i', { className: 'mark' } ) );
			if ( i === 0 && mark ) ( cell.firstChild as HTMLElement ).style.background = mark;
			if ( bars && Array.isArray( value ) ) {

				const bar = cell.appendChild( make( 'i' ) );
				bar.style.marginLeft = `${ value[ 0 ] * 100 }%`;
				bar.style.width = `${ Math.max( ( value[ 1 ] - value[ 0 ] ) * 100, 1 ) }%`;

			} else if ( edit && ! fixed.includes( column ) ) {

				const isSwitch = edit === 'switch';
				const input = cell.appendChild( make( 'input', { className: 'field', type: isSwitch ? 'checkbox' : edit, value: String( value ?? '' ), checked: value === true, ariaLabel: column } ) );
				if ( isSwitch ) input.setAttribute( 'role', 'switch' );
				if ( edit === 'number' ) input.step = 'any';
				input.dataset.id = `${ id } ${ column }`;
				input.onclick = ( event ) => event.stopPropagation();
				input.onchange = () => send( this, 'ui-change', { id, column, value: isSwitch ? input.checked : edit === 'number' ? Number( input.value ) : input.value } );

			} else cell.append( typeof value === 'number' ? value.toLocaleString( undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits } ) : String( value ?? '' ) );
			return cell;

		} ) );
		row.dataset.row = id;
		row.tabIndex = 0;
		row.dataset.id = id;
		row.onclick = () => send( this, 'ui-row', { id } );
		row.onkeydown = ( event ) => event.target === row && event.key === 'Enter' && send( this, 'ui-row', { id } );
		return row;

	}

}

customElements.define( 'ui-table', UiTable );
