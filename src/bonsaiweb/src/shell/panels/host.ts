// This file was generated with the assistance of an AI coding tool.
//
// Mounting panels (state.ts shows and hides them by id).
//
// A panel with a spec docks into the workspace; with a dialog spec it lives
// in a floating dialog; with neither it draws itself. Its watch() and
// onCleanup() end when it is destroyed.

import { dialog } from '@aeco-dev/gui';
import { subscribe } from '../../context/context.js';
import type { Context } from '../../context/types.js';
import { runFromUi } from '../report.js';
import type { DialogSpec, PanelDefinition, PanelEntry, PanelHost, PanelSpec, Shell } from '../types.js';

function dockedHost( shell: Shell, id: string, spec: PanelSpec, root: HTMLElement ): PanelHost {

	root.classList.add( 'bonsai-panel-body' );
	const panel = shell.workspace.addPanel( { id, dock: spec.position, label: spec.label, icon: spec.icon, title: spec.title, hidden: spec.autoShow === false }, root );
	return {
		visible: panel.shown,
		show: ( show ) => panel.show( show ),
		destroy: () => shell.workspace.removePanel( panel ),
	};

}

function dialogHost( shell: Shell, id: string, spec: DialogSpec, root: HTMLElement, shown: () => void ): PanelHost {

	// the ribbon buttons that show this panel show whether it is open
	const buttons = shell.ribbon.buttons.flatMap( ( group ) => group.children ).filter( ( control ) => control.panel === id );
	const window = dialog( { ...spec, onToggle: ( open ) => {

		for ( const control of buttons ) shell.controls.get( control.id )?.classList.toggle( 'Active', open );
		if ( open ) shown();

	} }, root );
	return {
		visible: () => window.open,
		show: ( show ) => window.toggle( show ),
		destroy: () => window.remove(),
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
	const root = mounted.root ?? null;
	const host = root && definition.dialog ? dialogHost( shell, definition.id, definition.dialog, root, () => mounted.shown?.() )
		: root && definition.spec ? dockedHost( shell, definition.id, definition.spec, root )
			: null;
	const entry: PanelEntry = { definition, mounted, host, cleanups, owner };
	shell.panels.set( definition.id, entry );
	return entry;

}
