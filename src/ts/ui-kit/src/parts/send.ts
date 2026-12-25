// This file was generated with the assistance of an AI coding tool.

import type { UiEvents } from '../index.js';

/** Sends an event of the UI kit from a part. */
export const send = <Name extends keyof UiEvents>( part: HTMLElement, name: Name, detail: UiEvents[ Name ] ): void => void part.dispatchEvent( new CustomEvent( name, { detail, bubbles: true } ) );

/** Puts new nodes in a part. The one with the focus gives it to the new one of the same `data-id`, so a person can go on typing. */
export function swap( part: HTMLElement, nodes: readonly Node[] ): void {

	const id = part.contains( document.activeElement ) ? ( document.activeElement as HTMLElement ).dataset.id : undefined;
	const { scrollTop } = part;
	part.replaceChildren( ...nodes );
	part.scrollTop = scrollTop;
	if ( id !== undefined ) part.querySelector<HTMLElement>( `[data-id="${ CSS.escape( id ) }"]` )?.focus( { preventScroll: true } );

}

/** An element with its properties and what is in it. */
export function make<Tag extends keyof HTMLElementTagNameMap>( tag: Tag, set: Partial<HTMLElementTagNameMap[ Tag ]> = {}, inside: readonly ( Node | string )[] = [] ): HTMLElementTagNameMap[ Tag ] {

	const element = Object.assign( document.createElement( tag ), set );
	element.append( ...inside );
	return element;

}

/** An icon: a name of Material Symbols, or an SVG. */
export const icon = ( name: string ): HTMLElement => make( 'span', { className: 'icon', innerHTML: name, ariaHidden: 'true' } );
