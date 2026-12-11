// This file was generated with the assistance of an AI coding tool.
// tag::example
import { addTileset, createContext, createEngine, flyTo, getGeoView, removeTileset, setGlobe, setPreferences, tileProgress } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
setPreferences( context, { navPreset: 'map' } );          // a left drag orbits, a right drag pans

// the globe, with a fixed afternoon sun; then the tiles: on this server, or on another one that allows CORS
await setGlobe( context, { sun: { azimuth: 235, elevation: 38 } } );
await addTileset( context, '/tiles/tileset.json', { memoryMB: 320 } );

// the earth at once, then one flight down to the street
await flyTo( context, { lat: 34.02, lon: - 6.84, distance: 1.6e7 }, 0 );
const reached = await flyTo( context, { lat: 34.02, lon: - 6.84, distance: 3000, tilt: 60, heading: 15 }, 1 );
const view = getGeoView( context );                       // lat, lon, height, distance, tilt, heading

// wait for the tiles of this view
while ( tileProgress( context ).busy || ! Object.keys( tileProgress( context ).shown ).length ) await new Promise( ( done ) => setTimeout( done, 200 ) );
const shown = tileProgress( context ).shown;              // { 'globe 0': 1, 'site 13': 4 }
await removeTileset( context, '/tiles/tileset.json' );
// end::example

import { check } from '../check.js';

check( reached, 'the flight ends' );
check( Math.abs( view.lat - 34.02 ) < 1e-6 && Math.abs( view.distance - 3000 ) < 1e-3, 'the camera is over the place' );
check( shown[ 'site 13' ] === 4, 'the four finer tiles replace their parent' );
check( context.geo?.tilesets.length === 0, 'the tileset is removed' );
