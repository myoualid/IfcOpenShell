// This file was generated with the assistance of an AI coding tool.
//
// The place of a model in a federation, as src/ifcviewer/FederationMath.cpp has it.

import type { File } from '../../core.js';
import { convert } from '../../util/unit.js';
import { getGeoreference } from '../placement/index.js';
import { movePoint, multiplyMatrices } from '../shared/matrices.js';
import { type Vec3, scale, sub } from '../shared/vectors.js';
import type { Federation, FederationModel } from './ifcfed.js';

const DEGREES = Math.PI / 180;
const unitOf = ( { config: { unit } }: Federation ): number => convert( 1, unit.prefix, unit.name, '', 'METRE' );
const shift = ( [ x, y, z ]: Vec3 ): number[] => [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1 ];

/**
 * The matrix from the coordinates of a model to those of its federation, in
 * metres and column by column. `file` is the file of the model: it says where
 * the model is on the map. With invertMatrix() and multiplyMatrices() of
 * toolkit/placement, one model goes into the coordinates of another one.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { getModelMatrix, readIfcfed } from 'ifcopenshell/toolkit/federation';
 * import { movePoint } from 'ifcopenshell/toolkit/placement';
 *
 * const { federation } = readIfcfed( await readFile( 'town-hall.ifcfed', 'utf8' ) );
 * const [ model ] = federation.models;
 * const file = open( await readFile( model.source.path! ) );
 * console.log( 'its origin is at', movePoint( getModelMatrix( federation, model, file ), [ 0, 0, 0 ] ) );
 * ```
 */
export function getModelMatrix( federation: Federation, { model_transformation: move }: FederationModel, file: File ): Float64Array<ArrayBuffer> {

	const toMetres = unitOf( federation );
	const { matrix: toMap, projectLengthToMeters, mapUnitToMeters } = getGeoreference( file );
	const turn = ( [ x, y, z ]: Vec3 ): number[] => {

		const [ [ cx, sx ], [ cy, sy ], [ cz, sz ] ] = [ x, y, z ].map( ( angle ) => [ Math.cos( angle * DEGREES ), Math.sin( angle * DEGREES ) ] ) as [ number[], number[], number[] ];
		return [ cz * cy, sz * cy, - sy, 0, cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx, 0, cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx, 0, 0, 0, 0, 1 ];

	};

	const { xyz, rz_deg } = federation.federated_false_origin;
	const parts: ArrayLike<number>[] = [ turn( [ 0, 0, rz_deg ] ), shift( scale( xyz, - toMetres ) ) ];
	if ( move ) {

		const a = move.a_frame === 'ModelLocal' ? movePoint( toMap, scale( move.a, projectLengthToMeters ) ) : scale( move.a, mapUnitToMeters );
		const pivot = scale( move.pivot, toMetres );
		const turned = multiplyMatrices( multiplyMatrices( shift( pivot ), turn( move.rxyz_deg ) ), shift( scale( pivot, - 1 ) ) );
		parts.push( shift( sub( scale( move.b, toMetres ), movePoint( turned, a ) ) ), turned );

	}

	return parts.reduceRight<Float64Array<ArrayBuffer>>( ( all, part ) => multiplyMatrices( part, all ), Float64Array.from( toMap ) );

}

/**
 * A false origin at a point of a model, with the north of the model up: the
 * one that Bonsai Viewer takes from the first model of a new federation.
 * Without it, a model on the map is so far from the origin that a viewer
 * draws it with errors. `point` is in the coordinates of the model, in metres.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { createFederation, guessFalseOrigin } from 'ifcopenshell/toolkit/federation';
 *
 * const project = createFederation( 'Town hall' );
 * project.federated_false_origin = guessFalseOrigin( project, open( await readFile( 'architecture.ifc' ) ), [ 12, 4, 0 ] );
 * ```
 */
export function guessFalseOrigin( federation: Federation, file: File, point: Vec3 ): Federation[ 'federated_false_origin' ] {

	const { matrix } = getGeoreference( file );
	return { xyz: scale( movePoint( matrix, point ), 1 / unitOf( federation ) ), rz_deg: - Math.atan2( matrix[ 1 ]!, matrix[ 0 ]! ) / DEGREES || 0 };

}
