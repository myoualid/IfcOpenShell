// This file was generated with the assistance of an AI coding tool.
//
// The shading control over the viewport: a toolbar of the gui with three
// style buttons, and a menu with more styles, X-ray, the selection outline,
// Clear colors and the Display dialog with every render setting. It follows render.mode and viewerFlags of the context.

import { button, el, iconButton, labeled, menu, popover, row, switchInput, tile, toolbar } from '../gui.js';
import { clearStyle } from '../../object/visibility.js';
import { setOverlay, setShading } from '../../view/display.js';
import type { RenderMode } from '../../view/display.js';
import { definePanel } from '../plugins.js';
import { togglePanel } from '../state.js';

const GLYPHS: Record<string, string> = {
	technical: '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2.7" y="2.7" width="12.6" height="12.6" rx="1.15" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3.05v11.9M3.05 9h11.9" stroke="currentColor" stroke-width="1.2"/></svg>',
	shaded: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle class="disc" cx="9" cy="9" r="5.7"/></svg>',
	clay: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 9 9 3.3A5.7 5.7 0 0 1 13.05 13.05Z" fill="currentColor"/></svg>',
	shadedEdges: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3.5v11M3.5 9h11" stroke="currentColor" stroke-width="1.15"/></svg>',
	xray: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.2 1.7"/></svg>',
};

const BAR_MODES = [ { id: 'technical', name: 'Technical' }, { id: 'shaded', name: 'Shaded' }, { id: 'clay', name: 'Clay' } ];

const MENU_MODES = [ { id: 'shadedEdges', name: 'Shaded + edges' }, { id: 'xray', name: 'X-ray shading' } ];

// The drawing of a style, as an element.
function glyph( mode: string ): Element {

	const holder = el( 'span' );
	holder.innerHTML = GLYPHS[ mode ] ?? '';
	return holder.firstElementChild!;

}

// The element of a style, with the style in its data-mode.
function ofMode<E extends HTMLElement>( element: E, mode: string ): E {

	element.dataset.mode = mode;
	return element;

}

export default definePanel( {
	id: 'viewport-shading',
	mount( { shell, run, watch, onCleanup } ) {

		const setMode = ( mode: string ): void => void run( setShading, { mode: mode as RenderMode } );
		const buttons = BAR_MODES.map( ( mode ) => ofMode( iconButton( glyph( mode.id ), mode.name, () => setMode( mode.id ) ), mode.id ) );
		const tiles = MENU_MODES.map( ( mode ) => ofMode( tile( mode.name, glyph( mode.id ), () => {

			setMode( mode.id );
			showMenu( false );

		} ), mode.id ) );
		const xray = switchInput( false, ( on ) => void run( setShading, { xray: on } ) );
		const outline = switchInput( false, ( on ) => void run( setOverlay, { selectionOutline: on } ) );
		const options = iconButton( 'tune', 'More display options' );
		const choices = menu(
			'Style',
			row( ...tiles ),
			'Overlays',
			labeled( xray, 'X-ray' ),
			labeled( outline, 'Selection outline' ),
			button( 'Clear colors', () => {

				void run( clearStyle );
				showMenu( false );

			}, 'format_color_reset' ),
			button( 'Display settings', () => {

				showMenu( false );
				togglePanel( shell, 'display', true );

			}, 'tune' ),
		);
		const showMenu = popover( options, choices );
		const root = toolbar( { label: 'Viewport shading' }, ...buttons, el( 'hr' ), options, choices );
		root.classList.add( 'ViewportShading' );
		shell.canvas.append( root );

		watch( ( p ) => p.render.mode ?? 'shaded', ( mode ) => {

			for ( const item of [ ...buttons, ...tiles ] ) item.classList.toggle( 'is-active', item.dataset.mode === mode );
			for ( const item of buttons ) item.ariaPressed = String( item.dataset.mode === mode );
			for ( const item of tiles ) item.ariaChecked = String( item.dataset.mode === mode );
			options.classList.toggle( 'is-active', tiles.some( ( item ) => item.dataset.mode === mode ) );

		}, { immediate: true } );
		watch( ( p ) => p.viewerFlags, ( flags ) => {

			xray.checked = Boolean( flags?.xray );
			outline.checked = Boolean( flags?.outline );

		}, { immediate: true } );
		onCleanup( () => {

			showMenu( false );
			root.remove();

		} );
		return {};

	},
} );
