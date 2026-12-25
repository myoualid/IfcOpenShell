// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import { addCostItem, addCostSchedule, addCostValue, assignCostItemQuantity, editCostItem, editCostValue, removeCostItem, unassignCostItemQuantity } from 'ifcopenshell/api/cost';
import { listCostItems, scheduleTotal } from 'ifcopenshell/toolkit/cost';
import { setProperties } from 'ifcopenshell/toolkit/model';
import { LINK_RULE } from 'ifcopenshell/toolkit/sync';
import { getPset, getPsets } from 'ifcopenshell/util/element';
import type { Feature } from '../../core/feature.js';
import { maybe, number, text, texts } from '../../core/input.js';
import { remember } from '../../core/session.js';
import { signal } from '../../core/signal.js';
import { get, selectedElements } from '../../model/find.js';
import { bring } from '../../model/links.js';

const currentOf = remember( () => signal( '' ) );
const rowsOf = ( file: File ) => file.byType( 'IfcCostSchedule' ).flatMap( listCostItems );

/** The quantities that all of these products have. */
function sharedQuantities( products: readonly EntityInstance[] ): string[] {

	const sets = products.map( ( product ) => new Set( Object.values( getPsets( product, { qtosOnly: true } ) ).flatMap( ( { id, ...quantities } ) => Object.keys( quantities ) ) ) );
	return sets.length ? [ ...sets.reduce( ( all, names ) => all.intersection( names ) ) ] : [];

}

