// This file was generated with the assistance of an AI coding tool.
//
// The shading control over the viewport: three style buttons, and a menu
// with more styles, X-ray, the selection outline and Clear colors. It
// follows saved.render.mode and current.viewerFlags.

import { objectClearStyle } from '../../operations/object.js';
import { viewSetOverlay, viewSetShading } from '../../operations/view.js';
import type { RenderMode } from '../../view/display.js';
import { definePanel } from '../plugins.js';
import { Operator } from '../gui.js';

const GLYPHS: Record<string, string> = {
	technical: '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2.7" y="2.7" width="12.6" height="12.6" rx="1.15" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3.05v11.9M3.05 9h11.9" stroke="currentColor" stroke-width="1.2"/></svg>',
	shaded: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle class="disc" cx="9" cy="9" r="5.7"/></svg>',
	clay: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 9 9 3.3A5.7 5.7 0 0 1 13.05 13.05Z" fill="currentColor"/></svg>',
	shadedEdges: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3.5v11M3.5 9h11" stroke="currentColor" stroke-width="1.15"/></svg>',
	xray: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.2 1.7"/></svg>',
};

const BAR_MODES = [ { id: 'technical', name: 'Technical' }, { id: 'shaded', name: 'Shaded' }, { id: 'clay', name: 'Clay' } ];

const MENU_MODES = [ { id: 'shadedEdges', name: 'Shaded + edges' }, { id: 'xray', name: 'X-ray shading' } ];

function element<K extends keyof HTMLElementTagNameMap>( name: K, className: string, text = '' ): HTMLElementTagNameMap[ K ] {

	const node = document.createElement( name );
	node.className = className;
	if ( text ) node.textContent = text;
	return node;

}

function glyph( mode: string ): HTMLElement {

	const node = element( 'span', 'ViewportShading-glyph' );
	node.innerHTML = GLYPHS[ mode ] ?? '';
	return node;

}

export default definePanel( {
	id: 'viewport-shading',
	mount( { shell, run, watch, onCleanup } ) {

		const setMode = ( mode: string ): void => void run( viewSetShading, { mode: mode as RenderMode } );
		const root = element( 'div', 'ViewportShading' );
		root.setAttribute( 'role', 'toolbar' );
		root.setAttribute( 'aria-label', 'Viewport shading' );

		const buttons = BAR_MODES.map( ( mode ) => {

			const button = new Operator( '' );
			const icon = button.dom.querySelector( '.Icon' );
			icon?.classList.remove( 'material-symbols-outlined' );
			icon?.replaceChildren( glyph( mode.id ) );
			Object.assign( button.dom, { title: mode.name, tabIndex: 0 } );
			button.dom.setAttribute( 'aria-label', mode.name );
			button.dom.setAttribute( 'role', 'button' );
			button.dom.dataset.mode = mode.id;
			button.onClick( () => setMode( mode.id ) );
			button.dom.addEventListener( 'keydown', ( event ) => {

				if ( event.key !== 'Enter' && event.key !== ' ' ) return;
				event.preventDefault();
				setMode( mode.id );

			} );
			root.append( button.dom );
			return button.dom;

		} );

		const options = element( 'button', 'ViewportShading-options' );
		options.type = 'button';
		options.title = 'More display options';
		options.setAttribute( 'aria-haspopup', 'menu' );
		options.setAttribute( 'aria-expanded', 'false' );
		options.setAttribute( 'aria-label', 'More display options' );
		options.append( element( 'span', 'material-symbols-outlined', 'tune' ) );
		const menu = element( 'div', 'ViewportShading-menu' );
		menu.hidden = true;
		menu.setAttribute( 'role', 'menu' );
		const showMenu = ( open: boolean ): void => {

			menu.hidden = ! open;
			options.setAttribute( 'aria-expanded', String( open ) );

		};

		const tiles = element( 'div', 'ViewportShading-tiles' );
		const items = MENU_MODES.map( ( mode ) => {

			const item = element( 'button', 'ViewportShading-item' );
			item.type = 'button';
			item.dataset.mode = mode.id;
			item.setAttribute( 'role', 'menuitemradio' );
			const preview = element( 'span', 'ViewportShading-preview' );
			preview.append( glyph( mode.id ) );
			item.append( preview, element( 'span', 'ViewportShading-label', mode.name ) );
			item.addEventListener( 'click', () => {

				setMode( mode.id );
				showMenu( false );

			} );
			tiles.append( item );
			return item;

		} );

		const check = ( label: string, onChange: ( on: boolean ) => void ): { row: HTMLElement, input: HTMLInputElement } => {

			const row = element( 'label', 'ViewportShading-check' );
			const input = document.createElement( 'input' );
			input.type = 'checkbox';
			input.setAttribute( 'role', 'switch' );
			row.append( element( 'span', '', label ), input );
			input.addEventListener( 'change', () => onChange( input.checked ) );
			return { row, input };

		};

		const xray = check( 'X-ray', ( on ) => void run( viewSetShading, { xray: on } ) );
		const outline = check( 'Selection outline', ( on ) => void run( viewSetOverlay, { selectionOutline: on } ) );
		const clear = element( 'button', 'ViewportShading-action' );
		clear.type = 'button';
		clear.append( element( 'span', 'material-symbols-outlined', 'format_color_reset' ), document.createTextNode( 'Clear colors' ) );
		clear.addEventListener( 'click', () => {

			void run( objectClearStyle );
			showMenu( false );

		} );
		menu.append( element( 'div', 'ViewportShading-heading', 'Style' ), tiles, element( 'div', 'ViewportShading-heading', 'Overlays' ), xray.row, outline.row, clear );
		options.addEventListener( 'click', () => showMenu( menu.hidden ) );
		root.append( options, menu );
		shell.canvas.append( root );

		const paint = ( mode: string ): void => {

			for ( const button of buttons ) {

				const on = button.dataset.mode === mode;
				button.classList.toggle( 'is-active', on );
				button.setAttribute( 'aria-pressed', String( on ) );

			}

			for ( const item of items ) {

				const on = item.dataset.mode === mode;
				item.classList.toggle( 'is-active', on );
				item.setAttribute( 'aria-checked', String( on ) );

			}

			options.classList.toggle( 'is-active', items.some( ( item ) => item.dataset.mode === mode ) );

		};

		watch( ( p ) => p.saved.render.mode, ( mode ) => paint( mode ?? 'shaded' ), { immediate: true } );
		watch( ( p ) => p.current.viewerFlags, ( flags ) => {

			xray.input.checked = Boolean( flags?.xray );
			outline.input.checked = Boolean( flags?.outline );

		}, { immediate: true } );

		const onPointer = ( event: PointerEvent ): void => {

			if ( ! menu.hidden && ! root.contains( event.target as Node ) ) showMenu( false );

		};

		const onKey = ( event: KeyboardEvent ): void => {

			if ( event.key === 'Escape' && ! menu.hidden ) showMenu( false );

		};

		document.addEventListener( 'pointerdown', onPointer );
		document.addEventListener( 'keydown', onKey );
		onCleanup( () => {

			document.removeEventListener( 'pointerdown', onPointer );
			document.removeEventListener( 'keydown', onKey );
			root.remove();

		} );
		return {};

	},
} );
