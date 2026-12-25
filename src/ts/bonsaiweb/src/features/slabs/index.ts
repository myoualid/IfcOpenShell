// This file was generated with the assistance of an AI coding tool.

import { addSlab, addType } from 'ifcopenshell/toolkit/model';
import type { Feature } from '../../core/feature.js';
import { points } from '../../core/input.js';
import { get } from '../../model/find.js';
import { outlineTool } from '../../tools/outline.js';

const tool = outlineTool( 'slab', ( app, outline ) => app.run( 'add-slab', { outline: outline.flat() } ) );

export const slabs: Feature = {
	actions: [ {
		id: 'add-slab',
		about: 'Adds a slab on the active storey, with its top at the level of the storey. Gives its id.',
		input: { outline: points( 'The corners' ) },
		run: ( { session, storey }, { outline } ) => session.edit( 'Add a slab', ( file ) => {

			const type = file.byType( 'IfcSlabType' )[ 0 ] ?? addType( file, { ifcClass: 'IfcSlabType', name: 'Slab 200', layers: [ { material: 'Concrete', thickness: 0.2 } ] } );
			const corners = Array.from( { length: outline.length / 2 }, ( _, i ) => [ outline[ 2 * i ], outline[ 2 * i + 1 ] ] as const );
			return addSlab( file, { type, outline: corners, storey: get( file, storey.value ) } ).GlobalId;

		} ),
	}, {
		id: 'slab', label: 'Slab', key: '2', text: true,
		icon: '<svg viewBox="0 0 24 24"><path d="M2 11.5 12 6.5 22 11.5 12 16.5Z"/><path d="M2 11.5V14.5L12 19.5 22 14.5V11.5M12 16.5V19.5"/></svg>',
		run: ( app ) => { app.tool.value = { tool, state: tool.start }; }, isOn: ( app ) => app.tool.value?.tool === tool,
	} ],
};
