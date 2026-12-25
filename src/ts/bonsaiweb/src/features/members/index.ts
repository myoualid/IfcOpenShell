// This file was generated with the assistance of an AI coding tool.

import { addBeam, addColumn, addType } from 'ifcopenshell/toolkit/model';
import type { Feature } from '../../core/feature.js';
import { maybe, number, point } from '../../core/input.js';
import { get } from '../../model/find.js';
import { lineTool } from '../../tools/line.js';
import { spotTool } from '../../tools/spot.js';

const columnTool = spotTool( 'column', 'Click where it stands', ( app, { at } ) => app.run( 'add-column', { at } ) );
const beamTool = lineTool( 'beam', ( app, { from, to } ) => app.run( 'add-beam', { from, to } ) );

export const members: Feature = {
	actions: [ {
		id: 'add-column',
		about: 'Adds a column on the active storey. Gives its id.',
		input: { at: point( 'Where it stands' ), height: maybe( number( 'In metres. 3 when you leave it out' ) ) },
		run: ( { session, storey }, { at, height = 3 } ) => session.edit( 'Add a column', ( file ) => {

			const type = file.byType( 'IfcColumnType' )[ 0 ] ?? addType( file, { ifcClass: 'IfcColumnType', name: 'Column 300 x 300' } );
			return addColumn( file, { type, at, height, storey: get( file, storey.value ) } ).GlobalId;

		} ),
	}, {
		id: 'column', label: 'Column', key: '5', text: true,
		icon: '<svg viewBox="0 0 24 24"><path d="M7.5 5 12 2.8 16.5 5 12 7.2Z"/><path d="M7.5 5V19L12 21.2 16.5 19V5M12 7.2V21.2"/></svg>',
		run: ( app ) => { app.tool.value = { tool: columnTool, state: columnTool.start }; }, isOn: ( app ) => app.tool.value?.tool === columnTool,
	}, {
		id: 'add-beam',
		about: 'Adds a straight beam over the active storey. Gives its id.',
		input: { from: point( 'Where it starts' ), to: point( 'Where it ends' ), height: maybe( number( 'Its top above the storey, in metres. 3 when you leave it out' ) ) },
		run: ( { session, storey }, { from, to, height = 3 } ) => session.edit( 'Add a beam', ( file ) => {

			const type = file.byType( 'IfcBeamType' )[ 0 ] ?? addType( file, { ifcClass: 'IfcBeamType', name: 'IPE300' } );
			return addBeam( file, { type, start: from, end: to, height, storey: get( file, storey.value ) } ).GlobalId;

		} ),
	}, {
		id: 'beam', label: 'Beam', key: '6', text: true,
		icon: '<svg viewBox="0 0 24 24"><path d="M2 13.5 6.5 15.7V21L2 18.8Z"/><path d="M2 13.5 17.5 4 22 6.2 6.5 15.7M22 6.2V11.5L6.5 21"/></svg>',
		run: ( app ) => { app.tool.value = { tool: beamTool, state: beamTool.start }; }, isOn: ( app ) => app.tool.value?.tool === beamTool,
	} ],
};
