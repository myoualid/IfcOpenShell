// This file was generated with the assistance of an AI coding tool.

import { addType, addWall } from 'ifcopenshell/toolkit/model';
import type { Feature } from '../../core/feature.js';
import { maybe, number, point } from '../../core/input.js';
import { get } from '../../model/find.js';
import { lineTool } from '../../tools/line.js';

const tool = lineTool( 'wall', ( app, { from, to } ) => app.run( 'add-wall', { from, to } ) ); // two clicks are one way to give a line

export const walls: Feature = {
	actions: [ {
		id: 'add-wall',
		about: 'Adds a straight wall on the active storey. Gives its id.',
		input: { from: point( 'Where it starts' ), to: point( 'Where it ends' ), height: maybe( number( 'In metres. 3 when you leave it out' ) ) },
		run: ( { session, storey }, { from, to, height = 3 } ) => session.edit( 'Add a wall', ( file ) => {

			const type = file.byType( 'IfcWallType' )[ 0 ] ?? addType( file, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Concrete', thickness: 0.2 } ] } );
			return addWall( file, { type, start: from, end: to, height, storey: get( file, storey.value ) } ).GlobalId;

		} ),
	}, {
		id: 'wall', label: 'Wall', key: '1', text: true, split: true,
		icon: '<svg viewBox="0 0 24 24"><path d="M3 6.5 17 12.5V21.5L3 15.5Z"/><path d="M3 6.5 7 4 21 10 17 12.5M21 10V19L17 21.5"/></svg>',
		run: ( app ) => { app.tool.value = { tool, state: tool.start }; }, isOn: ( app ) => app.tool.value?.tool === tool,
	} ],
};
