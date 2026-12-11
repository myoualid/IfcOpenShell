// This file was generated with the assistance of an AI coding tool.
//
// What resources, planning and costing share: quantities and durations.
// ifcopenshell/util/date cannot read or write an IfcDuration in the JS port
// (ifc2datetime and datetime2ifc are not transpiled), so the two duration
// functions are here.

import type { EntityInstance } from '@aeco-dev/ifcopenshell';

/** A day as 'YYYY-MM-DD'. */
export type Day = string;

/** The kind of a quantity. */
export type QuantityKind = 'count' | 'length' | 'area' | 'volume' | 'weight' | 'time';

/** A value and its kind. */
export interface Quantity {
	kind: QuantityKind;
	value: number;
}

/** The IfcPhysicalSimpleQuantity class of each kind, and its value attribute. */
export const QUANTITY: Record<QuantityKind, [ string, string ]> = {
	count: [ 'IfcQuantityCount', 'CountValue' ],
	length: [ 'IfcQuantityLength', 'LengthValue' ],
	area: [ 'IfcQuantityArea', 'AreaValue' ],
	volume: [ 'IfcQuantityVolume', 'VolumeValue' ],
	weight: [ 'IfcQuantityWeight', 'WeightValue' ],
	time: [ 'IfcQuantityTime', 'TimeValue' ],
};

/** The text of an attribute value, or ''. */
export const text = ( value: unknown ): string => ( value == null ? '' : String( value ) );

/** The kind and value of an IfcPhysicalSimpleQuantity, or null. */
export function readQuantity( quantity: EntityInstance | null | undefined ): Quantity | null {

	if ( ! quantity ) return null;
	for ( const [ kind, [ ifcClass, attribute ]] of Object.entries( QUANTITY ) ) {

		if ( quantity.isA( ifcClass ) ) return { kind: kind as QuantityKind, value: Number( quantity.get( attribute ) ?? 0 ) };

	}

	return null;

}

/** Work days of an IfcDuration: 'P5D' is 5, 'PT4H' is 0.5 (8 hours a day), 'P1W' is 5. */
export function durationDays( value: unknown ): number {

	const match = /^P(?:([\d.]+)W)?(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?)?$/.exec( text( value ) );
	if ( ! match ) return 0;
	const [ , weeks = 0, days = 0, hours = 0, minutes = 0 ] = match.map( ( part ) => Number( part ?? 0 ) );
	return weeks * 5 + days + hours / 8 + minutes / 480;

}

/** An IfcDuration of whole work days: 5 is 'P5D'. */
export const dayDuration = ( days: number ) => `P${ days }D`;
