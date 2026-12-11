// This file was generated with the assistance of an AI coding tool.
//
// Panels and plugins: plain records, and the data a plugin keeps in the
// context.
//
// A plugin's data goes in the .bonsaiweb.json (never the .ifcfed) with the
// version of the plugin that wrote it. Undo records it as any other change.

import { update } from '../context/context.js';
import type { Context } from '../context/types.js';
import type { PanelDefinition, PluginDefinition } from './types.js';

/**
 * Returns the panel definition as it is, with its TypeScript type. A panel
 * module exports one as its default export.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, definePanel, showContext, BUILT_IN_PANELS } from '@aeco-dev/bonsaiweb';
 *
 * const countPanel = definePanel( {
 * 	id: 'count',
 * 	spec: { position: 'right', label: 'Count', icon: 'tag' },
 * 	mount( { watch } ) {
 *
 * 		const root = document.createElement( 'p' );
 * 		watch( ( context ) => context.selection.length, ( count ) => {
 *
 * 			root.textContent = `${ count } selected`;
 *
 * 		}, { immediate: true } );
 * 		return { root };
 *
 * 	},
 * } );
 *
 * const shell = await createShell( document.body );
 * const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
 * await showContext( shell, context, { panels: [ ...BUILT_IN_PANELS, async () => ( { default: countPanel } ) ] } );
 * ```
 */
export function definePanel( definition: PanelDefinition ): PanelDefinition {

	return definition;

}

/**
 * Returns the plugin definition as it is, with its TypeScript type. Give the
 * plugin an id in lowercase-with-dashes.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, definePanel, definePlugin, pluginData, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const notesPanel = definePanel( {
 * 	id: 'notes',
 * 	spec: { position: 'right', label: 'Notes', icon: 'notes' },
 * 	mount( { watch } ) {
 *
 * 		const root = document.createElement( 'pre' );
 * 		watch( ( context ) => pluginData( context, notes ).text, ( text ) => void ( root.textContent = text ), { immediate: true } );
 * 		return { root };
 *
 * 	},
 * } );
 *
 * // the data is in the context: a save writes it, undo covers it
 * const notes = definePlugin( {
 * 	id: 'notes',
 * 	data: { version: 1, initial: { text: '' } },
 * 	panels: [ async () => ( { default: notesPanel } ) ],
 * 	ribbon: { tab: 'Review', group: 'Notes', buttons: [ { panel: 'notes', icon: 'notes', label: 'Notes' } ] },
 * } );
 *
 * const shell = await createShell( document.body );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ), { plugins: [ notes ] } );
 * ```
 */
export function definePlugin<S = unknown>( definition: PluginDefinition<S> ): PluginDefinition<S> {

	return definition;

}

// WHAT A PLUGIN KEEPS

interface DataEntry {
	version: number;
	data: unknown;
}

const isEntry = ( value: unknown ): value is DataEntry => typeof value === 'object' && value !== null && 'version' in value && 'data' in value;

/**
 * Returns the data of a plugin. When the context has no data from this version
 * of the plugin, returns `data.initial`.
 *
 * @example
 * ```ts
 * import { createContext, definePlugin, pluginData } from '@aeco-dev/bonsaiweb';
 *
 * const notes = definePlugin( { id: 'notes', data: { version: 1, initial: { text: '' } } } );
 *
 * const context = createContext();
 * console.log( pluginData( context, notes ) );   // { text: '' }: the initial data until a change
 * ```
 */
export function pluginData<S>( context: Context, plugin: PluginDefinition<S> ): S {

	if ( ! plugin.data ) throw new Error( `pluginData: the plugin "${ plugin.id }" keeps no data` );
	const entry = context.plugins[ plugin.id ];
	return isEntry( entry ) && entry.version === plugin.data.version ? entry.data as S : plugin.data.initial;

}

/**
 * Sets the data of a plugin. A save writes it in the .bonsaiweb.json. It is one
 * undo step.
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, definePlugin, pluginData, setPluginData, undo } from '@aeco-dev/bonsaiweb';
 *
 * const notes = definePlugin( { id: 'notes', data: { version: 1, initial: { text: '' } } } );
 *
 * const context = createContext();
 * attachUndo( context );
 * setPluginData( context, notes, { text: 'Check the stair' } );   // one undo step; a save writes it
 * undo( context );
 * console.log( pluginData( context, notes ).text );               // ''
 * ```
 */
export function setPluginData<S>( context: Context, plugin: PluginDefinition<S>, data: S ): void {

	if ( ! plugin.data ) throw new Error( `setPluginData: the plugin "${ plugin.id }" keeps no data` );
	const version = plugin.data.version;
	update( context, ( draft ) => {

		draft.plugins[ plugin.id ] = { version, data };

	} );

}
