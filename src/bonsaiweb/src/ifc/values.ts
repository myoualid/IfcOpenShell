// This file was generated with the assistance of an AI coding tool.
//
// The attribute values of an entity, narrowed to what a reader expects.
// ifcopenshell raises for an id or GlobalId that is not in the file, as in
// Python; here "not in the file" is null.

import { EntityInstance } from 'ifcopenshell';
import type { AttributeValueType, File } from 'ifcopenshell';

export const asEntity = ( value: AttributeValueType | undefined ): EntityInstance | null => ( value instanceof EntityInstance ? value : null );

export const asEntities = ( value: AttributeValueType | undefined ): EntityInstance[] => ( Array.isArray( value ) ? value.filter( ( item ): item is EntityInstance => item instanceof EntityInstance ) : [] );

export const asString = ( value: AttributeValueType | undefined ): string => ( typeof value === 'string' ? value : '' );

export const asNumbers = ( value: AttributeValueType | undefined ): number[] => ( Array.isArray( value ) ? value.filter( ( item ): item is number => typeof item === 'number' ) : [] );

/**
 * A plain REAL is a number; a select of defined types (IfcValue,
 * IfcMeasureValue) is an entity with a `wrappedValue`.
 */
export function asNumber( value: AttributeValueType | undefined, fallback: number ): number;
export function asNumber( value: AttributeValueType | undefined, fallback?: number ): number | undefined;
export function asNumber( value: AttributeValueType | undefined, fallback?: number ): number | undefined {

	if ( typeof value === 'number' ) return value;
	const entity = asEntity( value );
	if ( entity && entity.attributes().includes( 'wrappedValue' ) ) return asNumber( entity.get( 'wrappedValue' ), fallback );
	return fallback;

}

/**
 * Whether the class of `entity` has attribute `name`, direct or inverse.
 * ifcopenshell throws for a name its class does not have.
 */
export function hasAttribute( entity: EntityInstance, name: string ): boolean {

	if ( entity.attributes().includes( name ) ) return true;
	const declaration = entity.declaration()?.asEntity();
	return !! declaration?.allInverseAttributes().some( ( attribute ) => attribute.name() === name );

}

/**
 * The value of attribute `name`, direct or inverse, or undefined when the
 * class has no such attribute: for code that reads one name across classes.
 */
export function attributeOf( entity: EntityInstance, name: string ): AttributeValueType | EntityInstance[] | undefined {

	if ( entity.attributes().includes( name ) ) return entity.get( name );
	return hasAttribute( entity, name ) ? entity.inverse( name ) : undefined;

}

/** The direct attributes whose value is a text, a number or a boolean. */
export function scalarsOf( entity: EntityInstance ): Record<string, string | number | boolean> {

	const out: Record<string, string | number | boolean> = {};
	for ( const name of entity.attributes() ) {

		const value = entity.get( name );
		if ( typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ) out[ name ] = value;

	}

	return out;

}

export function inFile<T>( find: () => T ): T | null {

	try {

		return find();

	} catch {

		return null;

	}

}

export const byIdOrNull = ( file: File, id: number ): EntityInstance | null => inFile( () => file.byId( id ) );

export const byGuidOrNull = ( file: File, guid: string ): EntityInstance | null => inFile( () => file.byGuid( guid ) );
