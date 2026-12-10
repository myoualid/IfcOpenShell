// This file was generated with the assistance of an AI coding tool.
//
// Where the georeferencing of a file places it, as the desktop's
// ModelGeoref and the viewer's streamEnd take it.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { asEntities, asEntity, asNumber, asNumbers, asString, hasAttribute } from './values.js';

/** Where an IFC file is on the map: its map conversion as a matrix, and its units. */
export interface Georef {
	hasCoordinateOperation: boolean;
	/** 4x4, column-major, in metres */
	matrix: Float64Array;
	projectLengthToMeters: number;
	mapUnitToMeters: number;
}

type Matrix = number[];
type Vec = [ number, number, number ];

const SI_PREFIX: Record<string, number> = {
	EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 1e2, DECA: 1e1,
	DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9, PICO: 1e-12, FEMTO: 1e-15, ATTO: 1e-18,
};

function unitScale( unit: EntityInstance | null ): number {

	if ( ! unit ) return 1;
	if ( unit.isA( 'IfcSIUnit' ) ) return SI_PREFIX[ asString( unit.get( 'Prefix' ) ) ] ?? 1;
	if ( unit.isA( 'IfcConversionBasedUnit' ) ) {

		const factor = asEntity( unit.get( 'ConversionFactor' ) );
		if ( ! factor ) return 1;
		return asNumber( factor.get( 'ValueComponent' ), 1 ) * unitScale( asEntity( factor.get( 'UnitComponent' ) ) );

	}

	return 1;

}

/** Metres per project length unit (calculate_unit_scale for LENGTHUNIT). */
export function projectLengthToMeters( file: File ): number {

	const project = file.byType( 'IfcProject' )[ 0 ];
	const assignment = asEntity( project?.get( 'UnitsInContext' ) ) ?? file.byType( 'IfcUnitAssignment' )[ 0 ] ?? null;
	for ( const unit of asEntities( assignment?.get( 'Units' ) ) ) {

		if ( unit.isA( 'IfcNamedUnit' ) && unit.get( 'UnitType' ) === 'LENGTHUNIT' ) return unitScale( unit );

	}

	return 1;

}

function psetValues( entity: EntityInstance, psetName: string ): Record<string, number | undefined> | null {

	for ( const rel of entity.inverse( 'IsDefinedBy' ) ) {

		if ( ! rel.isA( 'IfcRelDefinesByProperties' ) ) continue;
		const pset = asEntity( rel.get( 'RelatingPropertyDefinition' ) );
		if ( ! pset?.isA( 'IfcPropertySet' ) || pset.get( 'Name' ) !== psetName ) continue;
		const values: Record<string, number | undefined> = {};
		for ( const prop of asEntities( pset.get( 'HasProperties' ) ) ) {

			if ( prop.isA( 'IfcPropertySingleValue' ) ) values[ asString( prop.get( 'Name' ) ) ] = asNumber( prop.get( 'NominalValue' ) );

		}

		return values;

	}

	return null;

}

interface Helmert { e: number, n: number, h: number, xaa: number, xao: number, scale: number, fx: number, fy: number, fz: number }

