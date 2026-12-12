// This file was generated with the assistance of an AI coding tool.
// tag::example
import { addTileset, createContext, createEngine, flyTo, geodeticAt, on, projectGeodetic, setPins, setTileColors, tileInfo } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await addTileset( context, '/tiles/tileset.json' );
await flyTo( context, { lat: 34.02, lon: - 6.84, distance: 3000, tilt: 60 }, 0 );

// labels at places; a click on one flies there
const places = { rabat: { lat: 34.02, lon: - 6.84 }, casablanca: { lat: 33.57, lon: - 7.59 } };
await setPins( context, [
	{ id: 'rabat', ...places.rabat, label: 'Rabat', priority: 2 },
	{ id: 'casablanca', ...places.casablanca, label: 'Casablanca', maxHeight: 2e6 },   // hidden above 2,000 km
] );
on( context, 'pinClicked', ( { id } ) => void flyTo( context, { ...places[ id as keyof typeof places ], distance: 9000, tilt: 55 } ) );

// a place on the canvas, and the place under a pixel
const rabat = projectGeodetic( context, 34.02, - 6.84 );   // { x, y, visible, behindEarth, distance }
const under = await geodeticAt( context, rabat.x, rabat.y );

// the colour of each object of a category, and the values of one object from its tile sidecar
await setTileColors( context, { 'building.height': '#ff3030' } );
const values = await tileInfo( context, 'building.height:site/12/1970/1635' );
// end::example

import { check } from '../check.js';

check( rabat.visible, 'Rabat is on the canvas' );
check( under === null || Math.abs( under.lat - 34.02 ) < 0.01, 'the place under Rabat is Rabat' );
check( context.geo?.pins.length === 2, 'two pins' );
check( values === null || values.name === 'Block 12/1970/1635', 'the sidecar values, once the tile is loaded' );
