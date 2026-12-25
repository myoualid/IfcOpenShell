// This file was generated with the assistance of an AI coding tool.

import { make, send, swap } from './send.js';

export interface Item { id: string; label: string; note?: string; children: readonly Item[] }

/** Rows from plain data. A click sends `ui-select` with the id. What is open is its own, and only that is drawn. */
export class UiTree extends HTMLElement {

	#items: readonly Item[] = [];
	#selection = new Set<string>();
	readonly #open = new Map<string, boolean>();

	set items( next: readonly Item[] ) {

		this.#items = next;
		this.#draw();

	}
	set selection( next: readonly string[] ) {

		this.#selection = new Set( next );
		for ( const row of this.querySelectorAll<HTMLElement>( '.pick' ) ) row.ariaSelected = String( this.#selection.has( row.dataset.id! ) );

	}

	#draw(): void {

		swap( this, this.#items.map( ( item ) => this.#row( item, 0 ) ) );

	}
	#row( { id, label, note = '', children }: Item, level: number ): HTMLElement {

		const row = make( 'button', { type: 'button', className: 'pick', ariaSelected: String( this.#selection.has( id ) ) }, [ make( 'b', { textContent: label } ), make( 'span', { textContent: note } ) ] );
		row.dataset.id = id;
		row.onclick = ( event ) => {

			event.preventDefault(); // it does not fold
			send( this, 'ui-select', { ids: [ id ] } );

		};
		if ( ! children.length ) return row;
		const branch = make( 'details', { className: 'branch', open: this.#open.get( id ) ?? level < 3 }, [ make( 'summary', {}, [ row ] ) ] );
		const fill = () => branch.open && branch.children.length === 1 && branch.append( ...children.map( ( child ) => this.#row( child, level + 1 ) ) );
		fill();
		branch.ontoggle = () => {

			this.#open.set( id, branch.open );
			fill();

		};
		return branch;

	}

}

customElements.define( 'ui-tree', UiTree );
