// This file was generated with the assistance of an AI coding tool.

// Element: what one IFC element is, for display. Stateless: every function
// takes the entity it works on. Relationship walks are ifcopenshell's
// (ifcopenshell.util.element).
//
//   Element.describe( wall )   → { entity, attributes, relationships, property_sets, quantity_sets }
//   Element.summary( wall )    → { class, step, attrs, psets }: names only
//   Element.storey( wall )     → the IfcBuildingStorey it is in, or null

import { getContainer, getPredefinedType, getType } from 'ifcopenshell/util/element';

import { Pset } from './pset.js';

// Property and quantity rows of a set, as the properties panel shows them.
function rowsOf( sets ) {

	return Object.entries( sets )
		.map( ( [ title, properties ] ) => ( { title, rows: Object.entries( properties ).map( ( [ key, value ] ) => ( { key, value } ) ) } ) )
		.filter( ( set ) => set.rows.length );

}

export class Element {

	// A value formatted for one table cell. Entity references, lists and IFC
	// null are null, as C++ `format_scalar`.
	static formatScalar( value ) {

		if ( value === null || value === undefined ) return null;
		if ( typeof value === 'string' ) return value;
		if ( typeof value === 'boolean' ) return value ? 'True' : 'False';
		if ( typeof value === 'number' ) return String( value );
		if ( typeof value === 'bigint' ) return value.toString();
		return null;

	}

	// The direct attributes with a scalar value, in declaration order, as
	// [ name, text ] pairs.
	static getAttributes( entity ) {

		const info = entity.getInfo( { recursive: false, scalarOnly: true, includeIdentifier: false } );
		const out = [];
		for ( const [ key, value ] of Object.entries( info ) ) {

			if ( key === 'type' ) continue;
			const text = Element.formatScalar( value );
			if ( text !== null ) out.push( [ key, text ] );

		}

		return out;

	}

	// Name when it has one, else its class.
	static displayName( entity ) {

		return entity.Name || entity.isA();

	}

	// The storey an element is in, through its containers and aggregates.
	static storey( element ) {

		for ( let container = getContainer( element ); container; container = getContainer( container ) ) {

			if ( container.isA( 'IfcBuildingStorey' ) ) return container;

		}

		return null;

	}

	// Everything the properties panel shows of an element. Type and storey
	// only: a full inverse walk stalls the panel on large models.
	static describe( element ) {

		const relationships = [];
		const type = getType( element );
		if ( type && type !== element ) relationships.push( { key: 'Type', value: Element.displayName( type ) } );
		const storey = Element.storey( element );
		if ( storey ) relationships.push( { key: 'Storey', value: Element.displayName( storey ) } );
		return {
			entity: { entity_class: element.isA(), predefined_type: getPredefinedType( element ) || '' },
			attributes: Element.getAttributes( element ).map( ( [ key, value ] ) => ( { key, value } ) ),
			relationships,
			property_sets: rowsOf( Pset.getPsets( element, { psetsOnly: true } ) ),
			quantity_sets: rowsOf( Pset.getPsets( element, { qtosOnly: true } ) ),
		};

	}

	// An element in names only: class, STEP id, a few attributes, and the
	// names of its first property sets. No property values.
	static summary( element ) {

		const attrs = {};
		for ( const name of [ 'Name', 'ObjectType', 'Tag', 'PredefinedType' ] ) {

			if ( ! element.attributes().includes( name ) ) continue;
			const value = element.get( name );
			if ( typeof value === 'string' && value ) attrs[ name ] = value;

		}

		const psets = ( element.IsDefinedBy ?? [] )
			.map( ( rel ) => rel.RelatingPropertyDefinition?.Name )
			.filter( ( name ) => typeof name === 'string' && name )
			.slice( 0, 6 );
		return { class: element.isA(), step: element.id(), attrs, psets };

	}

}
