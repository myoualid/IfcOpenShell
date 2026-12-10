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
 * Gives a panel its type. A panel module exports one as default.
 */
export function definePanel( definition: PanelDefinition ): PanelDefinition {

	return definition;

}

/** Gives a plugin its type. Its id is lowercase-with-dashes. */
export function definePlugin<S = unknown>( definition: PluginDefinition<S> ): PluginDefinition<S> {

	return definition;

}

// WHAT A PLUGIN KEEPS

interface DataEntry {
	version: number;
	data: unknown;
}

const isEntry = ( value: unknown ): value is DataEntry => typeof value === 'object' && value !== null && 'version' in value && 'data' in value;

/** The data of a plugin; its initial data when this version of the plugin wrote none. */
export function pluginData<S>( context: Context, plugin: PluginDefinition<S> ): S {

	if ( ! plugin.data ) throw new Error( `pluginData: the plugin "${ plugin.id }" keeps no data` );
	const entry = context.plugins[ plugin.id ];
	return isEntry( entry ) && entry.version === plugin.data.version ? entry.data as S : plugin.data.initial;

}

/** Sets the data of a plugin: a save writes it in the .bonsaiweb.json. One revision. */
export function setPluginData<S>( context: Context, plugin: PluginDefinition<S>, data: S ): void {

	if ( ! plugin.data ) throw new Error( `setPluginData: the plugin "${ plugin.id }" keeps no data` );
	const version = plugin.data.version;
	update( context, ( draft ) => {

		draft.plugins[ plugin.id ] = { version, data };

	} );

}
