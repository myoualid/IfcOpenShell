// This file was generated with the assistance of an AI coding tool.

export type Point2 = readonly [ x: number, y: number ];
export type Point3 = readonly [ x: number, y: number, z: number ];
export interface Camera { eye: Point3; target: Point3; fov: number; ortho?: boolean; distance?: number }

/** Where the ray through a place of the view, from 0 to 1, meets the plane at `level`. Null in the sky. */
export function pointAt( { eye, target, fov, ortho, distance = 1 }: Camera, [ x, y ]: Point2, aspect: number, level: number ): Point2 | null {

	const ahead = unit( [ target[ 0 ] - eye[ 0 ], target[ 1 ] - eye[ 1 ], target[ 2 ] - eye[ 2 ] ] );
	const right = unit( [ ahead[ 1 ], - ahead[ 0 ], 0 ] );
	const up = [ right[ 1 ] * ahead[ 2 ], - right[ 0 ] * ahead[ 2 ], right[ 0 ] * ahead[ 1 ] - right[ 1 ] * ahead[ 0 ] ];
	const half = Math.tan( fov * Math.PI / 360 );
	const aside = [ 0, 1, 2 ].map( ( i ) => right[ i ] * ( 2 * x - 1 ) * aspect * half + up[ i ] * ( 1 - 2 * y ) * half );
	const from = ortho ? eye.map( ( value, i ) => value + aside[ i ] * distance ) : eye; // all rays go the same way
	const [ a, b, c ] = ortho ? ahead : ahead.map( ( value, i ) => value + aside[ i ] );
	const far = ( level - from[ 2 ] ) / c;
	return far > 0 && far < 2000 ? [ from[ 0 ] + a * far, from[ 1 ] + b * far ] : null;

}

const unit = ( [ x, y, z ]: Point3 ): Point3 => {

	const length = Math.hypot( x, y, z );
	return [ x / length, y / length, z / length ];

};
