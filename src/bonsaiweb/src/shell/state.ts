// This file was generated with the assistance of an AI coding tool.
//
// What a page does with a shell once it is up: show and hide panels, change
// the work mode, remove the shell. Nothing here needs the gui code, so the
// main entry gives these at once and loads the gui only in createShell().
//
//   togglePanel( shell, 'settings' );          // show or hide
//   togglePanel( shell, 'properties', true );  // show
//   requestPanel( shell, 'counts', { guid } ); // show it and hand it data

import type { Shell } from './types.js';

/** true when the panel `id` is mounted and shows. */
export function panelVisible( shell: Shell, id: string ): boolean {

	return Boolean( shell.panels.get( id )?.host?.visible() );

}

/** true shows, false hides, nothing flips. Returns false when there is no such panel. */
export function togglePanel( shell: Shell, id: string, show?: boolean ): boolean {

	const host = shell.panels.get( id )?.host;
	if ( ! host ) return false;
	host.show( show ?? ! host.visible() );
	return true;

}

/** Shows a panel ({ show: false } hides it) and hands it the data. Returns false when there is no such panel. */
export function requestPanel( shell: Shell, id: string, data: Record<string, unknown> = {} ): boolean {

	const entry = shell.panels.get( id );
	if ( ! entry ) return false;
	entry.host?.show( data.show !== false );
	entry.mounted.request?.( data );
	return true;

}

/** Shows the ribbon groups of the work mode `id` and hides the others. */
export function setWorkMode( shell: Shell, id: string ): void {

	shell.workMode = id;
	for ( const group of shell.ribbon.buttons ) {

		for ( const node of [ group, ...group.children ] ) {

			const element = document.getElementById( node.id );
			if ( element && node.workMode ) element.hidden = node.workMode !== id;

		}

	}

}

/** Unmounts the panel `id`: its watches end and its host goes. */
export function destroyPanel( shell: Shell, id: string ): void {

	const entry = shell.panels.get( id );
	if ( ! entry ) return;
	shell.panels.delete( id );
	for ( const cleanup of entry.cleanups.splice( 0 ) ) cleanup();
	entry.mounted.destroy?.();
	entry.host?.destroy();

}

/** Removes the shell from the page. The project and the engine stay. */
export function destroyShell( shell: Shell ): void {

	for ( const id of [ ...shell.panels.keys() ] ) destroyPanel( shell, id );
	for ( const cleanup of shell.cleanups.splice( 0 ).reverse() ) cleanup();
	shell.layout.destroy();
	shell.world.dom?.remove();
	shell.project = null;

}
