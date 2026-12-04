// This file was generated with the assistance of an AI coding tool.
//
// Panels and plugins: plain records, and the data a plugin keeps in the
// project.
//
//   export default definePanel( {
//       id: 'counts',
//       spec: { position: 'right', label: 'Counts', icon: 'tag' },
//       mount( { project, watch } ) {
//           const root = new Text( '' );
//           watch( ( p ) => p.current.selection, ( ids ) => root.setValue( `${ ids.length } selected` ), { immediate: true } );
//           return { root };
//       },
//   } );
//
//   export const counts = definePlugin( {
//       id: 'counts', name: 'Counts',
//       saved: { version: 1, initial: { pinned: [] } },
//       panels: [ () => import( './panel.js' ) ],
//       ribbon: { tab: 'Review', group: 'Counts', buttons: [ { label: 'Pin', icon: 'push_pin', run: pin } ] },
//   } );
//
//   const pins = pluginSaved( project, counts );            // its initial data until set
//   setPluginSaved( project, counts, { pinned: [ ...pins.pinned, guid ] } );
//
// A plugin's saved data goes in the project file (.bonsaiweb.json, never the
// .ifcfed) with the version of the plugin that wrote it; undo records it as
// any other change. Its working state is in current and is never written.

import { update } from '../project/project.js';
import type { Project } from '../project/types.js';
import type { PanelDefinition, PluginDefinition } from './types.js';

const PLUGIN_ID = /^[a-z][a-z0-9-]*$/;

/**
 * Checks a panel and freezes it. A panel module exports one as default.
 *
 * ```ts
 * export default definePanel( {
 * 	id: 'counts',
 * 	spec: { position: 'right', label: 'Counts', icon: 'tag' },
 * 	mount( { project, watch } ) { … },
 * } );
 * ```
 */
export function definePanel( definition: PanelDefinition ): PanelDefinition {

	if ( ! definition.id ) throw new TypeError( 'definePanel: a panel needs an id' );
	return Object.freeze( { ...definition } );

}

/** Checks a plugin and freezes it. Its id is lowercase-with-dashes. */
export function definePlugin<S = unknown>( definition: PluginDefinition<S> ): PluginDefinition<S> {

	if ( ! PLUGIN_ID.test( definition.id ) ) throw new TypeError( `definePlugin: "${ definition.id }" is not an id in lowercase-with-dashes` );
	return Object.freeze( { ...definition } );

}

// WHAT A PLUGIN KEEPS

interface SavedEntry {
	version: number;
	data: unknown;
}

const isEntry = ( value: unknown ): value is SavedEntry => typeof value === 'object' && value !== null && 'version' in value && 'data' in value;

/** The saved data of a plugin; its initial data when none was saved by this version. */
export function pluginSaved<S>( project: Project, plugin: PluginDefinition<S> ): S {

	if ( ! plugin.saved ) throw new Error( `pluginSaved: the plugin "${ plugin.id }" saves nothing` );
	const entry = project.saved.plugins[ plugin.id ];
	return isEntry( entry ) && entry.version === plugin.saved.version ? entry.data as S : plugin.saved.initial;

}

/** Sets the saved data of a plugin: it goes in the project file. One revision. */
export function setPluginSaved<S>( project: Project, plugin: PluginDefinition<S>, data: S ): void {

	if ( ! plugin.saved ) throw new Error( `setPluginSaved: the plugin "${ plugin.id }" saves nothing` );
	const version = plugin.saved.version;
	update( project, ( draft ) => {

		draft.saved.plugins[ plugin.id ] = { version, data };

	} );

}

/** The working state of a plugin, or `initial` when it has none. */
export function pluginCurrent<C>( project: Project, plugin: PluginDefinition, initial: C ): C {

	return ( project.current.plugins[ plugin.id ] as C | undefined ) ?? initial;

}

/** Sets the working state of a plugin: it is never saved. */
export function setPluginCurrent<C>( project: Project, plugin: PluginDefinition, data: C ): void {

	update( project, ( draft ) => {

		draft.current.plugins[ plugin.id ] = data;

	} );

}
