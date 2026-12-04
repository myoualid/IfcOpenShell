// This file was generated with the assistance of an AI coding tool.
//
// A plugin for the browser tests: a panel that counts the selection, an
// operation that pins it, a ribbon group, and the pins in the project file.

import { definePanel, definePlugin, pluginSaved, setPluginSaved } from '../../../../dist/shell.js';

export const counts = definePlugin( {
	id: 'counts',
	name: 'Counts',
	saved: { version: 1, initial: { pinned: 0 } },
	operations: async () => {

		const { defineOperation } = await import( '../../../../dist/catalog.js' );
		return { default: [ defineOperation( {
			id: 'counts.pin',
			label: 'Pin Selection',
			undoable: true,
			run: ( project ) => setPluginSaved( project, counts, { pinned: project.current.selection.length } ),
		} ) ] };

	},
	panels: [ async () => ( { default: definePanel( {
		id: 'counts',
		spec: { position: 'right', label: 'Counts', icon: 'tag' },
		mount( { watch } ) {

			// what the layout takes as a gui Control
			const root = {
				dom: document.createElement( 'div' ),
				add: () => root,
				addClass( name ) {

					root.dom.classList.add( name );
					return root;

				},
			};
			root.dom.id = 'counts-text';
			watch( ( p ) => [ p.current.selection, pluginSaved( p, counts ) ], ( [ ids, saved ] ) => {

				root.dom.textContent = `${ ids.length } selected, ${ saved.pinned } pinned`;

			}, { immediate: true } );
			return { root };

		},
	} ) } ) ],
	ribbon: { tab: 'Review', group: 'Counts', buttons: [ { operation: 'counts.pin', icon: 'push_pin' }, { panel: 'counts' } ] },
} );
