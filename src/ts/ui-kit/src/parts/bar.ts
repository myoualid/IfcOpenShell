// This file was generated with the assistance of an AI coding tool.

import { icon, make, send } from './send.js';

export interface BarItem {
	id: string;
	label: string;
	icon?: string;
	/** The label shows on the button. Without an icon it always does. */
	text?: boolean;
	/** A line before it. */
	split?: boolean;
	enabled?: boolean;
	on?: boolean;
	/** For the tip: the key that does the same, and what it is for. */
	key?: string;
	help?: string;
}

const tip = make( 'div', { id: 'tip', role: 'tooltip', hidden: true } );
let tipping = 0;

/** A row of buttons from plain data. A click sends `ui-action`. */
export class UiBar extends HTMLElement {

	#items: readonly BarItem[] = [];

	get items(): readonly BarItem[] {

		return this.#items;

	}
	set items( next: readonly BarItem[] ) {

		const same = next.map( ( { id } ) => id ).join() === this.#items.map( ( { id } ) => id ).join();
		this.#items = next;
		if ( ! same ) this.replaceChildren( ...next.map( ( item ) => this.#button( item ) ) );
		next.forEach( ( { enabled = true, on }, i ) => {

			const button = this.children[ i ] as HTMLButtonElement;
			button.disabled = ! enabled;
			button.ariaPressed = on === undefined ? null : String( on );

		} );

	}

	#button( { id, label, icon: name, text = ! name, split }: BarItem ): HTMLButtonElement {

		const button = make( 'button', { type: 'button', ariaLabel: label, className: `${ text ? 'text' : '' } ${ split ? 'split' : '' }` }, [ ...name ? [ icon( name ) ] : [], ...text ? [ make( 'span', { className: 'label', textContent: label } ) ] : [] ] );
		button.onclick = () => send( this, 'ui-action', { id } );
		button.onpointerenter = ( { pointerType } ) => pointerType === 'mouse' && this.#tip( button, id, 500 );
		button.onfocus = () => button.matches( ':focus-visible' ) && this.#tip( button, id, 0 );
		button.onpointerleave = button.onblur = button.onpointerdown = () => {

			clearTimeout( tipping );
			tip.hidden = true;

		};
		return button;

	}

	/** The tip of a button: under the mouse after a moment, with the keyboard at once. */
	#tip( button: HTMLButtonElement, id: string, wait: number ): void {

		clearTimeout( tipping );
		tipping = window.setTimeout( () => {

			const { label, key = '', help = '' } = this.#items.find( ( item ) => item.id === id )!;
			tip.textContent = [ `${ label }   ${ key }`.trim(), help ].filter( Boolean ).join( '\n' );
			document.body.append( tip );
			tip.hidden = false;
			const { left, width, top, bottom } = button.getBoundingClientRect();
			const x = Math.max( 14, Math.min( left + width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 14 ) );
			const y = bottom + 10 + tip.offsetHeight < innerHeight - 14 ? bottom + 10 : top - 10 - tip.offsetHeight;
			tip.style.translate = `${ Math.round( x ) }px ${ Math.round( y ) }px`;

		}, wait );

	}

}

customElements.define( 'ui-bar', UiBar );
