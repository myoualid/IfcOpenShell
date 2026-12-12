// This file was generated with the assistance of an AI coding tool.
//
// Places on the earth: latitude, longitude and height on the WGS84
// ellipsoid, earth-centred coordinates (ECEF, metres), and the east-north-up
// frame of a place. Plain functions with no viewer: they run in Node too.

import type { Vec3 } from '../context/types.js';

/** A place: latitude and longitude in degrees, height in metres above the WGS84 ellipsoid. */
export interface Geodetic {
	lat: number;
	lon: number;
	h: number;
}

/** A 4x4 matrix: 16 numbers, column-major, in metres. */
export type Matrix4 = [
	number, number, number, number,
	number, number, number, number,
	number, number, number, number,
	number, number, number, number,
];

/** The semi-major axis of the WGS84 ellipsoid, in metres. */
export const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * ( 2 - WGS84_F );
const WGS84_B = WGS84_A * ( 1 - WGS84_F );
const DEG = Math.PI / 180;

/**
 * The earth-centred coordinates (ECEF, metres) of a place.
 *
 * @example
 * ```ts
 * import { ecefToGeodetic, geodeticToEcef } from '@aeco-dev/bonsaiweb';
 *
 * const point = geodeticToEcef( 34.02, -6.84, 0 );   // Rabat, on the ellipsoid
 * console.log( ecefToGeodetic( point ) );            // { lat: 34.02, lon: -6.84, h: 0 }
 * ```
 */
export function geodeticToEcef( lat: number, lon: number, h = 0 ): Vec3 {

	const sl = Math.sin( lat * DEG );
	const cl = Math.cos( lat * DEG );
	const so = Math.sin( lon * DEG );
	const co = Math.cos( lon * DEG );
	const n = WGS84_A / Math.sqrt( 1 - WGS84_E2 * sl * sl );
	return [ ( n + h ) * cl * co, ( n + h ) * cl * so, ( n * ( 1 - WGS84_E2 ) + h ) * sl ];

}

/**
 * The place of earth-centred coordinates (ECEF, metres).
 *
 * @example
 * ```ts
 * import { ecefToGeodetic } from '@aeco-dev/bonsaiweb';
 *
 * const { lat, lon, h } = ecefToGeodetic( [ 6378137, 0, 0 ] );
 * console.log( lat, lon, h );   // 0 0 0: on the equator at Greenwich
 * ```
 */
export function ecefToGeodetic( point: Vec3 ): Geodetic {

	const [ x, y, z ] = point;
	const r = Math.hypot( x, y );
	const lon = Math.atan2( y, x );
	let lat = Math.atan2( z, r * ( 1 - WGS84_E2 ) );
	let h = 0;
	for ( let i = 0; i < 6; i ++ ) {

		const s = Math.sin( lat );
		const c = Math.cos( lat );
		const n = WGS84_A / Math.sqrt( 1 - WGS84_E2 * s * s );
		h = Math.abs( c ) > 1e-6 ? r / c - n : Math.abs( z ) / Math.abs( s ) - n * ( 1 - WGS84_E2 );
		lat = Math.atan2( z, r * ( 1 - WGS84_E2 * n / ( n + h ) ) );

	}

	return { lat: lat / DEG, lon: lon / DEG, h };

}

/**
 * The east-north-up frame of a place as a matrix: x east, y north, z up, in
 * metres, to earth-centred coordinates. A tile of a region is in this frame.
 *
 * @example
 * ```ts
 * import { enuToEcef, transformPoint } from '@aeco-dev/bonsaiweb';
 *
 * const frame = enuToEcef( 34.02, -6.84 );
 * const roof = transformPoint( frame, [ 0, 0, 30 ] );   // 30 m above the place, in ECEF
 * ```
 */
