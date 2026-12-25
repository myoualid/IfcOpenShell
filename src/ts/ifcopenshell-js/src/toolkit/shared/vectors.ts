// This file was generated with the assistance of an AI coding tool.

export const add = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
export const sub = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
export const scale = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
export const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const length = ( a: Vec3 ): number => Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] );
export const distance = ( a: Vec3, b: Vec3 ): number => length( sub( a, b ) );

/** The unit vector of `a`; a zero vector stays zero. */
export const unit = ( a: Vec3 ): Vec3 => scale( a, 1 / ( length( a ) || 1 ) );

/** A point or a direction: x, y, z. */
export type Vec3 = [ number, number, number ];
