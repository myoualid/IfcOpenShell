// This file was generated with the assistance of an AI coding tool.
//
// What a page does with a shell once it is up: show and hide panels, change
// the work mode, remove the shell. Nothing here imports the gui code, so
// the main entry gives these at once and loads the gui only in createShell().

import type { Shell } from './types.js';

/**
 * true when the panel `id` is mounted and shows.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, panelVisible, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );
 *
 * console.log( panelVisible( shell, 'properties' ) );   // true
 * ```
 */
export function panelVisible( shell: Shell, id: string ): boolean {

	return Boolean( shell.panels.get( id )?.host?.visible() );

}

/**
 * true shows, false hides, nothing flips. Returns false when there is no such panel.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, showContext, togglePanel } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );
 *
 * togglePanel( shell, 'spatial' );          // hide it when it is shown, show it when it is hidden
 * togglePanel( shell, 'settings', true );   // show
 * ```
 */
export function togglePanel( shell: Shell, id: string, show?: boolean ): boolean {

	const host = shell.panels.get( id )?.host;
	if ( ! host ) return false;
	host.show( show ?? ! host.visible() );
	return true;

}

/**
 * Shows a panel ({ show: false } hides it) and hands it the data. Returns false when there is no such panel.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, definePanel, requestPanel, showContext, BUILT_IN_PANELS } from '@aeco-dev/bonsaiweb';
 *
 * const notePanel = definePanel( {
 * 	id: 'note',
 * 	spec: { position: 'right', label: 'Note', icon: 'notes' },
 * 	mount() {
 *
 * 		const root = document.createElement( 'p' );
 * 		return { root, request: ( data ) => void ( root.textContent = String( data.text ) ) };
 *
 * 	},
 * } );
 *
 * const shell = await createShell( document.body );
 * const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
 * await showContext( shell, context, { panels: [ ...BUILT_IN_PANELS, async () => ( { default: notePanel } ) ] } );
 *
 * requestPanel( shell, 'note', { text: 'Check the stair' } );   // shows the panel and calls its request()
 * requestPanel( shell, 'properties', { show: false } );          // hides a panel
 * ```
 */
export function requestPanel( shell: Shell, id: string, data: Record<string, unknown> = {} ): boolean {

	const entry = shell.panels.get( id );
	if ( ! entry ) return false;
	entry.host?.show( data.show !== false );
	entry.mounted.request?.( data );
	return true;

}

/**
 * Shows the ribbon groups of the work mode `id` and hides the others.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, setWorkMode, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );
 *
 * setWorkMode( shell, 'View' );   // the ribbon tab: Federation, Navigate or View
 * ```
 */
export function setWorkMode( shell: Shell, id: string ): void {

	shell.workspace.ribbon.select( id );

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

/**
 * Removes the shell from the page. The context and the engine stay.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, destroyEngine, destroyShell, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body );
 * const engine = await createEngine( shell.canvas, { assets: '/bonsai/' } );
 * await showContext( shell, createContext( engine ) );
 *
 * destroyShell( shell );    // removes the panels, the ribbon and the listeners
 * destroyEngine( engine );
 * ```
 */
export function destroyShell( shell: Shell ): void {

	for ( const id of [ ...shell.panels.keys() ] ) destroyPanel( shell, id );
	for ( const cleanup of shell.cleanups.splice( 0 ).reverse() ) cleanup();
	shell.workspace.destroy();
	shell.context = null;

}