export const costs: Feature = {
	actions: [ {
		id: 'read-costs',
		about: 'Gives the items of the cost schedules, with their quantity, rate and total, and the elements that they price.',
		run: ( { session } ) => rowsOf( session.file ),
	}, {
		id: 'add-cost-item',
		about: 'Adds an item to the cost schedule, and the schedule too when there is none. Gives its id.',
		input: { name: text( 'What it is' ), rate: maybe( number( 'The cost of one unit' ) ), ids: maybe( texts( 'The ids of the elements that it prices, of this model or of another one that is open' ) ), quantity: maybe( text( 'The quantity of these elements that counts, such as NetVolume. Their number when you leave it out' ) ), parent: maybe( text( 'The id of the item that it is a part of' ) ) },
		run: ( app, { name, rate, ids = [], quantity = '', parent } ) => currentOf( app.session ).value = app.session.edit( 'Add a cost item', ( file ) => {

			const where = parent ? { costItem: get( file, parent ) } : { costSchedule: file.byType( 'IfcCostSchedule' )[ 0 ] ?? addCostSchedule( file, { name: 'Budget' } ) };
			const item = addCostItem( file, where );
			editCostItem( file, item, { Name: name } );
			if ( rate !== undefined ) editCostValue( file, addCostValue( file, item ), { AppliedValue: rate } );
			if ( ids.length ) assignCostItemQuantity( file, item, bring( app, file, ids ), { propName: quantity } );
			return item.GlobalId as string;

		} ),
	}, {
		id: 'edit-cost-item',
		about: 'Changes the name, the rate or the quantity of a cost item.',
		input: { id: text( 'The id of the item' ), name: maybe( text( 'What it is' ) ), rate: maybe( number( 'The cost of one unit' ) ), quantity: maybe( text( 'The quantity of its elements that counts, such as NetVolume. Empty for their number' ) ), query: maybe( text( 'Which elements of the other models it prices, also new ones, such as "IfcWall, material=Concrete". They come with the next update-links. Empty for none' ) ) },
		run: ( { session }, { id, name, rate, quantity, query } ) => { session.edit( 'Change a cost item', ( file ) => {

			const item = get( file, id );
			if ( name !== undefined ) editCostItem( file, item, { Name: name } );
			if ( rate !== undefined ) editCostValue( file, item.CostValues?.[ 0 ] ?? addCostValue( file, item ), { AppliedValue: rate } );
			if ( quantity !== undefined ) {

				const products = rowsOf( file ).find( ( row ) => row.id === id )!.products.map( ( product ) => get( file, product ) );
				unassignCostItemQuantity( file, item, products );
				assignCostItemQuantity( file, item, products, { propName: quantity } );

			}

			// the rule of toolkit/sync
			const rule = getPset( item, LINK_RULE );
			if ( query !== undefined || rule && quantity !== undefined ) setProperties( file, item, LINK_RULE, { Query: query ?? rule.Query, Property: quantity ?? rule?.Property ?? item.CostQuantities?.find( ( known: EntityInstance ) => ! known.isA( 'IfcQuantityCount' ) )?.Name ?? '' } );

		} ); },
	}, {
		id: 'delete-cost-item',
		about: 'Deletes a cost item, with its parts.',
		input: { id: text( 'The id of the item' ) },
		run: ( { session }, { id } ) => { session.edit( 'Delete a cost item', ( file ) => removeCostItem( file, get( file, id ) ) ); },
	} ],
	panel: {
		id: 'costs', title: 'Costs', icon: 'payments', wide: true,
		show( app ) {

			const { file } = app.session;
			const rows = rowsOf( file );
			const current = rows.find( ( { id } ) => id === currentOf( app.session ).value );
			const total = file.byType( 'IfcCostSchedule' ).reduce( ( sum, schedule ) => sum + scheduleTotal( schedule ), 0 );
			const elements = selectedElements( app ).map( ( { element } ) => element ).filter( ( element ) => element.isA( 'IfcElement' ) );
			const item = current && get( file, current.id );
			const rule = item && getPset( item, LINK_RULE );
			const shared = current ? sharedQuantities( current.products.map( ( product ) => get( file, product ) ) ) : [];
			return [ {
				tag: 'ui-bar',
				set: { items: [ { id: 'add', label: elements.length ? 'Price the selection' : 'Add', icon: 'add', text: true, help: 'An item for the elements that are selected, or an empty one' }, { id: 'part', label: 'Add a part', icon: 'subdirectory_arrow_right', enabled: !! current }, { id: 'delete', label: 'Delete', icon: 'delete', enabled: !! current } ] },
				onAction( id ) {

					if ( id === 'delete' ) app.run( 'delete-cost-item', { id: current!.id } );
					else if ( id === 'part' ) app.run( 'add-cost-item', { name: 'New part', parent: current!.id } );
					else app.run( 'add-cost-item', { name: elements[ 0 ]?.isA().slice( 3 ) ?? 'New item', rate: 0, ids: elements.map( ( { GlobalId } ) => GlobalId ), quantity: [ 'NetVolume', 'NetArea', 'Area', 'Length' ].find( ( name ) => sharedQuantities( elements ).includes( name ) ) ?? '' } );

				},
			}, {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Item', edit: 'text' }, { id: 'quantity', label: 'Quantity' }, { id: 'rate', label: 'Rate', edit: 'number' }, { id: 'total', label: 'Total' } ],
					rows: [
						...rows.map( ( { id, name, depth, quantity, rate, total, ...row } ) => {

							const isSum = rows.some( ( { parent } ) => parent === id );
							return { id, level: depth, strong: isSum, fixed: isSum ? [ 'rate' ] : [], cells: { name, quantity: quantity?.value, rate: isSum ? '' : rate, total, ...row } };

						} ),
						...rows.length ? [ { id: 'total', strong: true, fixed: [ 'name', 'rate' ], cells: { name: 'Total', total } } ] : [],
					],
					current: current?.id,
				} },
				onRow( id ) {

					currentOf( app.session ).value = id;
					app.run( 'select-elements', { ids: rows.find( ( row ) => row.id === id )?.products ?? [] } );

				},
				onChange: ( { id, column, value } ) => app.run( 'edit-cost-item', { id, [ column! ]: value } ),
			}, ...current ? [ {
				tag: 'ui-fields' as const,
				set: { fields: [
					{ id: 'quantity', label: `What counts of its ${ current.products.length } elements`, value: rule?.Property || shared.find( ( name ) => name === item!.CostQuantities?.[ 0 ]?.Name ) || '', kind: 'choice' as const, options: { '': 'Their number', ...Object.fromEntries( [ ...new Set( [ ...shared, ...rule?.Property ? [ rule.Property ] : [] ] ) ].map( ( name ) => [ name, name ] ) ) } },
					...app.sessions.value.size > 1 ? [ { id: 'query', label: 'Takes from other models', value: rule?.Query ?? '', kind: 'text' as const, help: 'Such as: IfcWall, material=Concrete. The panel Links brings them, also new ones' } ] : [],
				] },
				onChange: ( { id, value }: { id: string, value: unknown } ) => app.run( 'edit-cost-item', { id: current.id, [ id ]: value } ),
			} ] : [] ];

		},
	},
};
