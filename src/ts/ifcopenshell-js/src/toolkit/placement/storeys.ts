// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { assignObject } from '../../api/aggregate/index.js';
import { createEntity } from '../../api/root/index.js';
import { getStoreyElevation } from '../../util/placement.js';
import { calculateUnitScale } from '../../util/unit.js';
import { asString, textOrNull } from '../shared/values.js';
import { frame, place } from './frames.js';

// STOREYS

/**
 * Adds a storey to the first building, at an elevation in metres. Returns the storey.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addStorey } from 'ifcopenshell/toolkit/placement';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const first = addStorey( ifc, { name: 'First Floor', elevation: 3 } );
 * console.log( first.GlobalId );
 * ```
 */
export function addStorey( file: File, { name, elevation }: { name: string, elevation: number } ): EntityInstance {

	const building = file.byType( 'IfcBuilding' )[ 0 ];
	if ( ! building ) throw new Error( 'the file has no building' );
	const storey = createEntity( file, { ifcClass: 'IfcBuildingStorey', name } );
	storey.set( 'Elevation', elevation / calculateUnitScale( file ) );
	assignObject( file, [ storey ], building );
	place( file, storey, frame( [ 0, 0, elevation ], [ 1, 0, 0 ] ) );
	return storey;

}

/** The lowest storey of a file: where an element goes when no storey is given. @internal */
export function lowestStorey( file: File ): EntityInstance {

	const lowest = listStoreys( file )[ 0 ];
	if ( ! lowest ) throw new Error( 'the file has no storey' );
	return file.byGuid( lowest.guid );

}

/** The elevation of a storey in metres, as ifcopenshell.util.placement gives it. @internal */
export const elevationOf = ( file: File, storey: EntityInstance ): number => getStoreyElevation( storey ) * calculateUnitScale( file );

// STOREYS

/** A storey: its GlobalId, its name and its elevation in metres. */
export interface Storey {
	guid: string;
	name: string;
	elevation: number;
}

/**
 * The storeys of a file, lowest first.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addStorey, listStoreys } from 'ifcopenshell/toolkit/placement';
 *
 * const file = open( await readFile( 'house.ifc' ) );
 * addStorey( file, { name: 'First Floor', elevation: 3.2 } );
 * console.log( listStoreys( file ).map( ( storey ) => `${ storey.name } ${ storey.elevation }` ) );   // [ 'Ground Floor 0', 'First Floor 3.2' ]
 * ```
 */
export function listStoreys( file: File ): Storey[] {

	return file.byType( 'IfcBuildingStorey' )
		.map( ( storey ) => ( { guid: asString( storey.get( 'GlobalId' ) ), name: textOrNull( storey.get( 'Name' ) ) ?? textOrNull( storey.get( 'LongName' ) ) ?? 'Storey', elevation: elevationOf( file, storey ) } ) )
		.sort( ( a, b ) => a.elevation - b.elevation );

}
