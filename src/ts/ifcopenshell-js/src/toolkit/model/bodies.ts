// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { addContext } from '../../api/context/index.js';
import { addMeshRepresentation, assignRepresentation, removeRepresentation, unassignRepresentation } from '../../api/geometry/index.js';
import { getContext } from '../../util/representation.js';
import { ShapeBuilder } from '../../util/shape_builder.js';
import { calculateUnitScale } from '../../util/unit.js';
import type { Vec2 } from '../placement/frames.js';
import { asEntities, asEntity } from '../shared/values.js';
import type { Vec3 } from '../shared/vectors.js';

/**
 * The body of an element or a type, in metres, in the frame of its
 * placement. A box has its corner at the origin. An extrusion is an outline
 * on the XY plane, with holes, extruded `depth` along Z. A mesh is points
 * and faces (each face is the indices of its points).
 */
export type Shape =
	| { kind: 'box', size: Vec3 }
	| { kind: 'extrusion', outline: Vec2[], holes?: Vec2[][], depth: number }
	| { kind: 'mesh', vertices: Vec3[], faces: number[][] };

/** Where a file keeps its shapes: the 3D body always, and the plan when the file has a context for it. @internal */
export function contexts( file: File ): { body: EntityInstance, plan: EntityInstance | null } {

	const model = getContext( file, 'Model' ) ?? addContext( file, { contextType: 'Model' } );
	const body = getContext( file, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } ) ?? addContext( file, { contextType: 'Model', contextIdentifier: 'Body', targetView: 'MODEL_VIEW', parent: model } );
	return { body, plan: getContext( file, 'Plan', { subcontext: 'Body', targetView: 'PLAN_VIEW' } ) ?? null };

}

// THE GEOMETRY

/** Replaces the representations of a product with new ones. @internal */
export function reshape( file: File, product: EntityInstance, representations: EntityInstance[] ): void {

	const shape = asEntity( product.get( 'Representation' ) );
	for ( const representation of asEntities( shape?.get( 'Representations' ) ) ) {

		unassignRepresentation( file, product, representation );
		removeRepresentation( file, representation );

	}

	for ( const representation of representations ) assignRepresentation( file, product, representation );

}

/** The items of the Body representation of a product. @internal */
export const bodyItems = ( product: EntityInstance ): EntityInstance[] => asEntities( asEntity( product.get( 'Representation' ) )?.get( 'Representations' ) )
	.filter( ( item ) => item.get( 'RepresentationIdentifier' ) === 'Body' ).flatMap( ( item ) => asEntities( item.get( 'Items' ) ) );

/** The extruded solid of a body item: the first operand of a clipped wall. @internal */
export function solidOf( item: EntityInstance | null ): EntityInstance | null {

	let found = item;
	while ( found?.isA( 'IfcBooleanResult' ) ) found = asEntity( found.get( 'FirstOperand' ) );
	return found?.isA( 'IfcExtrudedAreaSolid' ) ? found : null;

}

/** A Body representation of a shape in metres, in the units of the file. @internal */
export function bodyOf( file: File, shape: Shape ): EntityInstance {

	const body = contexts( file ).body;
	// addMeshRepresentation takes metres and converts them itself
	if ( shape.kind === 'mesh' ) return addMeshRepresentation( file, body, [ shape.vertices ], { faces: [ shape.faces ] } );
	const s = 1 / calculateUnitScale( file );
	const builder = new ShapeBuilder( file );
	const scaled = ( points: Vec2[] ): number[][] => points.map( ( [ x, y ] ) => [ x * s, y * s ] );
	let profile: EntityInstance;
	let depth: number;
	if ( shape.kind === 'box' ) {

		if ( shape.size.some( ( v ) => ! ( v > 0 ) ) ) throw new Error( 'a box needs three positive sizes' );
		profile = builder.profile( builder.rectangle( { size: [ shape.size[ 0 ] * s, shape.size[ 1 ] * s ] } ) );
		depth = shape.size[ 2 ];

	} else {

		if ( shape.outline.length < 3 ) throw new Error( 'an extrusion needs an outline of three points at least' );
		if ( ! ( shape.depth > 0 ) ) throw new Error( 'an extrusion needs a positive depth' );
		const holes = ( shape.holes ?? [] ).map( ( hole ) => builder.polyline( scaled( hole ), { closed: true } ) );
		profile = builder.profile( builder.polyline( scaled( shape.outline ), { closed: true } ), holes.length ? { innerCurves: holes } : {} );
		depth = shape.depth;

	}

	return builder.getRepresentation( body, [ builder.extrude( profile, { magnitude: depth * s } ) ] );

}
