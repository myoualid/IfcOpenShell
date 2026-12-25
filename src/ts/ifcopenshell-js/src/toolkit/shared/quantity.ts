// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance } from '../../core.js';

/**
 * A quantity: an IfcPhysicalSimpleQuantity class (IfcQuantityVolume,
 * IfcQuantityCount…) and its value.
 */
export interface Quantity {
	ifcClass: string;
	value: number;
}

// In the schema, attribute 3 of each IfcPhysicalSimpleQuantity is its value
// (VolumeValue, CountValue…), after Name, Description and Unit.
const VALUE = 3;

/**
 * The class and the value of a quantity (an IfcPhysicalSimpleQuantity), or null
 * for another entity.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { getQuantity } from 'ifcopenshell/toolkit/cost';
 *
 * const file = open( await readFile( 'house.ifc' ) );
 * const volume = file.create( 'IfcQuantityVolume', { Name: 'NetVolume', VolumeValue: 2.5 } );
 * console.log( getQuantity( volume ) );   // { ifcClass: 'IfcQuantityVolume', value: 2.5 }
 * ```
 */
export function getQuantity( quantity: EntityInstance | null | undefined ): Quantity | null {

	if ( ! quantity?.isA( 'IfcPhysicalSimpleQuantity' ) ) return null;
	return { ifcClass: quantity.isA(), value: Number( quantity.get( VALUE ) ?? 0 ) };

}
