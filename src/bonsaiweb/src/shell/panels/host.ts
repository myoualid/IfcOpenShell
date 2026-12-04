// This file was generated with the assistance of an AI coding tool.
//
// Mounting panels, and showing them by id from anywhere:
//
//   togglePanel( shell, 'settings' );          // show or hide
//   togglePanel( shell, 'properties', true );  // show
//   requestPanel( shell, 'counts', { guid } ); // show it and hand it data
//
// A panel with a spec docks into the layout; with a dialog spec it lives in
// a floating dialog; with neither it draws itself. Its watch() and
// onCleanup() end when it is destroyed.

import { subscribe } from '../../project/project.js';
import type { Project } from '../../project/types.js';
import { FloatingDialog, InputList, LabeledBoxItem, LayoutPanel } from '../gui.js';
import type { Control, LayoutPanel as DockedPanel } from '../gui.js';
import { runFromUi } from '../report.js';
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

function dialogHost( spec: DialogSpec, root: Control, shown: () => void ): PanelHost {

	const dialog = new FloatingDialog( {
		title: spec.title,
		icon: spec.icon,
		panelStyles: { width: spec.width ?? '22rem', ...( spec.maxHeight ? { maxHeight: spec.maxHeight } : {} ) },
	} );
	dialog.content( root );
	const paintButton = (): void => void document.getElementById( spec.ribbonButton ?? '' )?.classList.toggle( 'Active', dialog.isActive );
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

/** Mounts a panel for the project the shell shows. `owner` is the plugin that gave it. */
export function mountPanel( shell: Shell, project: Project, definition: PanelDefinition, owner: string | null = null ): PanelEntry {

	if ( shell.panels.has( definition.id ) ) throw new Error( `mountPanel: a panel "${ definition.id }" is already mounted` );
	const cleanups: Array<() => void> = [];
	const mounted = definition.mount( {
		project,
		shell,
		run: ( operation, ...args ) => runFromUi( project, operation, ...args ),
		watch: ( selector, fn, options ) => void cleanups.push( subscribe( project, selector, fn, options ) ),
		onCleanup: ( fn ) => void cleanups.push( fn ),
	} ) ?? {};
	const root = mounted.root ?? null;
	const host = root && definition.dialog ? dialogHost( definition.dialog, root, () => mounted.shown?.() )
		: root && definition.spec ? dockedHost( shell, definition.id, definition.spec, root )
			: null;
	const entry: PanelEntry = { definition, mounted, host, cleanups, owner };
	shell.panels.set( definition.id, entry );
	return entry;

}

export function destroyPanel( shell: Shell, id: string ): void {

	const entry = shell.panels.get( id );
	if ( ! entry ) return;
	shell.panels.delete( id );
	for ( const cleanup of entry.cleanups.splice( 0 ) ) cleanup();
	entry.mounted.destroy?.();
	entry.host?.destroy();

}

export const panelVisible = ( shell: Shell, id: string ): boolean => Boolean( shell.panels.get( id )?.host?.visible() );

/** true shows, false hides, nothing flips. Returns false when there is no such panel. */
export function togglePanel( shell: Shell, id: string, show?: boolean ): boolean {

	const host = shell.panels.get( id )?.host;
	if ( ! host ) return false;
	host.show( show ?? ! host.visible() );
	return true;

}

/** Shows a panel ({ show: false } hides it) and hands it the data. */
export function requestPanel( shell: Shell, id: string, data: Record<string, unknown> = {} ): boolean {

	const entry = shell.panels.get( id );
	if ( ! entry ) return false;
	entry.host?.show( data.show !== false );
	entry.mounted.request?.( data );
	return true;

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
