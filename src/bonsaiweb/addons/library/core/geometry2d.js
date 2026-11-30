// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// 2D path helpers used by the expression language. Ported from
// ConstructionProtocol lib/geometry.mjs (offsetPolyline, bufferPolyline,
// polygonArea) and its vec/mat kit (4x4 row-major, metres).

export const vec = {
	add: ( a, b ) => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ],
	sub: ( a, b ) => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ],
	scale: ( a, s ) => [ a[ 0 ] * s, a[ 1 ] * s, a[ 2 ] * s ],
	dot: ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ],
	cross: ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ],
	length: ( a ) => Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] ),
	normalize: ( a ) => vec.scale( a, 1 / vec.length( a ) ),
};

// 4x4 row-major matrices, metres, as ifcopenshell.util.placement uses.
export const mat = {
	identity: () => [[ 1, 0, 0, 0 ], [ 0, 1, 0, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ]],
	translate: ( x = 0, y = 0, z = 0 ) => [[ 1, 0, 0, x ], [ 0, 1, 0, y ], [ 0, 0, 1, z ], [ 0, 0, 0, 1 ]],
	rotateZ: ( degrees ) => {

		const a = degrees * Math.PI / 180, c = Math.cos( a ), s = Math.sin( a );
		return [[ c, - s, 0, 0 ], [ s, c, 0, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ]];

	},
	rotateY: ( degrees ) => {

		const a = degrees * Math.PI / 180, c = Math.cos( a ), s = Math.sin( a );
		return [[ c, 0, s, 0 ], [ 0, 1, 0, 0 ], [ - s, 0, c, 0 ], [ 0, 0, 0, 1 ]];

	},
	multiply: ( ...matrices ) => matrices.reduce( ( a, b ) => a.map( ( row ) => b[ 0 ].map( ( _, j ) => row.reduce( ( sum, v, i ) => sum + v * b[ i ][ j ], 0 ) ) ) ),
	apply: ( m, p ) => [ 0, 1, 2 ].map( ( i ) => m[ i ][ 0 ] * p[ 0 ] + m[ i ][ 1 ] * p[ 1 ] + m[ i ][ 2 ] * p[ 2 ] + m[ i ][ 3 ] ),
	// Position and heading (degrees about Z) on the ground plane.
	place: ( [ x, y, z = 0 ], heading = 0 ) => mat.multiply( mat.translate( x, y, z ), mat.rotateZ( heading ) ),
};

// Offset a 2D polyline sideways by `distance` (positive = right of travel),
// mitring the corners. `closed` treats it as a ring.
export function offsetPolyline( points, distance, closed = false ) {

	const n = points.length;
	const normal = ( a, b ) => {

		const dx = b[ 0 ] - a[ 0 ], dy = b[ 1 ] - a[ 1 ], l = Math.hypot( dx, dy );
		return [ dy / l, - dx / l ];

	};

	return points.map( ( p, i ) => {

		const prev = closed ? points[ ( i - 1 + n ) % n ] : points[ i - 1 ];
		const next = closed ? points[ ( i + 1 ) % n ] : points[ i + 1 ];
		const n0 = prev ? normal( prev, p ) : null;
		const n1 = next ? normal( p, next ) : null;
		if ( ! n0 || ! n1 ) {

			const m = n0 ?? n1;
			return [ p[ 0 ] + m[ 0 ] * distance, p[ 1 ] + m[ 1 ] * distance ];

		}

		const bx = n0[ 0 ] + n1[ 0 ], by = n0[ 1 ] + n1[ 1 ];
		const scale = distance / Math.max( 0.2, ( bx * n1[ 0 ] + by * n1[ 1 ] ) );
		return [ p[ 0 ] + bx * scale, p[ 1 ] + by * scale ];

	} );

}

// Ring polygon of a polyline with a width (a route or a walkway).
export function bufferPolyline( points, width ) {

	const left = offsetPolyline( points, - width / 2 );
	const right = offsetPolyline( points, width / 2 );
	return [ ...right, ...left.reverse() ];

}

export function polygonArea( points ) {

	let area = 0;
	for ( let i = 0; i < points.length; i ++ ) {

		const [ x0, y0 ] = points[ i ], [ x1, y1 ] = points[ ( i + 1 ) % points.length ];
		area += x0 * y1 - x1 * y0;

	}

	return area / 2;

}
