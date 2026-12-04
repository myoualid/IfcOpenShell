// This file was generated with the assistance of an AI coding tool.
//
// A panel and a plugin are plain records:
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
//   export default definePlugin( {
//       id: 'counts', name: 'Counts',
//       saved: { version: 1, initial: { pinned: [] } },
//       operations: () => import( './operations.js' ),
//       panels: [ () => import( './panel.js' ) ],
//       ribbon: { tab: 'Review', group: 'Counts', buttons: [ { operation: 'counts.pin', icon: 'push_pin' } ] },
//   } );

import type { PanelDefinition, PluginDefinition } from './types.js';

const PLUGIN_ID = /^[a-z][a-z0-9-]*$/;

export function definePanel( definition: PanelDefinition ): PanelDefinition {

	if ( ! definition.id ) throw new TypeError( 'definePanel: a panel needs an id' );
	return Object.freeze( { ...definition } );

}

export function definePlugin<S = unknown>( definition: PluginDefinition<S> ): PluginDefinition<S> {

	if ( ! PLUGIN_ID.test( definition.id ) ) throw new TypeError( `definePlugin: "${ definition.id }" is not an id in lowercase-with-dashes` );
	return Object.freeze( { ...definition } );

}
