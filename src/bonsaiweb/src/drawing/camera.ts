// This file was generated with the assistance of an AI coding tool.
//
// Cameras of drawings from the section planes of the viewer and from the
// box of the model, as Bonsai places them: a plan looks down, with x to
// the east; a section or an elevation looks along the horizontal, with y
// up (world Z) and x = y × z.

import type { Vec3 } from '../context/types.js';
import type { DrawingCamera, DrawingPoint } from './types.js';

/** A section plane as the viewer gives it: it cuts away where dot(normal, p) + offset > 0. */
export interface SectionPlane {
	normal: ArrayLike<number>;
	offset: number;
}

/** A box in world axes, in metres. */
export interface Bounds {
	min: Vec3;
	max: Vec3;
}

const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: Vec3 ): Vec3 => {

	const length = Math.hypot( ...a );
	return length > 0 ? [ a[ 0 ] / length, a[ 1 ] / length, a[ 2 ] / length ] : [ 0, 0, 1 ];

};

const corners = ( { min, max }: Bounds ): Vec3[] => [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( i ): Vec3 => [ i & 1 ? max[ 0 ] : min[ 0 ], i & 2 ? max[ 1 ] : min[ 1 ], i & 4 ? max[ 2 ] : min[ 2 ] ] );

/**
 * The camera of a drawing on a plane: it looks into the side of the plane
 * that stays (the side the viewer does not cut away), and covers the box of
 * the model, with a margin. A plane with a normal near Z gives a plan.
 *
 * @param plane - a section plane of the viewer
 * @param bounds - the box of the model: modelBounds() gives it
 * @param margin - around the model, in metres. The default is 1.
 *
 * @example
 * ```ts
 * import { cameraFromSection } from '@aeco-dev/bonsaiweb';
 *
 * // the viewer cuts away everything above 1.2 m: a plan at 1.2 m
 * const camera = cameraFromSection( { normal: [ 0, 0, 1 ], offset: - 1.2 }, { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] } );
 * console.log( camera.origin, camera.width, camera.depth );   // [ 5, 4, 1.2 ] 12 2.2
 * ```
 */
export function cameraFromSection( plane: SectionPlane, bounds: Bounds, margin = 1 ): DrawingCamera {

	const normal = unit( [ plane.normal[ 0 ] ?? 0, plane.normal[ 1 ] ?? 0, plane.normal[ 2 ] ?? 0 ] );
	// the camera is on the plane, on the side that the viewer cuts away, and looks to the side that stays
	const zAxis = normal;
	const isPlan = Math.abs( zAxis[ 2 ] ) > 0.99;
	const xAxis: Vec3 = isPlan ? [ 1, 0, 0 ] : unit( cross( [ 0, 0, 1 ], zAxis ) );
	const yAxis = cross( zAxis, xAxis );
	const centre: Vec3 = [ ( bounds.min[ 0 ] + bounds.max[ 0 ] ) / 2, ( bounds.min[ 1 ] + bounds.max[ 1 ] ) / 2, ( bounds.min[ 2 ] + bounds.max[ 2 ] ) / 2 ];
	// the projection of the middle of the box on the plane
	const distance = dot( normal, centre ) + plane.offset;
	const origin: Vec3 = [ centre[ 0 ] - normal[ 0 ] * distance, centre[ 1 ] - normal[ 1 ] * distance, centre[ 2 ] - normal[ 2 ] * distance ];
	const local = corners( bounds ).map( ( p ): Vec3 => {

		const d: Vec3 = [ p[ 0 ] - origin[ 0 ], p[ 1 ] - origin[ 1 ], p[ 2 ] - origin[ 2 ] ];
		return [ dot( d, xAxis ), dot( d, yAxis ), dot( d, zAxis ) ];

	} );
	const half = ( k: 0 | 1 ): number => Math.max( ...local.map( ( p ) => Math.abs( p[ k ] ) ) );
	const behind = Math.max( 0, ...local.map( ( p ) => - p[ 2 ] ) );
	return {
		origin,
		xAxis,
		zAxis,
		width: 2 * ( half( 0 ) + margin ),
		height: 2 * ( half( 1 ) + margin ),
		depth: behind + margin,
	};

}

/**
 * The camera of a plan: it looks down from `height` (metres, world Z) and
 * covers the box of the model with a margin.
 *
 * @example
 * ```ts
 * import { planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const camera = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
 * console.log( camera.zAxis );   // [ 0, 0, 1 ]: it looks down
 * ```
 */
export function planCamera( bounds: Bounds, height: number, margin = 1 ): DrawingCamera {

	return cameraFromSection( { normal: [ 0, 0, 1 ], offset: - height }, bounds, margin );

}

/**
 * The section plane of the viewer that a drawing cuts on: give it to
 * setClipping() to see the cut of the drawing in 3D.
 *
 * @example
 * ```ts
 * import { planCamera, sectionOfCamera } from '@aeco-dev/bonsaiweb';
 *
 * const plane = sectionOfCamera( planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 ) );
 * console.log( plane );   // { normal: [ 0, 0, 1 ], offset: -1.2 }
 * ```
 */
export function sectionOfCamera( camera: DrawingCamera ): { normal: Vec3, offset: number } {

	const normal = unit( camera.zAxis );
	return { normal, offset: - dot( normal, camera.origin ) };

}

/** A point of the plane of a camera (metres from its middle, y up) in the world. */
function onPlane( camera: DrawingCamera, p: DrawingPoint ): Vec3 {

	const y = cross( camera.zAxis, camera.xAxis );
	return [ 0, 1, 2 ].map( ( i ) => camera.origin[ i ]! + camera.xAxis[ i ]! * p.x + y[ i ]! * p.y ) as Vec3;

}

