// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { connectWall, regenerateWallRepresentation } from '../../api/geometry/index.js';
import { createEntity } from '../../api/root/index.js';
import { assignContainer } from '../../api/spatial/index.js';
import { assignType } from '../../api/type/index.js';
import { getContainer, getMaterial, getType } from '../../util/element.js';
import { calculateUnitScale } from '../../util/unit.js';
import { type Vec2, frame, place } from '../placement/frames.js';
import { elevationOf, lowestStorey } from '../placement/storeys.js';
import { asEntities, asEntity, asString } from '../shared/values.js';
import type { Vec3 } from '../shared/vectors.js';
import { axisOf } from './axis.js';
import { reshape } from './bodies.js';
import { thicknessOf } from './materials.js';
import { checkClass } from './check.js';
import { fillingsOf, placeFilling, placeIn } from './openings.js';

// walls, as Bonsai draws them: the placement at the start, X along the axis

/** Makes the body and the axis of a wall again with api.geometry.regenerate_wall_representation: the joins cut or extend the body. */
function rebuildWall( file: File, wall: EntityInstance ): void {

	const { start, end, height } = axisOf( file, wall );
	regenerateWallRepresentation( file, wall, { length: Math.hypot( end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ] ), height } );

}

/**
 * Draws a wall of a wall type from `start` to `end` on the plan of a storey
 * (the lowest one when not given), `height` metres high. The layers of the
 * type are centred on the axis.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ], height: 3 } );
 * console.log( wall.GlobalId );
 * ```
 */
export function addWall( file: File, { type, start, end, height = 3, storey = lowestStorey( file ) }: { type: EntityInstance, start: Vec2, end: Vec2, height?: number, storey?: EntityInstance } ): EntityInstance {

	checkClass( type, [ 'IfcWallType' ] );
	const along: Vec3 = [ end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ], 0 ];
	const length = Math.hypot( ...along );
	if ( length < 0.01 ) throw new Error( 'a wall is 10 mm long at least' );
	const thickness = thicknessOf( file, type );
	if ( ! thickness ) throw new Error( 'the type of the wall has no layers' );

	const wall = createEntity( file, { ifcClass: 'IfcWall', name: asString( type.get( 'Name' ) ) } );
	assignType( file, [ wall ], type );
	assignContainer( file, [ wall ], storey );
	place( file, wall, frame( [ start[ 0 ], start[ 1 ], elevationOf( file, storey ) ], along ) );
	asEntity( getMaterial( wall ) )!.set( 'OffsetFromReferenceLine', - thickness / 2 / calculateUnitScale( file ) ); // half of the layers on each side of the line
	regenerateWallRepresentation( file, wall, { length, height } ); // the line and the body
	return wall;

}

/**
 * Moves the ends of a wall or changes its height. Its doors and windows keep
 * their distance from the start of the wall, and the walls joined to it follow.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, editWall } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * editWall( ifc, wall, { end: [ 8, 0 ] } );   // the doors and the windows stay in place
 * ```
 */
