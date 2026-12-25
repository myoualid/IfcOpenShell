// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { editObjectPlacement } from '../../api/geometry/index.js';
import { getPlacement } from '../../util/placement.js';
import { asEntity } from '../shared/values.js';
import { type Vec3, cross, dot, unit } from '../shared/vectors.js';

/** A point on the plan of a storey, in metres. */
export type Vec2 = readonly [ number, number ];

/**
 * Where an element is: a point and a turn about Z in degrees, or a frame
 * with its X and Z axes (for an element on a wall, say). Without a
 * placement, the element is at the origin of its storey.
 */
export interface Placement {
	at?: Vec3;
	/** a turn about Z, in degrees */
	rotation?: number;
	xAxis?: Vec3;
	zAxis?: Vec3;
}

/** a 4 by 4 matrix, as rows @internal */
export type Matrix = number[][];

// THE PLACEMENTS: matrices in metres, as rows

/** A matrix from an origin, the X direction and the Z direction. @internal */
export function frame( origin: Vec3, x: Vec3, z: Vec3 = [ 0, 0, 1 ] ): Matrix {

	const zz = unit( z );
	const xx = unit( [ x[ 0 ] - dot( x, zz ) * zz[ 0 ], x[ 1 ] - dot( x, zz ) * zz[ 1 ], x[ 2 ] - dot( x, zz ) * zz[ 2 ] ] );
	const yy = cross( zz, xx );
	return [[ xx[ 0 ], yy[ 0 ], zz[ 0 ], origin[ 0 ] ], [ xx[ 1 ], yy[ 1 ], zz[ 1 ], origin[ 1 ] ], [ xx[ 2 ], yy[ 2 ], zz[ 2 ], origin[ 2 ] ], [ 0, 0, 0, 1 ]];

}

/** @internal */
export const apply = ( m: Matrix, p: Vec3 ): Vec3 => [ 0, 1, 2 ].map( ( i ) => m[ i ]![ 0 ]! * p[ 0 ] + m[ i ]![ 1 ]! * p[ 1 ] + m[ i ]![ 2 ]! * p[ 2 ] + m[ i ]![ 3 ]! ) as Vec3;
/** @internal */
export const column = ( m: Matrix, j: number ): Vec3 => [ m[ 0 ]![ j ]!, m[ 1 ]![ j ]!, m[ 2 ]![ j ]! ];

/** The placement of a product in the world, in metres. @internal */
export const placementOf = ( product: EntityInstance ): Matrix => getPlacement( { placement: asEntity( product.get( 'ObjectPlacement' ) ), shouldReturnSi: true } ) as Matrix;

/** @internal */
export const place = ( file: File, product: EntityInstance, matrix: Matrix ): void => void editObjectPlacement( file, product, { matrix, isSi: true } );

/** The world matrix of a placement, in metres: `at` is on the plan, its Z above the floor of the storey. @internal */
export function matrixOf( { at = [ 0, 0, 0 ], rotation = 0, xAxis, zAxis }: Placement, elevation: number ): Matrix {

	const origin: Vec3 = [ at[ 0 ], at[ 1 ], at[ 2 ] + elevation ];
	if ( xAxis || zAxis ) return frame( origin, xAxis ?? [ 1, 0, 0 ], zAxis ?? [ 0, 0, 1 ] );
	const a = rotation * Math.PI / 180;
	return frame( origin, [ Math.cos( a ), Math.sin( a ), 0 ] );

}
