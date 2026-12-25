// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as geometryApi from '../../api/geometry/index.js';
import { createEntity } from '../../api/root/index.js';
import { assignContainer } from '../../api/spatial/index.js';
import { assignType } from '../../api/type/index.js';
import { getType } from '../../util/element.js';
import { calculateUnitScale } from '../../util/unit.js';
import { type Vec2, apply, frame, place, placementOf } from '../placement/frames.js';
import { elevationOf, lowestStorey } from '../placement/storeys.js';
import { asEntities, asEntity, asNumbers, asString } from '../shared/values.js';
import { bodyItems, contexts, reshape } from './bodies.js';
import { thicknessOf } from './materials.js';
import { checkClass } from './check.js';

// slabs: the placement at the elevation of the storey less the depth; the outline on the plan

export function slabShape( file: File, slab: EntityInstance, outline: Vec2[], elevation: number ): void {

	if ( outline.length < 3 ) throw new Error( 'a slab needs three points at least' );
	const depth = thicknessOf( file, getType( slab ) );
	place( file, slab, frame( [ 0, 0, elevation - depth ], [ 1, 0, 0 ] ) );
	const closed = [ ...outline, outline[ 0 ]! ].map( ( [ x, y ] ): [ number, number ] => [ x, y ] );
	reshape( file, slab, [ geometryApi.addSlabRepresentation( file, contexts( file ).body, { depth, polyline: closed } ) ] );

}

/**
 * Draws a slab of a slab type with an outline on the plan of a storey: its top is at the storey elevation.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addSlab, addType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcSlabType', name: 'Slab 250', layers: [ { material: 'Concrete', thickness: 0.25 } ] } );
 * const slab = addSlab( ifc, { type, outline: [ [ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ] ] } );
 * console.log( slab.GlobalId );
 * ```
 */
export function addSlab( file: File, { type, outline, storey = lowestStorey( file ) }: { type: EntityInstance, outline: Vec2[], storey?: EntityInstance } ): EntityInstance {

	checkClass( type, [ 'IfcSlabType' ] );
	const slab = createEntity( file, { ifcClass: 'IfcSlab', name: asString( type.get( 'Name' ) ) } );
	assignType( file, [ slab ], type );
	assignContainer( file, [ slab ], storey );
	slabShape( file, slab, outline, elevationOf( file, storey ) );
	return slab;

}

export function outlineOf( file: File, slab: EntityInstance ): Vec2[] {

	const matrix = placementOf( slab );
	const s = calculateUnitScale( file );
	const solid = bodyItems( slab ).find( ( item ) => item.isA( 'IfcExtrudedAreaSolid' ) );
	const curve = asEntity( asEntity( solid?.get( 'SweptArea' ) )?.get( 'OuterCurve' ) );
	const points = curve?.isA( 'IfcPolyline' ) ? asEntities( curve.get( 'Points' ) ).map( ( p ) => asNumbers( p.get( 'Coordinates' ) ) )
		: ( asEntity( curve?.get( 'Points' ) )?.get( 'CoordList' ) as number[][] | undefined ) ?? [];
	const plan = points.map( ( p ) => apply( matrix, [ p[ 0 ]! * s, p[ 1 ]! * s, 0 ] ) ).map( ( p ) => [ p[ 0 ], p[ 1 ] ] as Vec2 );
	const first = plan[ 0 ], last = plan.at( - 1 );
	return first && last && Math.hypot( first[ 0 ] - last[ 0 ], first[ 1 ] - last[ 1 ] ) < 1e-6 ? plan.slice( 0, - 1 ) : plan;

}
