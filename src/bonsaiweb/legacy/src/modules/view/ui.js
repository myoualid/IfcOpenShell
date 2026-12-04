// This file was generated with the assistance of an AI coding tool.
//
// The shading control over the viewport: three style buttons, and a menu
// with more styles, X-ray, the selection outline and Clear colors. It
// follows state.render.mode and context.viewerFlags.

import { Operator } from '@aeco-dev/gui';

import { Panel } from '../../shell/panel.js';
import { runFromUi } from '../../shell/report.js';

const SHADING_GLYPH = {
	technical: '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2.7" y="2.7" width="12.6" height="12.6" rx="1.15" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3.05v11.9M3.05 9h11.9" stroke="currentColor" stroke-width="1.2"/></svg>',
	shaded: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle class="disc" cx="9" cy="9" r="5.7"/></svg>',
	clay: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 9 9 3.3A5.7 5.7 0 0 1 13.05 13.05Z" fill="currentColor"/></svg>',
	shadedEdges: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 3.5v11M3.5 9h11" stroke="currentColor" stroke-width="1.15"/></svg>',
	xray: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.2 1.7"/></svg>',
};

const BAR_MODES = [
	{ id: 'technical', name: 'Technical' },
	{ id: 'shaded', name: 'Shaded' },
	{ id: 'clay', name: 'Clay' },
];

const MENU_MODES = [
	{ id: 'shadedEdges', name: 'Shaded + edges' },
	{ id: 'xray', name: 'X-ray shading' },
];

function glyph( mode ) {

	const node = document.createElement( 'span' );
	node.className = 'ViewportShading-glyph';
	node.innerHTML = SHADING_GLYPH[ mode ];
	return node;

}

function modeButton( bonsai, mode ) {

	const button = new Operator( '' );
	const icon = button.dom.querySelector( '.Icon' );
	icon.classList.remove( 'material-symbols-outlined' );
	icon.replaceChildren( glyph( mode.id ) );
	button.dom.title = mode.name;
	button.dom.setAttribute( 'aria-label', mode.name );
	button.dom.setAttribute( 'role', 'button' );
	button.dom.tabIndex = 0;
	button.dom.dataset.mode = mode.id;
	const run = () => runFromUi( bonsai, 'view.setShading', { mode: mode.id } );
	button.onClick( run );
	button.dom.addEventListener( 'keydown', ( event ) => {

		if ( event.key !== 'Enter' && event.key !== ' ' && event.code !== 'Space' ) return;
		event.preventDefault();
		run();

	} );
	return button;

}

function menuMode( bonsai, mode ) {

	const item = document.createElement( 'button' );
	item.type = 'button';
	item.className = 'ViewportShading-item';
	item.dataset.mode = mode.id;
	item.setAttribute( 'role', 'menuitemradio' );
	const preview = document.createElement( 'span' );
	preview.className = 'ViewportShading-preview';
	preview.append( glyph( mode.id ) );
	const label = document.createElement( 'span' );
	label.className = 'ViewportShading-label';
	label.textContent = mode.name;
	item.append( preview, label );
	item.addEventListener( 'click', () => runFromUi( bonsai, 'view.setShading', { mode: mode.id } ) );
	return item;

}

function menuCheck( label, onChange ) {

	const row = document.createElement( 'label' );
	row.className = 'ViewportShading-check';
	const input = document.createElement( 'input' );
	input.type = 'checkbox';
	input.setAttribute( 'role', 'switch' );
	const text = document.createElement( 'span' );
	text.textContent = label;
	row.append( text, input );
	input.addEventListener( 'change', () => onChange( input.checked ) );
	return { row, input };

}

function menuAction( label, icon, onClick ) {

	const item = document.createElement( 'button' );
	item.type = 'button';
	item.className = 'ViewportShading-action';
	const symbol = document.createElement( 'span' );
	symbol.className = 'material-symbols-outlined';
	symbol.textContent = icon;
	item.append( symbol, document.createTextNode( label ) );
	item.addEventListener( 'click', onClick );
	return item;

}

