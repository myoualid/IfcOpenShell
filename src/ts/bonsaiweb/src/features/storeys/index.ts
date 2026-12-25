// This file was generated with the assistance of an AI coding tool.

import { addStorey, listStoreys } from 'ifcopenshell/toolkit/placement';
import { getDecomposition } from 'ifcopenshell/util/element';
import type { Feature } from '../../core/feature.js';
import { number, text } from '../../core/input.js';
import { get } from '../../model/find.js';

export const storeys: Feature = {
	actions: [ {
		id: 'read-storeys',
		about: 'Gives the storeys, the lowest first: guid, name and elevation in metres. New elements go to the active one.',
		run: ( { session, storey } ) => listStoreys( session.file ).map( ( row ) => ( { ...row, active: row.guid === storey.value } ) ),
	}, {
		id: 'add-storey',
		about: 'Adds a storey and makes it the active one. Gives its id.',
		input: { name: text( 'Its name' ), elevation: number( 'In metres' ) },
		run: ( { session, storey }, { name, elevation } ) => storey.value = session.edit( 'Add a storey', ( file ) => addStorey( file, { name, elevation } ).GlobalId as string ),
	}, {
		id: 'use-storey',
		about: 'Makes a storey the active one: new elements go there.',
		input: { id: text( 'The id of the storey' ) },
		run: ( { session, storey }, { id } ) => { storey.value = get( session.file, id ).GlobalId; },
	} ],
	panel: {
		id: 'storeys', title: 'Storeys', wide: true, icon: 'layers',
		show( app ) {

			const rows = listStoreys( app.session.file );
			const elements = ( guid: string ) => [ ...getDecomposition( get( app.session.file, guid ) ) ].map( ( element ) => element.GlobalId as string );
			return [ {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Name', edit: 'text' }, { id: 'elevation', label: 'Elevation' }, { id: 'count', label: 'Elements', digits: 0 } ],
					rows: rows.map( ( { guid, name, elevation } ) => ( { id: guid, cells: { name, elevation, count: elements( guid ).length } } ) ),
					current: app.storey.value,
				} },
				onRow: ( id ) => app.run( 'use-storey', { id } ),
				onChange: ( { id, value } ) => app.session.edit( 'Rename a storey', ( file ) => { file.byGuid( id ).Name = value; } ),
			}, {
				tag: 'ui-bar',
				set: { items: [ { id: 'add', label: 'Add', icon: 'add', text: true, help: 'A storey, 3 m over the last one' }, { id: 'only', label: 'Only this one', icon: 'center_focus_strong', text: true, enabled: app.storey.value !== '' }, { id: 'all', label: 'Show all', icon: 'visibility' } ] },
				onAction( id ) {

					if ( id === 'add' ) app.run( 'add-storey', { name: `Storey ${ rows.length }`, elevation: ( rows.at( - 1 )?.elevation ?? - 3 ) + 3 } );
					else app.host.only( id === 'only' ? elements( app.storey.value ) : null );

				},
			}, { tag: 'p', set: { textContent: 'New elements go to the marked storey.' } } ];

		},
	},
};
