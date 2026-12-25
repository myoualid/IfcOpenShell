// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { getContainer, getFilledVoid, getType, getVoidedElement } from '../../util/element.js';
import { elevationOf } from '../placement/storeys.js';
import { axisOf } from './axis.js';
import { setOf } from './materials.js';
import { beamPlacement, profileDepth, profileShape } from './members.js';
import { placeFilling, placeIn } from './openings.js';
import { profileInfo } from './profiles.js';
import { outlineOf, slabShape } from './slabs.js';
import { editWall } from './walls.js';

// ALL ELEMENTS

/** The shape of an element again, from its type: the GlobalIds of the elements that changed. @internal */
export function regenerate( file: File, element: EntityInstance ): void {

	if ( element.isA( 'IfcWall' ) ) editWall( file, element, {} );
	if ( element.isA( 'IfcSlab' ) ) {

		const storey = getContainer( element );
		slabShape( file, element, outlineOf( file, element ), storey ? elevationOf( file, storey ) : 0 );

	}

	if ( element.isA( 'IfcColumn' ) ) {

		profileShape( file, element, axisOf( file, element ).height );

	}

	if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) {

		const { start, end } = axisOf( file, element );
		profileShape( file, element, beamPlacement( file, element, start, end ) );

	}

	if ( element.isA( 'IfcDoor' ) || element.isA( 'IfcWindow' ) ) {

		const opening = getFilledVoid( element );
		const wall = opening ? getVoidedElement( opening ) : null;
		if ( opening && wall ) placeFilling( file, wall, opening, element, placeIn( axisOf( file, wall ), opening ) );

	}

}

/**
 * Changes the height of a wall or a column, or the height of a beam above its storey.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, setHeight } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * setHeight( ifc, wall, 2.7 );
 * ```
 */
export function setHeight( file: File, element: EntityInstance, height: number ): EntityInstance {

	if ( element.isA( 'IfcWall' ) ) return editWall( file, element, { height } );
	if ( element.isA( 'IfcColumn' ) ) {

		profileShape( file, element, height );
		return element;

	}

	if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) {

		const { start, end } = axisOf( file, element );
		const storey = getContainer( element );
		const type = getType( element );
		const z = ( storey ? elevationOf( file, storey ) : 0 ) + height - ( type ? profileDepth( profileInfo( file, setOf( type ) ) ) : 0 ) / 2;
		profileShape( file, element, beamPlacement( file, element, [ start[ 0 ], start[ 1 ], z ], [ end[ 0 ], end[ 1 ], z ] ) );
		return element;

	}

	throw new Error( `a ${ element.isA() } has no height to set` );

}
