// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { calculateUnitScale } from '../../util/unit.js';
import { type Matrix, apply, placementOf } from '../placement/frames.js';
import { asEntities, asEntity, asNumber, asNumbers } from '../shared/values.js';
import type { Vec3 } from '../shared/vectors.js';
import { bodyItems, solidOf } from './bodies.js';

/** The axis of a wall or a beam, on the plan, and its height. */
export function axisOf( file: File, element: EntityInstance ): { start: Vec3, end: Vec3, height: number, matrix: Matrix } {

	const matrix = placementOf( element );
	const s = calculateUnitScale( file );
	const solid = bodyItems( element ).map( solidOf ).find( ( item ) => item );
	const depth = asNumber( solid?.get( 'Depth' ), 0 ) * s;
	if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) return { start: apply( matrix, [ 0, 0, 0 ] ), end: apply( matrix, [ 0, 0, depth ] ), height: 0, matrix };
	const representation = asEntities( asEntity( element.get( 'Representation' ) )?.get( 'Representations' ) ).find( ( item ) => item.get( 'RepresentationIdentifier' ) === 'Axis' );
	const curve = asEntities( representation?.get( 'Items' ) )[ 0 ];
	const points = curve?.isA( 'IfcPolyline' ) ? asEntities( curve.get( 'Points' ) ).map( ( p ) => asNumbers( p.get( 'Coordinates' ) ) )
		: ( asEntity( curve?.get( 'Points' ) )?.get( 'CoordList' ) as number[][] | undefined ) ?? [];
	const first = points[ 0 ] ?? [ 0, 0 ];
	const last = points.at( - 1 ) ?? [ 1, 0 ];
	return { start: apply( matrix, [ first[ 0 ]! * s, first[ 1 ]! * s, 0 ] ), end: apply( matrix, [ last[ 0 ]! * s, last[ 1 ]! * s, 0 ] ), height: depth, matrix };

}
