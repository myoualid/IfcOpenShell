// This file was generated with the assistance of an AI coding tool.
// tag::example
import { ecefToGeodetic, enuToEcef, geodeticToEcef, transformPoint } from '@aeco-dev/bonsaiweb';

// latitude and longitude in degrees, height in metres above the WGS84 ellipsoid
const centre = geodeticToEcef( 34.02, - 6.84, 0 );        // earth-centred metres (ECEF)
const back = ecefToGeodetic( centre );                   // { lat: 34.02, lon: -6.84, h: 0 }

// the east-north-up frame of the place: a tile of a region is in it
const frame = enuToEcef( 34.02, - 6.84 );
const roof = ecefToGeodetic( transformPoint( frame, [ 0, 0, 30 ] ) );   // 30 m up
const north = ecefToGeodetic( transformPoint( frame, [ 0, 1000, 0 ] ) ); // 1 km north
// end::example

import { check } from '../check.js';

check( Math.abs( back.lat - 34.02 ) < 1e-9 && Math.abs( back.lon + 6.84 ) < 1e-9, 'there and back' );
check( Math.abs( roof.h - 30 ) < 1e-3, '30 m up' );
check( north.lat > 34.02 && Math.abs( north.lon + 6.84 ) < 1e-6, 'north' );
