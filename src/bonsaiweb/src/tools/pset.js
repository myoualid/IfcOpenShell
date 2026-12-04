// This file was generated with the assistance of an AI coding tool.

// Pset: the property and quantity sets of an element. Stateless: every
// function takes the file and entity it works on. Read with
// ifcopenshell.util.element.get_psets, written with ifcopenshell.api.pset.
//
//   Pset.getPsets( wall, { psetsOnly: true } )   → { Pset_WallCommon: { IsExternal: 'True' } }
//   Pset.values( wall )                          → the raw values of its own sets
//   Pset.edit( file, wall, 'Pset_WallCommon', { IsExternal: true } )

import * as PsetAPI from 'ifcopenshell/api/pset';
import { getPsets } from 'ifcopenshell/util/element';

import { Element } from './element.js';
import { Tool } from '../core/tool.js';

// One cell per property. get_psets gives an enumerated or list value as a
// list: one value shows as itself, several joined. Its `id` key (the set's
// STEP id) is not a property.
function formatValues( values ) {

	const out = {};
	for ( const [ key, raw ] of Object.entries( values ) ) {

		if ( key === 'id' ) continue;
		const formatted = Array.isArray( raw )
			? raw.map( ( value ) => Element.formatScalar( value ) ).filter( ( value ) => value !== null ).join( ', ' ) || null
			: Element.formatScalar( raw );
		if ( formatted !== null ) out[ key ] = formatted;

	}

	return out;

}

function unwrapValue( value ) {

	if ( value == null ) return null;
	const wrapped = value.wrappedValue;
	return wrapped === undefined ? value : wrapped;

}

// IfcLabel for text, IfcBoolean, IfcInteger for whole numbers, else IfcReal.
function measureFor( value ) {

	if ( typeof value === 'boolean' ) return 'IfcBoolean';
	if ( typeof value === 'number' ) return Number.isInteger( value ) ? 'IfcInteger' : 'IfcReal';
	return 'IfcLabel';

}

function propertyKind( property ) {

	if ( property.isA( 'IfcPropertyEnumeratedValue' ) ) return 'enum';
	if ( property.isA( 'IfcPropertyListValue' ) ) return 'list';
	return property.isA( 'IfcPropertySingleValue' ) ? 'single' : null;

}

const VALUES_ATTR = { enum: 'EnumerationValues', list: 'ListValues' };

export class Pset extends Tool {

	// Raw values of an occurrence's own property sets:
	// { [psetName]: { [property]: value | value[] } }. Enumerated and list
	// properties are arrays, whatever their length. Quantities are left out.
	static values( entity ) {

		const out = {};
		for ( const rel of entity?.IsDefinedBy ?? [] ) {

			if ( ! rel.isA( 'IfcRelDefinesByProperties' ) ) continue;
			const pset = rel.RelatingPropertyDefinition;
			if ( ! pset?.isA?.( 'IfcPropertySet' ) ) continue;
			const values = out[ pset.Name ] ??= {};
			for ( const property of pset.HasProperties ?? [] ) {

				const kind = propertyKind( property );
				if ( kind === 'single' ) values[ property.Name ] = unwrapValue( property.NominalValue );
				else if ( kind ) values[ property.Name ] = ( property[ VALUES_ATTR[ kind ] ] ?? [] ).map( unwrapValue );

			}

		}

		return out;

	}

	// Write properties of one property set of an occurrence; the set is added
	// when it is missing. `properties` is { name: value }, or
	// { name: { value, type, kind } } to choose the measure ('IfcIdentifier')
	// and the kind ('single', 'enum', 'list') of a new property. An existing
	// property keeps its kind and measure. null removes the property.
	// Run from an operation, the edit is undoable (src/core/operations.js).
	static edit( file, entity, name, properties ) {

		const pset = PsetAPI.addPset( file, entity, name );
		const existing = [ ...( pset.HasProperties ?? [] ) ];
		for ( const [ key, spec ] of Object.entries( properties ) ) {

			const given = spec !== null && typeof spec === 'object' && ! Array.isArray( spec ) ? spec : { value: spec };
			const index = existing.findIndex( ( property ) => property.Name === key );
			const property = existing[ index ];
			const value = given.value;
			if ( value == null || ( Array.isArray( value ) && value.length === 0 ) ) {

				if ( property ) {

					existing.splice( index, 1 );
					pset.HasProperties = existing;
					file.remove( property );

				}

				continue;

			}

			const kind = ( property && propertyKind( property ) ) || given.kind || ( Array.isArray( value ) ? 'list' : 'single' );
			const list = Array.isArray( value ) ? value : [ value ];
			const current = property && ( kind === 'single' ? property.NominalValue : property[ VALUES_ATTR[ kind ] ]?.[ 0 ] );
			const type = given.type || current?.isA?.() || measureFor( list[ 0 ] );
			const wrap = ( item ) => file.create( type, [ item ] );
			if ( property ) {

				if ( kind === 'single' ) property.NominalValue = wrap( list[ 0 ] );
				else property[ VALUES_ATTR[ kind ] ] = list.map( wrap );
				continue;

			}

			if ( kind === 'single' ) existing.push( file.create( 'IfcPropertySingleValue', { Name: key, NominalValue: wrap( list[ 0 ] ) } ) );
			else existing.push( file.create( kind === 'enum' ? 'IfcPropertyEnumeratedValue' : 'IfcPropertyListValue', { Name: key, [ VALUES_ATTR[ kind ] ]: list.map( wrap ) } ) );
			pset.HasProperties = existing;

		}

		return pset;

	}

	// Walk psets/qsets on an entity, with occurrence values overriding type-
	// inherited ones. Options: { psetsOnly, qtosOnly, shouldInherit }.
	// Python: `util.element.get_psets`.
	static getPsets( entity, { psetsOnly = false, qtosOnly = false, shouldInherit = true } = {} ) {

		const raw = getPsets( entity, { psetsOnly, qtosOnly, shouldInherit } );
		const result = {};
		for ( const [ name, values ] of Object.entries( raw ) ) {

			result[ name ] = formatValues( values );

		}

		return result;

	}

}

