// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as geometryApi from '../../api/geometry/index.js';
import { createEntity } from '../../api/root/index.js';
import { assignContainer } from '../../api/spatial/index.js';
import { assignType } from '../../api/type/index.js';
import { getMaterial, getType } from '../../util/element.js';
import { type Vec2, frame, place } from '../placement/frames.js';
import { elevationOf, lowestStorey } from '../placement/storeys.js';
import { asEntity, asString } from '../shared/values.js';
import { type Vec3, cross, unit } from '../shared/vectors.js';
import { contexts, reshape } from './bodies.js';
import { setOf } from './materials.js';
import { checkClass } from './check.js';
import { type ProfileInfo, profileInfo, profileOf } from './profiles.js';

// columns and beams: api.geometry.add_profile_representation of the profile of the type; the elements share the profile entity

/** The profile of the type, extruded `depth` metres along Z, centred on the axis (cardinal point 5). */
export function profileShape( file: File, element: EntityInstance, depth: number ): void {

	const found = profileOf( setOf( getType( element )! ) );
	if ( ! found ) throw new Error( 'the type has no profile' );
	const usage = asEntity( getMaterial( element ) );
	if ( usage?.isA( 'IfcMaterialProfileSetUsage' ) ) usage.set( 'CardinalPoint', 5 );
	reshape( file, element, [ geometryApi.addProfileRepresentation( file, contexts( file ).body, found.profile, { depth, cardinalPoint: 5 } ) ] );

}

/** The depth of a profile across its axis, in metres: for a beam that hangs from a level. */
export function profileDepth( info: ProfileInfo | null ): number {

	const p = info?.params ?? {};
	return p.OverallDepth ?? p.YDim ?? p.Depth ?? ( p.Radius ? 2 * p.Radius : 0 );

}

/**
 * Places a column of a column type at a point on the plan of a storey, `height` metres high.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addColumn, addType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcColumnType', name: 'Column' } );
 * const column = addColumn( ifc, { type, at: [ 1, 1 ], height: 3 } );
 * console.log( column.GlobalId );
 * ```
 */
export function addColumn( file: File, { type, at, height = 3, storey = lowestStorey( file ) }: { type: EntityInstance, at: Vec2, height?: number, storey?: EntityInstance } ): EntityInstance {

	checkClass( type, [ 'IfcColumnType' ] );
	const element = createEntity( file, { ifcClass: 'IfcColumn', name: asString( type.get( 'Name' ) ) } );
	assignType( file, [ element ], type );
	assignContainer( file, [ element ], storey );
	place( file, element, frame( [ at[ 0 ], at[ 1 ], elevationOf( file, storey ) ], [ 1, 0, 0 ] ) );
	profileShape( file, element, height );
	return element;

}

export function beamPlacement( file: File, element: EntityInstance, start: Vec3, end: Vec3 ): number {

	const direction: Vec3 = [ end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ], end[ 2 ] - start[ 2 ] ];
	const length = Math.hypot( ...direction );
	if ( length < 0.01 ) throw new Error( 'a beam is 10 mm long at least' );
	// Z along the beam, Y up across it: the depth of the profile is vertical
	const z = unit( direction );
	const up: Vec3 = Math.abs( z[ 2 ] ) > 0.99 ? [ 1, 0, 0 ] : [ 0, 0, 1 ];
	const x = cross( up, z );
	place( file, element, frame( start, x, z ) );
	return length;

}

/**
 * Draws a beam (or a member) of a beam or member type from `start` to `end`
 * on the plan of a storey: its top is `height` metres above the storey.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addBeam, addType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcBeamType', name: 'Beam' } );
 * const beam = addBeam( ifc, { type, start: [ 0, 0 ], end: [ 4, 0 ], height: 3 } );
 * console.log( beam.GlobalId );
 * ```
 */
export function addBeam( file: File, { type, start, end, height = 3, storey = lowestStorey( file ) }: { type: EntityInstance, start: Vec2, end: Vec2, height?: number, storey?: EntityInstance } ): EntityInstance {

	checkClass( type, [ 'IfcBeamType', 'IfcMemberType' ] );
	const element = createEntity( file, { ifcClass: type.isA( 'IfcBeamType' ) ? 'IfcBeam' : 'IfcMember', name: asString( type.get( 'Name' ) ) } );
	assignType( file, [ element ], type );
	assignContainer( file, [ element ], storey );
	const z = elevationOf( file, storey ) + height - profileDepth( profileInfo( file, setOf( type ) ) ) / 2;
	profileShape( file, element, beamPlacement( file, element, [ start[ 0 ], start[ 1 ], z ], [ end[ 0 ], end[ 1 ], z ] ) );
	return element;

}
