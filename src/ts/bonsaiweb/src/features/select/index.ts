// This file was generated with the assistance of an AI coding tool.

import { removeElement } from 'ifcopenshell/toolkit/model';
import { batch } from '../../core/signal.js';
import type { Feature } from '../../core/feature.js';
import { texts } from '../../core/input.js';
import { find, selectedElements } from '../../model/find.js';
import { ownerIn } from '../../model/links.js';

export const select: Feature = {
	actions: [ {
		id: 'read-selection',
		about: 'Gives the elements that the person has selected, and the model of each one. They mean these when they say "this" or "these".',
		run: ( app ) => selectedElements( app ).map( ( { model, element } ) => ( { id: element.GlobalId as string, name: element.Name as string | null, ifcClass: element.isA(), model } ) ),
	}, {
		id: 'select-elements',
		about: 'Selects elements, so that the person sees which ones you mean.',
		input: { ids: texts( 'The ids of the elements' ) },
		run( app, { ids } ) {

			const owners: ( string | undefined )[] = ids.map( ownerIn( app ) );
			if ( owners.includes( undefined ) ) throw new Error( `there is no element with the id "${ ids[ owners.indexOf( undefined ) ] }"` );
			batch( () => app.sessions.value.forEach( ( { selection }, model ) => { selection.value = ids.filter( ( _: string, i: number ) => owners[ i ] === model ); } ) );

		},
	}, {
		id: 'select', label: 'Select', icon: 'arrow_selector_tool', key: 'Escape',
		run: ( { tool } ) => { tool.value = null; }, isOn: ( { tool } ) => ! tool.value,
	}, {
		id: 'delete', label: 'Delete', icon: 'delete', bar: 'act', text: true, key: 'Delete',
		about: 'Deletes the elements that are selected, with the openings and what fills them.',
		isEnabled: ( { session } ) => session.selection.value.length > 0,
		run: ( { session } ) => {

			session.edit( 'Delete', ( file ) => session.selection.value.forEach( ( id ) => {

				const element = find( file, id ); // a door goes with its wall
				if ( element?.isA( 'IfcElement' ) ) removeElement( file, element );

			} ) );
			session.selection.value = [];

		},
	} ],
};