/**
 * The camera of a section on a line that the user draws on a plan, as the
 * section tool of Archicad: the plane stands on the line, from `a` to `b`,
 * and looks to the left of it. It covers the height of the model and sees
 * the model to its far side.
 *
 * @param plan - the camera of the plan
 * @param a - the start of the line, on the plane of the plan (metres)
 * @param b - the end of the line
 * @param bounds - the box of the model: modelBounds() gives it
 * @param margin - above and below the model, in metres. The default is 1.
 *
 * @example
 * ```ts
 * import { planCamera, sectionCameraFromLine } from '@aeco-dev/bonsaiweb';
 *
 * const plan = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
 * // a line across the plan, from west to east: the section looks north
 * const camera = sectionCameraFromLine( plan, { x: - 5, y: 0 }, { x: 5, y: 0 }, { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] } );
 * console.log( camera.zAxis, camera.width );   // [ 0, -1, 0 ] 10
 * ```
 */
export function sectionCameraFromLine( plan: DrawingCamera, a: DrawingPoint, b: DrawingPoint, bounds: Bounds, margin = 1 ): DrawingCamera {

	const start = onPlane( plan, a ), end = onPlane( plan, b );
	const xAxis = unit( [ end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ], 0 ] );
	// x along the line, y up: the camera looks along -z, to the left of the line
	const zAxis = cross( xAxis, [ 0, 0, 1 ] );
	const bottom = bounds.min[ 2 ] - margin, top = bounds.max[ 2 ] + margin;
	const middle: Vec3 = [ ( start[ 0 ] + end[ 0 ] ) / 2, ( start[ 1 ] + end[ 1 ] ) / 2, ( bottom + top ) / 2 ];
	const behind = Math.max( 0, ...corners( bounds ).map( ( p ) => - dot( [ p[ 0 ] - middle[ 0 ], p[ 1 ] - middle[ 1 ], p[ 2 ] - middle[ 2 ] ], zAxis ) ) );
	return {
		origin: middle,
		xAxis,
		zAxis,
		width: Math.hypot( end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ] ),
		height: top - bottom,
		depth: behind + margin,
	};

}

/**
 * The camera of a detail: the part of a drawing in the rectangle from `a`
 * to `b` (two corners on the plane of the drawing, in metres), with the same
 * plane and depth.
 *
 * @example
 * ```ts
 * import { detailCamera, planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const plan = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
 * const detail = detailCamera( plan, { x: 1, y: 1 }, { x: 3, y: 2 } );
 * console.log( detail.origin, detail.width, detail.height );   // [ 7, 5.5, 1.2 ] 2 1
 * ```
 */
export function detailCamera( camera: DrawingCamera, a: DrawingPoint, b: DrawingPoint ): DrawingCamera {

	return {
		...camera,
		origin: onPlane( camera, { x: ( a.x + b.x ) / 2, y: ( a.y + b.y ) / 2 } ),
		width: Math.abs( b.x - a.x ),
		height: Math.abs( b.y - a.y ),
	};

}

/** A size on the paper, in millimetres. */
export interface PaperSize {
	width: number;
	height: number;
}

/**
 * The parts of a drawing that is too large for the paper: a grid of cameras
 * that each fit `frame` at the scale of the drawing, in rows from the top
 * left. The parts share `overlap` millimetres of paper with their neighbours.
 * A drawing that fits gives one camera, its own.
 *
 * @param camera - the camera of the drawing
 * @param scale - the N of 1:N
 * @param frame - the room for one part on a sheet, in millimetres
 * @param overlap - the paper that two parts side by side both show, in millimetres. The default is 0.
 *
 * @example
 * ```ts
 * import { planCamera, splitCameras } from '@aeco-dev/bonsaiweb';
 *
 * // a plan of 120 × 50 m at 1:100 is 1200 × 500 mm of paper: on A1 (about 780 × 500 mm of room), two parts
 * const camera = planCamera( { min: [ 0, 0, 0 ], max: [ 118, 48, 3 ] }, 1.2 );
 * const parts = splitCameras( camera, 100, { width: 780, height: 500 } );
 * console.log( parts.length, parts[ 0 ]!.width );   // 2 60
 * ```
 */
export function splitCameras( camera: DrawingCamera, scale: number, frame: PaperSize, overlap = 0 ): DrawingCamera[] {

	const k = scale / 1000;
	const share = Math.max( 0, overlap ) * k;
	const room = { width: frame.width * k, height: frame.height * k };
	if ( room.width <= share || room.height <= share ) return [ camera ];
	// n parts of the same size cover the drawing, with n − 1 overlaps
	const count = ( size: number, max: number ): number => Math.max( 1, Math.ceil( ( size - share ) / ( max - share ) - 1e-9 ) );
	const columns = count( camera.width, room.width ), rows = count( camera.height, room.height );
	if ( columns === 1 && rows === 1 ) return [ camera ];
	const width = ( camera.width + share * ( columns - 1 ) ) / columns, height = ( camera.height + share * ( rows - 1 ) ) / rows;
	const parts: DrawingCamera[] = [];
	for ( let row = 0; row < rows; row ++ ) {

		for ( let column = 0; column < columns; column ++ ) {

			// x from the left of the drawing, y from its top: y is up on the plane
			const left = - camera.width / 2 + column * ( width - share ), top = camera.height / 2 - row * ( height - share );
			parts.push( detailCamera( camera, { x: left, y: top }, { x: left + width, y: top - height } ) );

		}

	}

	return parts;

}