export function enuToEcef( lat: number, lon: number, h = 0 ): Matrix4 {

	const sl = Math.sin( lat * DEG );
	const cl = Math.cos( lat * DEG );
	const so = Math.sin( lon * DEG );
	const co = Math.cos( lon * DEG );
	const [ x, y, z ] = geodeticToEcef( lat, lon, h );
	return [
		- so, co, 0, 0,
		- sl * co, - sl * so, cl, 0,
		cl * co, cl * so, sl, 0,
		x, y, z, 1,
	];

}

/**
 * Applies a matrix to a point.
 *
 * @example
 * ```ts
 * import { enuToEcef, ecefToGeodetic, transformPoint } from '@aeco-dev/bonsaiweb';
 *
 * const east = transformPoint( enuToEcef( 0, 0 ), [ 1000, 0, 0 ] );
 * console.log( ecefToGeodetic( east ).lon );   // approximately 0.009: 1 km east of 0, 0
 * ```
 */
export function transformPoint( m: Matrix4, p: Vec3 ): Vec3 {

	return [
		m[ 0 ] * p[ 0 ] + m[ 4 ] * p[ 1 ] + m[ 8 ] * p[ 2 ] + m[ 12 ],
		m[ 1 ] * p[ 0 ] + m[ 5 ] * p[ 1 ] + m[ 9 ] * p[ 2 ] + m[ 13 ],
		m[ 2 ] * p[ 0 ] + m[ 6 ] * p[ 1 ] + m[ 10 ] * p[ 2 ] + m[ 14 ],
	];

}

/** The rotation of a matrix applied to a direction. @internal */
export function rotateDirection( m: Matrix4, d: Vec3 ): Vec3 {

	return [
		m[ 0 ] * d[ 0 ] + m[ 4 ] * d[ 1 ] + m[ 8 ] * d[ 2 ],
		m[ 1 ] * d[ 0 ] + m[ 5 ] * d[ 1 ] + m[ 9 ] * d[ 2 ],
		m[ 2 ] * d[ 0 ] + m[ 6 ] * d[ 1 ] + m[ 10 ] * d[ 2 ],
	];

}

/** The inverse of a rotation and a translation. @internal */
export function rigidInverse( m: Matrix4 ): Matrix4 {

	const tx = - ( m[ 0 ] * m[ 12 ] + m[ 1 ] * m[ 13 ] + m[ 2 ] * m[ 14 ] );
	const ty = - ( m[ 4 ] * m[ 12 ] + m[ 5 ] * m[ 13 ] + m[ 6 ] * m[ 14 ] );
	const tz = - ( m[ 8 ] * m[ 12 ] + m[ 9 ] * m[ 13 ] + m[ 10 ] * m[ 14 ] );
	return [
		m[ 0 ], m[ 4 ], m[ 8 ], 0,
		m[ 1 ], m[ 5 ], m[ 9 ], 0,
		m[ 2 ], m[ 6 ], m[ 10 ], 0,
		tx, ty, tz, 1,
	];

}

/**
 * The first hit (t > 0) of the line o + t d with the ellipsoid, or null.
 * @internal
 */
export function rayEllipsoid( o: Vec3, d: Vec3 ): number | null {

	const ox = o[ 0 ] / WGS84_A;
	const oy = o[ 1 ] / WGS84_A;
	const oz = o[ 2 ] / WGS84_B;
	const dx = d[ 0 ] / WGS84_A;
	const dy = d[ 1 ] / WGS84_A;
	const dz = d[ 2 ] / WGS84_B;
	const a = dx * dx + dy * dy + dz * dz;
	const b = 2 * ( ox * dx + oy * dy + oz * dz );
	const c = ox * ox + oy * oy + oz * oz - 1;
	const disc = b * b - 4 * a * c;
	if ( disc < 0 || a === 0 ) return null;
	const q = Math.sqrt( disc );
	const t0 = ( - b - q ) / ( 2 * a );
	const t1 = ( - b + q ) / ( 2 * a );
	if ( t0 > 0 ) return t0;
	return t1 > 0 ? t1 : null;

}