export function editWall( file: File, wall: EntityInstance, { start, end, height }: { start?: Vec2, end?: Vec2, height?: number } ): EntityInstance {

	const now = axisOf( file, wall );
	const along: Vec3 = [ ( end ?? now.end )[ 0 ] - ( start ?? now.start )[ 0 ], ( end ?? now.end )[ 1 ] - ( start ?? now.start )[ 1 ], 0 ];
	const length = Math.hypot( ...along );
	if ( length < 0.01 ) throw new Error( 'a wall is 10 mm long at least' );
	const fillings = fillingsOf( wall ).map( ( item ) => ( { ...item, at: placeIn( now, item.opening ) } ) );
	const storey = getContainer( wall );

	reshape( file, wall, [] ); // api keeps the length of the old line when there is one
	place( file, wall, frame( [ ( start ?? now.start )[ 0 ], ( start ?? now.start )[ 1 ], storey ? elevationOf( file, storey ) : now.start[ 2 ] ], along ) );
	const usage = asEntity( getMaterial( wall ) );
	if ( usage?.isA( 'IfcMaterialLayerSetUsage' ) ) usage.set( 'OffsetFromReferenceLine', - thicknessOf( file, getType( wall ) ) / 2 / calculateUnitScale( file ) );
	regenerateWallRepresentation( file, wall, { length, height: height ?? now.height } );
	for ( const relation of [ ...asEntities( wall.get( 'ConnectedTo' ) ), ...asEntities( wall.get( 'ConnectedFrom' ) ) ] ) {

		if ( ! relation.isA( 'IfcRelConnectsPathElements' ) ) continue;
		for ( const side of [ 'RelatingElement', 'RelatedElement' ] ) if ( asEntity( relation.get( side ) )!.id() !== wall.id() ) rebuildWall( file, asEntity( relation.get( side ) )! );

	}

	for ( const { opening, filling, at } of fillings ) {

		if ( filling ) placeFilling( file, wall, opening, filling, at );

	}

	return wall;

}

/**
 * Joins two walls as Bonsai does. The ends near the point where the axes
 * cross go to that point, api.geometry.connect_wall relates the walls, and
 * regenerate_wall_representation cuts or extends the bodies. Two ends at
 * the point make an L; a wall that the point is inside of keeps its ends,
 * and the other wall stops at its face (a T).
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, joinWalls } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const first = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * const second = addWall( ifc, { type, start: [ 5, 0 ], end: [ 5, 4 ] } );
 * joinWalls( ifc, first, second );
 * ```
 */
export function joinWalls( file: File, first: EntityInstance, second: EntityInstance ): void {

	const walls: [ EntityInstance, EntityInstance ] = [ first, second ];
	const [ a, b ] = walls.map( ( wall ) => axisOf( file, wall ) ) as [ ReturnType<typeof axisOf>, ReturnType<typeof axisOf> ];
	const da: Vec2 = [ a.end[ 0 ] - a.start[ 0 ], a.end[ 1 ] - a.start[ 1 ] ];
	const db: Vec2 = [ b.end[ 0 ] - b.start[ 0 ], b.end[ 1 ] - b.start[ 1 ] ];
	const denominator = da[ 0 ] * db[ 1 ] - da[ 1 ] * db[ 0 ];
	if ( Math.abs( denominator ) < 1e-9 ) throw new Error( 'the walls are parallel' );
	// the parameter of the point along each wall: 0 at its start, 1 at its end
	const t = ( ( b.start[ 0 ] - a.start[ 0 ] ) * db[ 1 ] - ( b.start[ 1 ] - a.start[ 1 ] ) * db[ 0 ] ) / denominator;
	const u = ( ( b.start[ 0 ] - a.start[ 0 ] ) * da[ 1 ] - ( b.start[ 1 ] - a.start[ 1 ] ) * da[ 0 ] ) / denominator;
	const inside = ( along: number ): boolean => along > 0.05 && along < 0.95;
	if ( inside( t ) && inside( u ) ) throw new Error( 'the walls cross: join a wall at one of its ends' );
	for ( const [ wall, axis, along ] of [[ walls[ 0 ], a, t ], [ walls[ 1 ], b, u ]] as [ EntityInstance, ReturnType<typeof axisOf>, number ][] ) {

		if ( inside( along ) ) continue;
		const point: Vec2 = [ axis.start[ 0 ] + ( axis.end[ 0 ] - axis.start[ 0 ] ) * along, axis.start[ 1 ] + ( axis.end[ 1 ] - axis.start[ 1 ] ) * along ];
		editWall( file, wall, along >= 0.5 ? { end: point } : { start: point } );

	}

	// the wall with an end at the point relates to the other one: at its path for a T
	const [ relating, related ] = inside( t ) ? [ walls[ 1 ], walls[ 0 ] ] : walls;
	connectWall( file, relating, related, { isAtpath: inside( t ) || inside( u ) } );
	rebuildWall( file, relating );
	rebuildWall( file, related );

}
