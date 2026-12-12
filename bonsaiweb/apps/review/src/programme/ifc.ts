// This file was generated with the assistance of an AI coding tool.
//
// What the programme reader needs to read entities: an attribute that the
// entity may not have, defined-type values, days and durations, and the
// property sets of an entity.

import type { AttributeValueType, EntityInstance } from '@aeco-dev/ifcopenshell';
import type { Day, PropertySets, PropertyValue } from './types.js';

/** An attribute value, or nothing. */
export type Attr = AttributeValueType | undefined;

export const DAY = 86400000;
export const parse = ( day: Day ): number => Date.parse( `${ day }T00:00:00Z` );
export const iso = ( time: number ): Day => new Date( time ).toISOString().slice( 0, 10 );
export const round = ( value: number | null | undefined, digits = 2 ): number => Math.round( ( value ?? 0 ) * 10 ** digits ) / 10 ** digits;

/** True for an entity (an attribute value that is an object and not a list). */
export const isEntity = ( value: unknown ): value is EntityInstance => typeof value === 'object' && value !== null && ! Array.isArray( value );

/** An attribute or inverse of an entity; null when the entity is missing or its class has no such attribute. */
export const field = ( entity: Attr, name: string ): AttributeValueType => ( isEntity( entity ) && name in entity ? entity.get( name ) ?? null : null );

/** The value of a defined type (IfcLabel( 'x' ) is 'x'); other values as they are. */
export function unwrap( value: unknown ): unknown {

	if ( value == null ) return null;
	if ( isEntity( value ) ) {

		const wrapped: unknown = value.wrappedValue;
		return wrapped !== undefined ? wrapped : value;

	}

	return value;

}

/** The text of an attribute, or null when it is not text. */
export function textOf( entity: Attr, name: string ): string | null {

	const value = unwrap( field( entity, name ) );
	return typeof value === 'string' ? value : null;

}

/** A list attribute as an array (a single value in an array of one). */
export const list = ( value: AttributeValueType ): AttributeValueType[] => ( value == null ? [] : Array.isArray( value ) ? value : [ value ] );

/** The entities of a list attribute. */
export const entities = ( value: AttributeValueType ): EntityInstance[] => list( value ).filter( isEntity );

/** The step id of an entity, or null. */
export const idOf = ( entity: Attr ): number | null => ( isEntity( entity ) ? entity.id() : null );

/** True when the value is an entity of the class. */
export const isA = ( entity: Attr, ifcClass: string ): boolean => isEntity( entity ) && entity.isA( ifcClass );

/** The day of an IfcDate or IfcDateTime, or null. */
export function dayOf( value: unknown ): Day | null {

	const text = unwrap( value );
	return typeof text === 'string' && /^\d{4}-\d{2}-\d{2}/.test( text ) ? text.slice( 0, 10 ) : null;

}

/** The days of an IfcDuration: weeks of 7 days and days ('P2W3D' is 17), or null. */
export function days( value: unknown ): number | null {

	const m = /^P(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?/.exec( String( unwrap( value ) ?? '' ) );
	return m ? Number( m[ 1 ] ?? 0 ) * 7 + Number( m[ 2 ] ?? 0 ) : null;

}

/** The items without null, undefined and repeats, in their order. */
export const uniq = <T>( items: ( T | null | undefined )[] ): T[] => [ ...new Set( items.filter( ( x ): x is T => x != null ) ) ];

/** The first value of a list, or the value. */
export const one = ( value: PropertyValue | null | undefined ): PropertyValue | null => ( Array.isArray( value ) ? value[ 0 ] ?? null : value ?? null );

/** A property value: the value of a defined type, lists item by item; null for anything else. */
function propertyValue( value: unknown ): PropertyValue | null {

	const v = unwrap( value );
	if ( typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ) return v;
	if ( typeof v === 'bigint' ) return Number( v );
	if ( Array.isArray( v ) ) return v.map( propertyValue ).filter( ( x ): x is PropertyValue => x != null );
	return null;

}

const QUANTITY_VALUE = [ 'LengthValue', 'AreaValue', 'VolumeValue', 'CountValue', 'WeightValue', 'TimeValue' ];

/** Property sets and quantity sets of an object: { name: { property: value } }; lists and enumerations as arrays. */
export function setsOf( entity: Attr ): PropertySets {

	const out: PropertySets = {};
	for ( const rel of entities( field( entity, 'IsDefinedBy' ) ) ) {

		if ( ! rel.isA( 'IfcRelDefinesByProperties' ) ) continue;
		const set = field( rel, 'RelatingPropertyDefinition' );
		if ( isA( set, 'IfcPropertySet' ) ) {

			const values = out[ String( field( set, 'Name' ) ) ] ??= {};
			for ( const p of entities( field( set, 'HasProperties' ) ) ) {

				const name = String( field( p, 'Name' ) );
				if ( p.isA( 'IfcPropertySingleValue' ) ) values[ name ] = propertyValue( field( p, 'NominalValue' ) );
				else if ( p.isA( 'IfcPropertyEnumeratedValue' ) ) values[ name ] = list( field( p, 'EnumerationValues' ) ).map( unwrap ).map( propertyValue ).filter( ( x ): x is PropertyValue => x != null );
				else if ( p.isA( 'IfcPropertyListValue' ) ) values[ name ] = list( field( p, 'ListValues' ) ).map( unwrap ).map( propertyValue ).filter( ( x ): x is PropertyValue => x != null );

			}

		} else if ( isA( set, 'IfcElementQuantity' ) ) {

			const values = out[ String( field( set, 'Name' ) ) ] ??= {};
			for ( const q of entities( field( set, 'Quantities' ) ) ) {

				const key = QUANTITY_VALUE.find( ( k ) => q.isA( `IfcQuantity${ k.replace( 'Value', '' ) }` ) );
				if ( key ) values[ String( field( q, 'Name' ) ) ] = propertyValue( field( q, key ) );

			}

		}

	}

	return out;

}
