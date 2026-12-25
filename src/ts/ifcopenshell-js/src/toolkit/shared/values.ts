// This file was generated with the assistance of an AI coding tool.

import { type AttributeValueType, EntityInstance } from '../../core.js';

/** @internal */
export const asEntity = ( value: AttributeValueType | undefined ): EntityInstance | null => ( value instanceof EntityInstance ? value : null );

/** @internal */
export const asEntities = ( value: AttributeValueType | undefined ): EntityInstance[] => ( Array.isArray( value ) ? value.filter( ( item ): item is EntityInstance => item instanceof EntityInstance ) : [] );

/** @internal */
export const asString = ( value: AttributeValueType | undefined ): string => ( typeof value === 'string' ? value : '' );

/** A string that is not empty, or null. @internal */
export const textOrNull = ( value: unknown ): string | null => ( typeof value === 'string' && value !== '' ? value : null );

/** @internal */
export const asNumbers = ( value: AttributeValueType | undefined ): number[] => ( Array.isArray( value ) ? value.filter( ( item ): item is number => typeof item === 'number' ) : [] );

/**
 * A plain REAL is a number; a select of defined types (IfcValue,
 * IfcMeasureValue) is an entity with a `wrappedValue`.
 * @internal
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
 * @internal
 */
export function hasAttribute( entity: EntityInstance, name: string ): boolean {

	if ( entity.attributes().includes( name ) ) return true;
	const declaration = entity.declaration().asEntity();
	return !! declaration?.allInverseAttributes().some( ( attribute ) => attribute.name() === name );

}

/** The text of an attribute value, or ''. @internal */
export const asText = ( value: unknown ): string => ( value == null ? '' : String( value ) );
