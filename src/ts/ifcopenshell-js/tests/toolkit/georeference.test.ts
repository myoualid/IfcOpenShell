// This file was generated with the assistance of an AI coding tool.
//
// getGeoreference() places a local point at the map coordinates that
// ifcopenshell.util.geolocation.auto_xyz2enh gives. The expected values come
// from IfcOpenShell 0.9.0 (Python) on the fixtures:
//   georef_ifc4_feet_wcs.ifc  IFC4, feet, rotated and offset WCS, IfcMapConversion
//   georef_ifc2x3_pset.ifc    IFC2X3, millimetres, ePSet_MapConversion

import { expect } from 'vitest';
import { describe, it, modelBytes, openIfc } from './_helper';
import { getGeoreference } from 'ifcopenshell/toolkit/placement';

const CASES = [
	{ file: 'georef_ifc4_feet_wcs.ifc', local: [ 250, - 120, 33 ], map: [ 311554.0231644417, 340256.9103961529, 19.0104 ] },
	{ file: 'georef_ifc2x3_pset.ifc', local: [ 12000, - 4500, 3600 ], map: [ 311512.4973235891, 340302.84022941143, 3.6 ] },
];

const open = ( name: string ) => openIfc( modelBytes( name ), { lazy: true } );

// A column-major 4x4 times a point in metres.
const apply = ( m: Float64Array, [ x, y, z ]: number[] ) => [ 0, 1, 2 ].map( ( r ) => m[ r ]! * x! + m[ 4 + r ]! * y! + m[ 8 + r ]! * z! + m[ 12 + r ]! );

describe( 'georefOf', () => {

	it.each( CASES )( 'matches util.geolocation for $file', async ( { file, local, map } ) => {

		const ifc = await open( file );
		try {

			const georef = getGeoreference( ifc );
			expect( georef.hasCoordinateOperation ).toBe( true );
			const got = apply( georef.matrix, local.map( ( value ) => value * georef.projectLengthToMeters ) );
			for ( let i = 0; i < 3; i ++ ) expect( Math.abs( got[ i ]! - map[ i ]! ) ).toBeLessThan( 1e-6 );

		} finally {

			ifc.dispose();

		}

	} );

	it( 'keeps the units without a coordinate operation', async () => {

		const ifc = await open( 'window_wall.ifc' );
		try {

			const georef = getGeoreference( ifc );
			expect( georef.hasCoordinateOperation ).toBe( false );
			expect( [ ...georef.matrix ] ).toEqual( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] );
			expect( georef.projectLengthToMeters ).toBeGreaterThan( 0 );
			expect( georef.mapUnitToMeters ).toBe( georef.projectLengthToMeters );

		} finally {

			ifc.dispose();

		}

	} );

} );