// The Helmert parameters of the first coordinate operation, or null.
function helmertParameters( file: File ): Helmert | null {

	const p: Helmert = { e: 0, n: 0, h: 0, xaa: 0, xao: 0, scale: 1, fx: 1, fy: 1, fz: 1 };
	if ( file.schema() === 'IFC2X3' ) {

		const project = file.byType( 'IfcProject' )[ 0 ];
		const values = project && psetValues( project, 'ePSet_MapConversion' );
		if ( ! values ) return null;
		p.e = values.Eastings ?? 0;
		p.n = values.Northings ?? 0;
		p.h = values.OrthogonalHeight ?? 0;
		p.xaa = values.XAxisAbscissa ?? 0;
		p.xao = values.XAxisOrdinate ?? 0;
		p.scale = values.Scale ?? 1;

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

// Row-major 4x4 helpers; the viewer takes column-major, converted at the end.
function multiply( a: Matrix, b: Matrix ): Matrix {

	const out = new Array<number>( 16 ).fill( 0 );
	for ( let r = 0; r < 4; r ++ ) for ( let c = 0; c < 4; c ++ ) for ( let k = 0; k < 4; k ++ ) out[ r * 4 + c ]! += a[ r * 4 + k ]! * b[ k * 4 + c ]!;
	return out;

}

function normalize( v: Vec ): Vec {

	const length = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	return [ v[ 0 ] / length, v[ 1 ] / length, v[ 2 ] / length ];

}

const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];

const vec = ( values: number[] ): Vec => [ values[ 0 ] ?? 0, values[ 1 ] ?? 0, values[ 2 ] ?? 0 ];

// An IfcAxis2Placement3D as a row-major matrix, its translation in metres.
function axis2Placement( placement: EntityInstance, toMeters: number ): Matrix {

	const ratios = ( name: string, fallback: Vec ): Vec => {

		const direction = hasAttribute( placement, name ) ? asEntity( placement.get( name ) ) : null;
		return direction ? vec( asNumbers( direction.get( 'DirectionRatios' ) ) ) : fallback;

	};

	const origin = vec( asNumbers( asEntity( placement.get( 'Location' ) )?.get( 'Coordinates' ) ) );
	const z = normalize( ratios( 'Axis', [ 0, 0, 1 ] ) );
	const ref = ratios( 'RefDirection', [ 1, 0, 0 ] );
	const dot = ref[ 0 ] * z[ 0 ] + ref[ 1 ] * z[ 1 ] + ref[ 2 ] * z[ 2 ];
	const x = normalize( [ ref[ 0 ] - dot * z[ 0 ], ref[ 1 ] - dot * z[ 1 ], ref[ 2 ] - dot * z[ 2 ] ] );
	const y = cross( z, x );
	return [
		x[ 0 ], y[ 0 ], z[ 0 ], origin[ 0 ] * toMeters,
		x[ 1 ], y[ 1 ], z[ 1 ], origin[ 1 ] * toMeters,
		x[ 2 ], y[ 2 ], z[ 2 ], origin[ 2 ] * toMeters,
		0, 0, 0, 1,
	];

}

// The inverse of a rigid transform: the rotation transposed, the
// translation rotated back.
function inverseRigid( m: Matrix ): Matrix {

	const out = [ m[ 0 ]!, m[ 4 ]!, m[ 8 ]!, 0, m[ 1 ]!, m[ 5 ]!, m[ 9 ]!, 0, m[ 2 ]!, m[ 6 ]!, m[ 10 ]!, 0, 0, 0, 0, 1 ];
	for ( let r = 0; r < 3; r ++ ) out[ r * 4 + 3 ] = - ( out[ r * 4 ]! * m[ 3 ]! + out[ r * 4 + 1 ]! * m[ 7 ]! + out[ r * 4 + 2 ]! * m[ 11 ]! );
	return out;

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
 */
export function georefOf( file: File ): Georef {

	const toMeters = projectLengthToMeters( file );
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
	const helmert = [
		c * params.fx, - s * params.fy, 0, params.e * mapUnitToMeters,
		s * params.fx, c * params.fy, 0, params.n * mapUnitToMeters,
		0, 0, params.fz, params.h * mapUnitToMeters,
		0, 0, 0, 1,
	];
	const wcs = worldCoordinateSystem( file );
	const rowMajor = wcs ? multiply( helmert, inverseRigid( axis2Placement( wcs, toMeters ) ) ) : helmert;
	const matrix = new Float64Array( 16 );
	for ( let r = 0; r < 4; r ++ ) for ( let col = 0; col < 4; col ++ ) matrix[ col * 4 + r ] = rowMajor[ r * 4 + col ]!;
	return { hasCoordinateOperation: true, matrix, projectLengthToMeters: toMeters, mapUnitToMeters };

}
