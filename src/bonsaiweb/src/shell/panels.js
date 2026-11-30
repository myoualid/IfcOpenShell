// This file was generated with the assistance of an AI coding tool.

// The shell's panels: the registry that opens them by id, docking them into
// the layout, floating windows that plugins provide, and the Panels dialog.

import { FloatingDialog, InputList, LabeledBoxItem } from '@aeco-dev/gui';
import { Layout } from '@aeco-dev/layout';

/**
 * Panels by id. shell.panels.toggle( 'settings' ) shows or hides one;
 * request( id, data ) hands it data (onRequest) and shows it.
 */
export class PanelRegistry {

	constructor() {

		this.byId = new Map();
		this.entries = [];

	}

	register( id, panel ) {

		if ( id ) this.byId.set( id, panel );

	}

	unregister( id, panel ) {

		if ( this.byId.get( id ) === panel ) this.byId.delete( id );

	}

	get( id ) {

		return this.byId.get( id ) ?? null;

	}

	// show: true shows, false hides, undefined flips.
	toggle( id, show ) {

		const panel = this.get( id );
		if ( ! panel ) return false;
		const entry = this.entries.find( ( item ) => item.instance === panel );
		if ( typeof panel.toggle === 'function' ) {

			const visible = Boolean( panel.isVisible?.() ?? panel.visible );
			if ( show === undefined || show !== visible ) panel.toggle();
			return true;

		}

		if ( entry?.panel ) {

			setPanelMounted( entry.panel, show ?? ! entry.panel.isVisible(), entry.spec );
			return true;

		}

		return false;

	}

	request( id, data = {} ) {

		const panel = this.get( id );
		if ( ! panel ) return false;
		if ( typeof panel.onRequest === 'function' ) panel.onRequest( data );
		else this.toggle( id, data.show ?? true );
		return true;

	}

}

export function createWorkspacePanel( layout, options, body ) {

	const panel = new Layout.Panel( {
		layout,
		position: options.position,
		group: options.group,
		id: options.id,
		label: options.label,
		icon: options.icon,
		title: options.title,
		floatable: true,
		panelStyles: options.panelStyles,
	} );
	if ( body ) panel.add( body.addClass( 'bonsai-panel-body' ) );
	// Mount without selecting, so the compact workspace opens on layout.compactTab.
	if ( options.autoShow !== false ) panel.show( { select: false, open: true } );
	return panel;

}

/**
 * Floating windows over the viewport that plugins provide: a plugin's ui
 * module exports `windows: { name: ( viewport, shell ) => host }`, where the
 * host has adopt( instance, spec ). The first plugin to name one builds it.
 */
export function createWindows( viewport, shell ) {

	const hosts = new Map();
	return {
		add( windows = {} ) {

			for ( const [ name, create ] of Object.entries( windows ) ) {

				if ( ! hosts.has( name ) ) hosts.set( name, create( viewport, shell ) );

			}

		},
		get: ( name ) => hosts.get( name ),
	};

}

// Builds a panel class and docks its root. `spec.window` puts it in a
// plugin's floating window instead; with no such window it docks.
export function mountPanel( shell, layout, UI, windows, owner = null ) {

	const instance = new UI( { bonsai: shell.bonsai, shell } );
	const entry = { spec: UI.spec, panel: null, instance, owner };
	const host = UI.spec?.window ? windows.get( UI.spec.window ) : null;
	if ( host && instance.root ) {

		entry.panel = host.adopt( instance, UI.spec );
		instance.attach?.( entry.panel );

	} else if ( UI.spec && instance.root ) {

		entry.panel = createWorkspacePanel( layout, UI.spec, instance.root );
		instance.attach?.( entry.panel );

	}

	shell.panels.entries.push( entry );
	// A panel with a spec and no toggle of its own still opens by its id.
	for ( const id of [ UI.id, UI.spec?.id ] ) if ( id && ! shell.panels.get( id ) ) shell.panels.register( id, instance );
	return entry;

}

/**
 * Mount or remove a panel from its workspace. A panel that starts hidden
 * opens its region when checked, and closes it again when it is the last
 * panel left there.
 */
export function setPanelMounted( panel, mounted, spec = {} ) {

	if ( ! panel ) return;
	if ( mounted ) {

		if ( ! panel.isVisible() ) {

			const layout = panel.layout;
			const needsOpen = spec.autoShow === false
				&& typeof layout?.isWorkspaceOpen === 'function'
				&& ! layout.isWorkspaceOpen( panel.position );
			panel.show( { open: needsOpen, select: needsOpen } );

		}

		return;

	}

	if ( panel.isVisible() ) panel.hide( { closeIfEmpty: spec.autoShow === false } );

}

/** The Panels dialog: a checkbox per docked panel. */
export function createPanelDialog( panels ) {

	const list = new InputList();
	const dialog = new FloatingDialog( { title: 'Panels', icon: 'view_sidebar', panelStyles: { width: '16rem' } } );
	dialog.content( list );

	function fill() {

		list.clear();
		const docked = panels.entries.filter( ( entry ) => entry.panel );
		const icons = { default: 'dock_to_right' };
		for ( const entry of docked ) icons[ entry.spec.id ] = entry.spec.icon || icons.default;
		for ( const entry of docked ) {

			const item = new LabeledBoxItem( { id: entry.spec.id, label: entry.spec.label, checked: entry.panel.isVisible() }, icons );
			const input = item.dom.querySelector( 'input.Checkbox' );
			const apply = ( checked ) => setPanelMounted( entry.panel, checked, entry.spec );
			input?.addEventListener( 'change', () => apply( input.checked ) );
			item.dom.addEventListener( 'click', ( event ) => {

				if ( ! input || event.target === input ) return;
				input.checked = ! input.checked;
				apply( input.checked );

			} );
			list.add( item );

		}

	}

	return {
		dialog,
		toggle() {

			if ( ! dialog.isActive ) fill();
			dialog.toggle();

		},
	};

}
