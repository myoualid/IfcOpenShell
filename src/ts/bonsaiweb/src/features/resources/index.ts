// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { addCostValue, editCostValue } from 'ifcopenshell/api/cost';
import { addResource, addResourceQuantity, addResourceTime, editResource, editResourceQuantity, editResourceTime, removeResource } from 'ifcopenshell/api/resource';
import { assignProcess } from 'ifcopenshell/api/sequence';
import { listResources, timeUnit } from 'ifcopenshell/toolkit/resource';
import type { Feature } from '../../core/feature.js';
import { choice, maybe, number, text } from '../../core/input.js';
import { remember } from '../../core/session.js';
import { signal } from '../../core/signal.js';
import { get } from '../../model/find.js';

const KINDS = { labour: 'IfcLaborResource', equipment: 'IfcConstructionEquipmentResource', material: 'IfcConstructionMaterialResource' };
type Kind = keyof typeof KINDS;
const kindOf = ( ifcClass: string ) => ( Object.keys( KINDS ) as Kind[] ).find( ( kind ) => KINDS[ kind ] === ifcClass ) ?? ifcClass.slice( 3 );
const currentOf = remember( () => signal( '' ) );

/** Writes how much of a resource there is, and what one hour or one cubic metre of it costs. */
function price( file: File, id: string, amount: number | undefined, rate: number | undefined ): void {

	const resource = get( file, id );
	const isMaterial = resource.isA( KINDS.material );
	if ( rate !== undefined ) editCostValue( file, resource.BaseCosts?.[ 0 ] ?? addCostValue( file, resource ), { AppliedValue: rate, UnitBasis: isMaterial ? null : { ValueComponent: 1, UnitComponent: timeUnit( file, 'hour' ) } } );
	if ( amount !== undefined && isMaterial ) editResourceQuantity( file, resource.BaseQuantity ?? addResourceQuantity( file, resource, { ifcClass: 'IfcQuantityVolume' } ), { VolumeValue: amount } );
	if ( amount !== undefined && ! isMaterial ) editResourceTime( file, resource.Usage ?? addResourceTime( file, resource ), { ScheduleWork: `PT${ amount }H` } );

}

export const resources: Feature = {
	actions: [ {
		id: 'read-resources',
		about: 'Gives the people, the equipment and the material of the project, with their hours or quantity, their rates and what they cost.',
		run: ( { session } ) => listResources( session.file ),
	}, {
		id: 'add-resource',
		about: 'Adds people, equipment or a material. Gives its id.',
		input: { kind: choice( 'What it is', Object.keys( KINDS ) ), name: text( 'Its name' ), amount: maybe( number( 'Hours of work, or cubic metres of a material' ) ), rate: maybe( number( 'The cost of one hour or one cubic metre' ) ), task: maybe( text( 'The id of the task that uses it' ) ) },
		run: ( { session }, { kind, name, amount, rate, task } ) => currentOf( session ).value = session.edit( 'Add a resource', ( file ) => {

			const resource = addResource( file, { ifcClass: KINDS[ kind as Kind ], name } );
			price( file, resource.GlobalId, amount, rate );
			if ( task ) assignProcess( file, get( file, task ), resource );
			return resource.GlobalId as string;

		} ),
	}, {
		id: 'edit-resource',
		about: 'Changes the name, the amount or the rate of a resource.',
		input: { id: text( 'The id of the resource' ), name: maybe( text( 'Its name' ) ), amount: maybe( number( 'Hours of work, or cubic metres of a material' ) ), rate: maybe( number( 'The cost of one hour or one cubic metre' ) ) },
		run: ( { session }, { id, name, amount, rate } ) => { session.edit( 'Change a resource', ( file ) => {

			if ( name !== undefined ) editResource( file, get( file, id ), { Name: name } );
			price( file, id, amount, rate );

		} ); },
	}, {
		id: 'delete-resource',
		about: 'Deletes a resource.',
		input: { id: text( 'The id of the resource' ) },
		run: ( { session }, { id } ) => { session.edit( 'Delete a resource', ( file ) => removeResource( file, get( file, id ) ) ); },
	} ],
	panel: {
		id: 'resources', title: 'Resources', icon: 'groups', wide: true,
		show( app ) {

			const rows = listResources( app.session.file );
			const current = currentOf( app.session );
			const total = rows.filter( ( { parent } ) => ! parent ).reduce( ( sum, { cost } ) => sum + cost, 0 );
			return [ {
				tag: 'ui-bar',
				set: { items: [ { id: 'labour', label: 'People', icon: 'person_add', text: true }, { id: 'equipment', label: 'Equipment', icon: 'front_loader', text: true }, { id: 'material', label: 'Material', icon: 'grain', text: true }, { id: 'delete', label: 'Delete', icon: 'delete', enabled: rows.some( ( { id } ) => id === current.value ) } ] },
				onAction: ( id ) => id === 'delete' ? app.run( 'delete-resource', { id: current.value } ) : app.run( 'add-resource', { kind: id, name: { labour: 'Worker', equipment: 'Machine', material: 'Concrete' }[ id as Kind ], amount: 8, rate: 0 } ),
			}, {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Name', edit: 'text' }, { id: 'kind', label: 'Kind' }, { id: 'amount', label: 'Hours or m³', edit: 'number' }, { id: 'rate', label: 'Rate', edit: 'number' }, { id: 'cost', label: 'Cost' } ],
					rows: [
						...rows.map( ( { id, name, depth, ifcClass, hours, quantity, rates, cost } ) => ( { id, level: depth, fixed: Object.values( KINDS ).includes( ifcClass ) ? [] : [ 'amount', 'rate' ], cells: { name, kind: kindOf( ifcClass ), amount: hours ?? quantity?.value, rate: rates[ 0 ]?.value, cost } } ) ),
						...rows.length ? [ { id: 'total', strong: true, fixed: [ 'name', 'amount', 'rate' ], cells: { name: 'Total', cost: total } } ] : [],
					],
					current: current.value,
				} },
				onRow: ( id ) => { current.value = id; },
				onChange: ( { id, column, value } ) => app.run( 'edit-resource', { id, [ column! ]: value } ),
			} ];

		},
	},
};
