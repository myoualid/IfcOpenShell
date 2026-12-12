// This file was generated with the assistance of an AI coding tool.
//
// The local axes of a curve member, as the analysis and the results use them.

import type { Vec3 } from '../context/types.js';
import type { StructuralMember } from './types.js';

const sub = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const times = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: Vec3 ): Vec3 => times( a, 1 / ( Math.hypot( ...a ) || 1 ) );

/**
 * The local axes of a curve member: x along it, z its Axis (else the up
 * direction across it, or global X for a vertical member), y = z × x. A
 * positive MomentY puts the -z side in tension; a positive MomentZ the -y
 * side; a positive ForceX is tension.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { memberAxes, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const { x, z } = memberAxes( model!.members[ 0 ]! );
 * console.log( 'along', x, 'up', z );
 * ```
 */
export function memberAxes( member: Pick<StructuralMember, 'points' | 'axis'> ): { x: Vec3, y: Vec3, z: Vec3 } {

	const x = unit( sub( member.points.at( - 1 )!, member.points[ 0 ]! ) );
	const axis = member.axis && Math.abs( dot( unit( member.axis ), x ) ) < 0.99 ? member.axis : null;
	const up: Vec3 = axis ?? ( Math.abs( x[ 2 ] ) > 0.99 ? [ 1, 0, 0 ] : [ 0, 0, 1 ] );
	const z = unit( sub( up, times( x, dot( up, x ) ) ) );
	return { x, y: cross( z, x ), z };

}

