// This file was generated with the assistance of an AI coding tool.

import type { AttributeValueType, EntityInstance, File } from '../../core.js';
import { getPset } from '../../util/element.js';
import { calculateUnitScale } from '../../util/unit.js';
import { invertMatrix, multiplyMatrices } from '../shared/matrices.js';
import { asEntity, asNumber, asNumbers, hasAttribute } from '../shared/values.js';
import { type Vec3, cross, unit } from '../shared/vectors.js';

/** Where an IFC file is on the map: its map conversion as a matrix, and its units. */
export interface Georef {
	hasCoordinateOperation: boolean;
	/** 4x4, column-major, in metres */
	matrix: Float64Array;
	projectLengthToMeters: number;
	mapUnitToMeters: number;
}

interface Helmert { e: number, n: number, h: number, xaa: number, xao: number, scale: number, fx: number, fy: number, fz: number }

// The Helmert parameters of the first coordinate operation, or null.
function helmertParameters( file: File ): Helmert | null {

	const p: Helmert = { e: 0, n: 0, h: 0, xaa: 0, xao: 0, scale: 1, fx: 1, fy: 1, fz: 1 };
	if ( file.schema() === 'IFC2X3' ) {

		const project = file.byType( 'IfcProject' )[ 0 ];
		const values = project && getPset( project, 'ePSet_MapConversion' ) as Record<string, AttributeValueType> | null;
		if ( ! values ) return null;
		p.e = asNumber( values.Eastings, 0 );
		p.n = asNumber( values.Northings, 0 );
		p.h = asNumber( values.OrthogonalHeight, 0 );
		p.xaa = asNumber( values.XAxisAbscissa, 0 );
		p.xao = asNumber( values.XAxisOrdinate, 0 );
		p.scale = asNumber( values.Scale, 1 );

	} else {

		const operation = file.byType( 'IfcCoordinateOperation' )[ 0 ];
		if ( ! operation ) return null;
		if ( operation.isA( 'IfcMapConversion' ) ) {

			p.e = asNumber( operation.get( 'Eastings' ), 0 );
			p.n = asNumber( operation.get( 'Northings' ), 0 );
			p.h = asNumber( operation.get( 'OrthogonalHeight' ), 0 );
			p.xaa = asNumber( operation.get( 'XAxisAbscissa' ), 0 );
			p.xao = asNumber( operation.get( 'XAxisOrdinate' ), 0 );
			p.scale = asNumber( operation.get( 'Scale' ), 1 );
			if ( operation.isA( 'IfcMapConversionScaled' ) ) {

				const prefix = hasAttribute( operation, 'FactorX' ) ? 'Factor' : 'Scale';
				p.fx = asNumber( operation.get( `${ prefix }X` ), 1 );
				p.fy = asNumber( operation.get( `${ prefix }Y` ), 1 );
				p.fz = asNumber( operation.get( `${ prefix }Z` ), 1 );

			}

		} else if ( operation.isA( 'IfcRigidOperation' ) ) {

			p.e = asNumber( operation.get( 'FirstCoordinate' ), 0 );
			p.n = asNumber( operation.get( 'SecondCoordinate' ), 0 );
			p.h = asNumber( operation.get( 'Height' ), 0 );

		} else {

			return null;

		}

	}

	if ( p.scale === 0 ) p.scale = 1;
	if ( p.xaa === 0 && p.xao === 0 ) p.xaa = 1;
	return p;

}

const vec = ( values: number[] ): Vec3 => [ values[ 0 ] ?? 0, values[ 1 ] ?? 0, values[ 2 ] ?? 0 ];

// An IfcAxis2Placement3D as a matrix, its translation in metres.
function axis2Placement( placement: EntityInstance, toMeters: number ): number[] {

	const ratios = ( name: string, fallback: Vec3 ): Vec3 => {

		const direction = hasAttribute( placement, name ) ? asEntity( placement.get( name ) ) : null;
		return direction ? vec( asNumbers( direction.get( 'DirectionRatios' ) ) ) : fallback;

	};

	const origin = vec( asNumbers( asEntity( placement.get( 'Location' ) )?.get( 'Coordinates' ) ) );
	const z = unit( ratios( 'Axis', [ 0, 0, 1 ] ) );
	const ref = ratios( 'RefDirection', [ 1, 0, 0 ] );
	const dot = ref[ 0 ] * z[ 0 ] + ref[ 1 ] * z[ 1 ] + ref[ 2 ] * z[ 2 ];
	const x = unit( [ ref[ 0 ] - dot * z[ 0 ], ref[ 1 ] - dot * z[ 1 ], ref[ 2 ] - dot * z[ 2 ] ] );
	const y = cross( z, x );
	return [ ...x, 0, ...y, 0, ...z, 0, ...origin.map( ( value ) => value * toMeters ), 1 ];

}

function worldCoordinateSystem( file: File ): EntityInstance | null {

	let wcs: EntityInstance | null = null;
	for ( const context of file.byTypeExclSubtypes( 'IfcGeometricRepresentationContext' ) ) {

		const placement = asEntity( context.get( 'WorldCoordinateSystem' ) );
		if ( ! placement?.isA( 'IfcAxis2Placement3D' ) ) continue;
		wcs = placement;
		if ( context.get( 'ContextType' ) === 'Model' ) break;

	}

	return wcs;

}

/**
 * Where an IFC file is on the map. When the file has no coordinate operation,
 * the matrix is the identity matrix. The units are always given.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { getGeoreference } from 'ifcopenshell/toolkit/placement';
 *
 * const ifc = open( await readFile( 'model.ifc' ) );
 * const { hasCoordinateOperation, matrix } = getGeoreference( ifc );
 * if ( hasCoordinateOperation ) console.log( 'map x, y, z:', matrix[ 12 ], matrix[ 13 ], matrix[ 14 ] );
 * ```
 */
export function getGeoreference( file: File ): Georef {

	const toMeters = calculateUnitScale( file );
	const params = helmertParameters( file );
	if ( ! params ) {

		const matrix = new Float64Array( 16 );
		matrix[ 0 ] = matrix[ 5 ] = matrix[ 10 ] = matrix[ 15 ] = 1;
		return { hasCoordinateOperation: false, matrix, projectLengthToMeters: toMeters, mapUnitToMeters: toMeters };

	}

	const mapUnitToMeters = toMeters / params.scale;
	const theta = Math.atan2( params.xao, params.xaa );
	const c = Math.cos( theta );
	const s = Math.sin( theta );
	const helmert = Float64Array.of(
		c * params.fx, s * params.fx, 0, 0,
		- s * params.fy, c * params.fy, 0, 0,
		0, 0, params.fz, 0,
		params.e * mapUnitToMeters, params.n * mapUnitToMeters, params.h * mapUnitToMeters, 1,
	);
	const wcs = worldCoordinateSystem( file );
	const matrix = wcs ? multiplyMatrices( helmert, invertMatrix( axis2Placement( wcs, toMeters ) ) ) : helmert;
	return { hasCoordinateOperation: true, matrix, projectLengthToMeters: toMeters, mapUnitToMeters };

}
