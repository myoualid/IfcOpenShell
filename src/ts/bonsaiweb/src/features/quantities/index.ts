// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import { editQtos, IFC4QtoBaseQuantities, IFC4X3QtoBaseQuantities, quantify } from 'ifcopenshell/toolkit/quantify';
import { getPsets, getType } from 'ifcopenshell/util/element';
import { getProjectUnit, getUnitSymbol } from 'ifcopenshell/util/unit';
import type { Feature } from '../../core/feature.js';
import { find } from '../../model/find.js';

// one element has several areas: the first one of these counts
const COLUMNS = {
	length: [ 'Length' ],
	area: [ 'NetSideArea', 'NetArea', 'NetSurfaceArea', 'NetFloorArea', 'Area', 'GrossArea' ],
	volume: [ 'NetVolume', 'GrossVolume' ],
};

/** The quantities in the file, for each class and type. */
function takeOff( file: File ) {

	const elements = file.byType( 'IfcElement' ).filter( ( element ) => ! element.isA( 'IfcFeatureElement' ) );
	const nameOf = ( element: EntityInstance ) => `${ element.isA() } ${ getType( element )?.Name ?? '' }`.trim();
	return [ ...Map.groupBy( elements, nameOf ) ].sort( ( [ a ], [ b ] ) => a.localeCompare( b ) ).map( ( [ name, group ] ) => {

		const all = group.map( ( element ) => Object.assign( {}, ...Object.values( getPsets( element, { qtosOnly: true } ) ) ) as Record<string, number | undefined> );
		const sums = Object.entries( COLUMNS ).flatMap( ( [ column, names ] ) => {

			const values = all.flatMap( ( quantities ) => quantities[ names.find( ( name ) => quantities[ name ] !== undefined ) ?? '' ] ?? [] );
			return values.length ? [ [ column, values.reduce( ( sum, value ) => sum + value, 0 ) ] ] : [];

		} );
		return { name: name.slice( 3 ), count: group.length, ...Object.fromEntries( sums ) as Partial<Record<keyof typeof COLUMNS, number>>, ids: group.map( ( { GlobalId } ) => GlobalId as string ) };

	} );

}

export const quantities: Feature = {
	actions: [ {
		id: 'calculate-quantities',
		about: 'Calculates the lengths, areas and volumes of all elements from their shapes, and writes them in the file. Do it again after a change of the shapes.',
		run: ( app ) => app.work( 'Calculating the quantities', () => app.session.edit( 'Calculate the quantities', ( file ) => {

			const rules = file.schemaIdentifier().startsWith( 'IFC4X3' ) ? IFC4X3QtoBaseQuantities : IFC4QtoBaseQuantities;
			editQtos( file, quantify( file, file.byType( 'IfcElement' ), rules ) );

		} ) ),
	}, {
		id: 'read-quantities',
		about: 'Gives how many elements there are of each class and type, and the sums of the quantities in the file. Calculate them first.',
		run: ( { session } ) => takeOff( session.file ).map( ( { ids, ...row } ) => row ),
	} ],
	panel: {
		id: 'quantities', title: 'Quantities', icon: 'square_foot', wide: true,
		show( app ) {

			const rows = takeOff( app.session.file );
			const [ first ] = app.session.selection.value;
			const label = ( name: string, unitType: string ) => {

				const unit = getProjectUnit( app.session.file, unitType );
				return unit ? `${ name } (${ getUnitSymbol( unit ) })` : name;

			};
			return [ {
				tag: 'ui-bar', set: { items: [ { id: 'calculate-quantities', label: 'Calculate', icon: 'calculate', text: true, help: 'From the shapes, as they are now' } ] }, onAction: ( id ) => app.run( id ),
			}, {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Elements' }, { id: 'count', label: 'Count', digits: 0 }, { id: 'length', label: label( 'Length', 'LENGTHUNIT' ) }, { id: 'area', label: label( 'Area', 'AREAUNIT' ) }, { id: 'volume', label: label( 'Volume', 'VOLUMEUNIT' ) } ],
					rows: rows.map( ( { name, ids, ...cells } ) => ( { id: name, cells: { name: name.replace( ' ', ': ' ), ...cells } } ) ),
					current: rows.find( ( { ids } ) => ids.includes( first ) )?.name,
				} },
				onRow: ( id ) => { app.session.selection.value = rows.find( ( { name } ) => name === id )!.ids.filter( ( guid ) => find( app.session.file, guid ) ); },
			} ];

		},
	},
};
