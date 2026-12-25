// This file was generated with the assistance of an AI coding tool.

import { type Vec3, cross, dot, scale } from './vectors.js';

/** `a` after `b`. Each matrix has 4 by 4 numbers, column by column. */
export function multiplyMatrices( a: ArrayLike<number>, b: ArrayLike<number> ): Float64Array<ArrayBuffer> {

	const out = new Float64Array( 16 );
	for ( let c = 0; c < 4; c ++ ) for ( let r = 0; r < 4; r ++ ) for ( let k = 0; k < 4; k ++ ) out[ c * 4 + r ]! += a[ k * 4 + r ]! * b[ c * 4 + k ]!;
	return out;

}

/** The matrix that takes back what `m` does. `m` turns, moves and scales: it is no projection. */
export function invertMatrix( m: ArrayLike<number> ): Float64Array<ArrayBuffer> {

	const [ x, y, z, t ] = [ 0, 4, 8, 12 ].map( ( i ): Vec3 => [ m[ i ]!, m[ i + 1 ]!, m[ i + 2 ]! ] ) as [ Vec3, Vec3, Vec3, Vec3 ];
	const rows = [ cross( y, z ), cross( z, x ), cross( x, y ) ].map( ( row ) => scale( row, 1 / dot( x, cross( y, z ) ) ) );
	return Float64Array.from( [ ...[ 0, 1, 2 ].flatMap( ( c ) => [ ...rows.map( ( row ) => row[ c ]! ), 0 ] ), ...rows.map( ( row ) => - dot( row, t ) ), 1 ] );

}

/** Where a matrix puts a point. */
export const movePoint = ( m: ArrayLike<number>, [ x, y, z ]: Readonly<Vec3> ): Vec3 => [ 0, 1, 2 ].map( ( r ) => m[ r ]! * x + m[ 4 + r ]! * y + m[ 8 + r ]! * z + m[ 12 + r ]! ) as Vec3;
