// This file was generated with the assistance of an AI coding tool.
//
// Mounting panels (state.ts shows and hides them by id).
//
// A panel with a spec docks into the layout; with a dialog spec it lives in
// a floating dialog; with neither it draws itself. Its watch() and
// onCleanup() end when it is destroyed.

import { subscribe } from '../../context/context.js';
import type { Context } from '../../context/types.js';
import { Control, FloatingDialog, InputList, LabeledBoxItem, LayoutPanel } from '../gui.js';
import type { LayoutPanel as DockedPanel } from '../gui.js';
import { runFromUi } from '../report.js';
import { togglePanel } from '../state.js';
import type { DialogSpec, PanelDefinition, PanelEntry, PanelHost, PanelSpec, Shell } from '../types.js';

function dockedHost( shell: Shell, id: string, spec: PanelSpec, root: Control ): PanelHost {

	const panel: DockedPanel = new LayoutPanel( {
		layout: shell.layout,
		position: spec.position,
		group: spec.group ?? id,
		id: `${ id }-panel`,
		label: spec.label,
		icon: spec.icon,
		title: spec.title ?? spec.label,
		floatable: true,
	} );
	panel.add( root.addClass( 'bonsai-panel-body' ) );
	// mounted without selecting, so the compact workspace opens on layout.compactTab
	if ( spec.autoShow !== false ) panel.show( { select: false, open: true } );
	return {
		visible: () => panel.isVisible(),
		show( show ) {

			if ( show === panel.isVisible() ) return;
			if ( ! show ) {

				panel.hide( { closeIfEmpty: spec.autoShow === false } );
				return;

			}

			// a panel that starts hidden opens its region, and closes it again when it is the last there
			const open = spec.autoShow === false && ! shell.layout.isWorkspaceOpen( spec.position );
			panel.show( { open, select: open } );

		},
		destroy: () => panel.destroy(),
	};

}

function dialogHost( shell: Shell, id: string, spec: DialogSpec, root: Control, shown: () => void ): PanelHost {

	const dialog = new FloatingDialog( {
		title: spec.title,
		icon: spec.icon,
		panelStyles: { width: spec.width ?? '22rem', ...( spec.maxHeight ? { maxHeight: spec.maxHeight } : {} ) },
	} );
	dialog.content( root );
	// the ribbon buttons that show this panel show whether it is open
	const buttons = shell.ribbon.buttons.flatMap( ( group ) => group.children ).filter( ( control ) => control.panel === id );
	const paintButton = (): void => {

		for ( const control of buttons ) document.getElementById( control.id )?.classList.toggle( 'Active', dialog.isActive );

	};

	dialog.onShow = () => {

		paintButton();
		shown();

	};

	dialog.onHide = paintButton;
	return {
		visible: () => dialog.isActive,
		show: ( show ) => void ( show !== dialog.isActive && dialog.toggle() ),
		destroy: () => void dialog.hide(),
	};

}

/** Mounts a panel for the context the shell shows. `owner` is the plugin that gave it. */
export function mountPanel( shell: Shell, context: Context, definition: PanelDefinition, owner: string | null = null ): PanelEntry {

	if ( shell.panels.has( definition.id ) ) throw new Error( `mountPanel: a panel "${ definition.id }" is already mounted` );
	const cleanups: Array<() => void> = [];
	const mounted = definition.mount( {
		context,
		shell,
		run: ( operation, ...args ) => runFromUi( context, operation, ...args ),
		watch: ( selector, fn, options ) => void cleanups.push( subscribe( context, selector, fn, options ) ),
		onCleanup: ( fn ) => void cleanups.push( fn ),
	} ) ?? {};
	const root = mounted.root ? new Control( mounted.root ) : null;
	const host = root && definition.dialog ? dialogHost( shell, definition.id, definition.dialog, root, () => mounted.shown?.() )
		: root && definition.spec ? dockedHost( shell, definition.id, definition.spec, root )
			: null;
	const entry: PanelEntry = { definition, mounted, host, cleanups, owner };
	shell.panels.set( definition.id, entry );
	return entry;

}

/** The Panels dialog: a checkbox for each docked panel. Returns its toggle. */
export function panelsDialog( shell: Shell ): () => void {

	const list = new InputList();
	const dialog = new FloatingDialog( { title: 'Panels', icon: 'view_sidebar', panelStyles: { width: '16rem' } } );
	dialog.content( list );
	const fill = (): void => {

		list.clear();
		for ( const [ id, entry ] of shell.panels ) {

			const spec = entry.definition.spec;
			if ( ! spec || ! entry.host ) continue;
			const item = new LabeledBoxItem( { id, label: spec.label, checked: entry.host.visible() }, { [ id ]: spec.icon, default: 'dock_to_right' } );
			const input = item.dom.querySelector<HTMLInputElement>( 'input.Checkbox' );
			input?.addEventListener( 'change', () => togglePanel( shell, id, input.checked ) );
			item.dom.addEventListener( 'click', ( event ) => {

				if ( ! input || event.target === input ) return;
				input.checked = ! input.checked;
				togglePanel( shell, id, input.checked );

			} );
			list.add( item );

		}

	};

	return () => {

		if ( ! dialog.isActive ) fill();
		dialog.toggle();

	};

}
