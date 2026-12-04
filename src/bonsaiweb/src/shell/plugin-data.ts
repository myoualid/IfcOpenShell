// This file was generated with the assistance of an AI coding tool.
//
// What a plugin keeps in the project. Its saved data goes in the project
// file (.bonsaiweb.json, never the .ifcfed) with the version of the plugin
// that wrote it; undo records it as any other change. Its working state is
// in current and is never written.
//
//   const pins = pluginSaved( project, counts );            // its initial data until set
//   setPluginSaved( project, counts, { pinned: [ ...pins.pinned, guid ] } );

import { update } from '../project/index.js';
import type { Project } from '../project/index.js';
import type { PluginDefinition } from './types.js';

interface SavedEntry {
	version: number;
	data: unknown;
}

const isEntry = ( value: unknown ): value is SavedEntry => typeof value === 'object' && value !== null && 'version' in value && 'data' in value;

// The saved data of a plugin; its initial data when none was saved by this version.
export function pluginSaved<S>( project: Project, plugin: PluginDefinition<S> ): S {

	if ( ! plugin.saved ) throw new Error( `pluginSaved: the plugin "${ plugin.id }" saves nothing` );
	const entry = project.saved.plugins[ plugin.id ];
	return isEntry( entry ) && entry.version === plugin.saved.version ? entry.data as S : plugin.saved.initial;

}

export function setPluginSaved<S>( project: Project, plugin: PluginDefinition<S>, data: S ): void {

	if ( ! plugin.saved ) throw new Error( `setPluginSaved: the plugin "${ plugin.id }" saves nothing` );
	const version = plugin.saved.version;
	update( project, ( draft ) => {

		draft.saved.plugins[ plugin.id ] = { version, data };

	} );

}

// The working state of a plugin, or `initial` when it has none.
export function pluginCurrent<C>( project: Project, plugin: PluginDefinition, initial: C ): C {

	return ( project.current.plugins[ plugin.id ] as C | undefined ) ?? initial;

}

export function setPluginCurrent<C>( project: Project, plugin: PluginDefinition, data: C ): void {

	update( project, ( draft ) => {

		draft.current.plugins[ plugin.id ] = data;

	} );

}