// The shading buttons: wire, solid, material, then Options.
// The three icons are the primary modes. The other display tools that used
// to sit in the View ribbon live in the menu.
function mountViewportShading( panel ) {

	const { bonsai } = panel;
	const viewport = bonsai.viewport;
	if ( ! viewport || viewport.querySelector( '.ViewportShading' ) ) return;

	const root = document.createElement( 'div' );
	root.className = 'ViewportShading';
	root.setAttribute( 'role', 'toolbar' );
	root.setAttribute( 'aria-label', 'Viewport shading' );

	const buttons = BAR_MODES.map( ( mode ) => {

		const button = modeButton( bonsai, mode );
		root.append( button.dom );
		return button;

	} );

	const options = document.createElement( 'button' );
	options.type = 'button';
	options.className = 'ViewportShading-options';
	options.setAttribute( 'aria-haspopup', 'menu' );
	options.setAttribute( 'aria-expanded', 'false' );
	options.setAttribute( 'aria-label', 'More display options' );
	options.title = 'More display options';
	const optionsIcon = document.createElement( 'span' );
	optionsIcon.className = 'material-symbols-outlined';
	optionsIcon.textContent = 'tune';
	options.append( optionsIcon );

	const menu = document.createElement( 'div' );
	menu.className = 'ViewportShading-menu';
	menu.hidden = true;
	menu.setAttribute( 'role', 'menu' );

	const heading = ( text ) => {

		const node = document.createElement( 'div' );
		node.className = 'ViewportShading-heading';
		node.textContent = text;
		return node;

	};

	const tiles = document.createElement( 'div' );
	tiles.className = 'ViewportShading-tiles';
	const modeItems = MENU_MODES.map( ( mode ) => {

		const item = menuMode( bonsai, mode );
		tiles.append( item );
		return item;

	} );

	const xray = menuCheck( 'X-ray', ( on ) => runFromUi( bonsai, 'view.setShading', { xray: on } ) );
	const outline = menuCheck( 'Selection outline', ( on ) => runFromUi( bonsai, 'view.setOverlay', { selectionOutline: on } ) );
	const clear = menuAction( 'Clear colors', 'format_color_reset', () => {

		runFromUi( bonsai, 'object.clearStyle' );
		close();

	} );
	menu.append( heading( 'Style' ), tiles, heading( 'Overlays' ), xray.row, outline.row, clear );

	function close() {

		menu.hidden = true;
		options.setAttribute( 'aria-expanded', 'false' );

	}

	function open() {

		menu.hidden = false;
		options.setAttribute( 'aria-expanded', 'true' );

	}

	options.addEventListener( 'click', () => {

		if ( menu.hidden ) open();
		else close();

	} );

	for ( const item of modeItems ) item.addEventListener( 'click', close );

	root.append( options, menu );
	viewport.append( root );

	const paint = ( mode ) => {

		for ( const button of buttons ) {

			const on = button.dom.dataset.mode === mode;
			button.dom.classList.toggle( 'is-active', on );
			button.dom.setAttribute( 'aria-pressed', String( on ) );

		}

		for ( const item of modeItems ) {

			const on = item.dataset.mode === mode;
			item.classList.toggle( 'is-active', on );
			item.setAttribute( 'aria-checked', String( on ) );

		}

		const extra = modeItems.some( ( item ) => item.dataset.mode === mode );
		options.classList.toggle( 'is-active', extra );

	};

	paint( 'shaded' );
	panel.watch( ( { state } ) => state.render.mode, ( mode ) => {

		if ( mode ) paint( mode );

	} );
	panel.watch( ( { context } ) => context.viewerFlags, ( state ) => {

		if ( ! state ) return;
		if ( xray.input.checked !== !! state.xray ) xray.input.checked = !! state.xray;
		if ( outline.input.checked !== !! state.outline ) outline.input.checked = !! state.outline;

	} );

	const onPointer = ( event ) => {

		if ( menu.hidden || root.contains( event.target ) ) return;
		close();

	};

	const onKey = ( event ) => {

		if ( event.key === 'Escape' && ! menu.hidden ) close();

	};

	document.addEventListener( 'pointerdown', onPointer );
	document.addEventListener( 'keydown', onKey );
	panel.cleanups.push( () => {

		document.removeEventListener( 'pointerdown', onPointer );
		document.removeEventListener( 'keydown', onKey );
		root.remove();

	} );

}

class ViewportShadingUI extends Panel {

	static id = 'viewport-shading';

	constructor( options ) {

		super( options );
		mountViewportShading( this );

	}

}

export default [ ViewportShadingUI ];
