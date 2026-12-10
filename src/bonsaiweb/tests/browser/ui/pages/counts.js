// This file was generated with the assistance of an AI coding tool.
//
// A plugin for the browser tests: a panel that counts the selection, an
// operation that pins it, a ribbon group, and the pins in the context file.

import { defineOperation, definePanel, definePlugin, pluginData, setPluginData } from '../../../../dist/index.js';

// Keeps the size of the selection in the context file: one undo step.
const pin = defineOperation( {
	id: 'pinSelection',
	label: 'Pin Selection',
	undoable: true,
	run: ( context ) => setPluginData( context, counts, { pinned: context.selection.length } ),
} );

export const counts = definePlugin( {
	id: 'counts',
	name: 'Counts',
	data: { version: 1, initial: { pinned: 0 } },
	panels: [ async () => ( { default: definePanel( {
		id: 'counts',
		spec: { position: 'right', label: 'Counts', icon: 'tag' },
		mount( { watch } ) {

			const root = document.createElement( 'div' );
			root.id = 'counts-text';
			watch( ( p ) => [ p.selection, pluginData( p, counts ) ], ( [ ids, saved ] ) => {

				root.textContent = `${ ids.length } selected, ${ saved.pinned } pinned`;

			}, { immediate: true } );
			return { root };

		},
	} ) } ) ],
	ribbon: { tab: 'Review', group: 'Counts', buttons: [ { operation: pin, icon: 'push_pin' }, { panel: 'counts' } ] },
} );
