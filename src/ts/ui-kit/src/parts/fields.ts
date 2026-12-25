// This file was generated with the assistance of an AI coding tool.

import { make, send, swap } from './send.js';

export interface Field {
	id: string;
	label: string;
	value: unknown;
	/** Fields of one group are together, under its name. */
	group?: string;
	/** What it takes. Without it, the field only shows its value. */
	kind?: 'text' | 'number' | 'date' | 'switch' | 'range' | 'choice';
	/** For a choice: each value, and how it reads. */
	options?: Readonly<Record<string, string>>;
	min?: number;
	max?: number;
	help?: string;
}

/** Fields from plain data, in groups that fold. A new value sends `ui-change` with the id of the field. */
export class UiFields extends HTMLElement {

	readonly #folded = new Set<string>(); // what the person folded, by name: the next element has it so too

	set fields( next: readonly Field[] ) {

		swap( this, [ ...Map.groupBy( next, ( { group = '' } ) => group ) ].map( ( [ group, fields ] ) => {

			const list = make( 'dl', {}, fields.map( ( field ) => make( 'div', { title: field.help ?? '' }, [ make( 'dt', { textContent: field.label } ), make( 'dd', {}, [ this.#field( field ) ] ) ] ) ) );
			if ( ! group ) return list;
			const box = make( 'details', { open: ! this.#folded.has( group ) }, [ make( 'summary', { textContent: group } ), list ] );
			box.ontoggle = () => box.open ? this.#folded.delete( group ) : this.#folded.add( group );
			return box;

		} ) );

	}

	#field( { id, label, value, kind, options = {}, min, max }: Field ): Node {

		if ( ! kind ) return new Text( typeof value === 'number' ? value.toLocaleString( undefined, { maximumFractionDigits: 3 } ) : typeof value === 'boolean' ? value ? 'Yes' : 'No' : String( value ?? '' ) );
		const input = kind === 'choice'
			? make( 'select', {}, Object.entries( options ).map( ( [ key, text ] ) => make( 'option', { value: key, textContent: text } ) ) )
			: make( 'input', { type: kind === 'switch' ? 'checkbox' : kind } );
		input.className = 'field';
		input.ariaLabel = label;
		input.dataset.id = id;
		if ( input instanceof HTMLInputElement ) {

			if ( kind === 'switch' ) input.role = 'switch';
			if ( kind === 'number' ) input.step = 'any';
			if ( min !== undefined ) input.min = String( min );
			if ( max !== undefined ) input.max = String( max );

		}

		if ( input instanceof HTMLInputElement && kind === 'switch' ) input.checked = value === true;
		else input.value = String( value ?? '' );
		const tell = () => {

			if ( kind === 'number' && input.value.trim() === '' ) return;
			send( this, 'ui-change', { id, value: kind === 'switch' ? ( input as HTMLInputElement ).checked : kind === 'number' || kind === 'range' ? Number( input.value ) : input.value } );

		};
		if ( kind === 'range' ) input.oninput = tell; // it says each step on its way
		else input.onchange = tell;
		return input;

	}

}

customElements.define( 'ui-fields', UiFields );
