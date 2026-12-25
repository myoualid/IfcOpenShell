// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { setProperties } from 'ifcopenshell/toolkit/model';
import { getContainer, getPsets, getType } from 'ifcopenshell/util/element';
import type { Field } from 'ui-kit';
import type { Feature } from '../../core/feature.js';
import { text } from '../../core/input.js';
import { get, selectedElements } from '../../model/find.js';

/** The property sets of an element as fields. Those of BonsaiWeb and Bonsai itself, such as BBIM_Door, are not for the person. */
const readSets = ( file: File, guid: string ): Field[] => Object.entries( getPsets( get( file, guid ) ) ).filter( ( [ set ] ) => ! set.startsWith( 'BBIM_' ) ).flatMap( ( [ set, { id, ...values } ] ) => Object.entries( values ).map( ( [ name, value ] ): Field => ( {
	id: JSON.stringify( [ set, name ] ), group: set, label: name, value,
	// quantities come from the shape, and a value of a list or a table has no field yet
	kind: set.startsWith( 'Qto_' ) || typeof value === 'object' && value !== null ? undefined : typeof value === 'boolean' ? 'switch' : typeof value === 'number' ? 'number' : 'text',
} ) ) );

export const properties: Feature = {
	actions: [ {
		id: 'read-properties',
		about: 'Gives the properties and the quantities of one element.',
		input: { id: text( 'The id of the element' ) },
		run: ( { session }, { id } ) => readSets( session.file, id ).map( ( { group, label, value } ) => ( { set: group, name: label, value } ) ),
	}, {
		id: 'set-property',
		about: 'Sets one property of an element, such as FireRating in Pset_WallCommon.',
		input: { id: text( 'The id of the element' ), set: text( 'The property set' ), name: text( 'The property' ), value: text( 'The new value' ) },
		run: ( { session }, { id, set, name, value } ) => { session.edit( `Change ${ name }`, ( file ) => setProperties( file, get( file, id ), set, { [ name ]: value } ) ); },
	} ],
	panel: {
		id: 'properties', title: 'Properties',
		show( app ) {

			const { session, active, federation } = app;
			const [ first, ...more ] = selectedElements( app );
			const element = first?.element;
			if ( ! element || more.length ) return [ { tag: 'p', set: { textContent: element ? `${ more.length + 1 } elements are selected.` : 'Click an element to see its properties.' } } ];
			const guid: string = element.GlobalId;
			const elsewhere = first.model !== active.value && federation.value.models.find( ( { id } ) => id === first.model );
			const about: Field[] = [
				...elsewhere ? [ { id: 'model', label: 'Model', value: elsewhere.display_name } ] : [],
				{ id: 'name', label: 'Name', value: element.Name, kind: elsewhere ? undefined : 'text' },
				{ id: 'class', label: 'Class', value: element.isA() },
				{ id: 'type', label: 'Type', value: getType( element )?.Name },
				{ id: 'storey', label: 'Storey', value: getContainer( element )?.Name },
			];
			const sets = readSets( element.file()!, guid );
			return [ ...elsewhere ? [ {
				tag: 'ui-bar' as const,
				set: { items: [ { id: 'use', label: 'Work in this model', icon: 'edit', text: true, help: 'It becomes the active model, and you can change it' } ] },
				onAction: () => app.run( 'use-model', { id: elsewhere.id } ),
			} ] : [], {
				tag: 'ui-fields',
				set: { fields: [ ...about.filter( ( { kind, value } ) => kind || value ), ...elsewhere ? sets.map( ( field ) => ( { ...field, kind: undefined } ) ) : sets ] },
				onChange: ( { id, value } ) => session.edit( 'Change a property', ( file ) => {

					if ( id === 'name' ) return void ( file.byGuid( guid ).Name = value );
					const [ set, name ] = JSON.parse( id );
					setProperties( file, file.byGuid( guid ), set, { [ name ]: value } );

				} ),
			} ];

		},
	},
};
