<!-- This file was generated with the assistance of an AI coding tool. -->

# The globe

The globe shows tilesets of `.ifcview` tiles on the earth: a globe level, and regions of tiles that replace each other as the camera comes near. The camera keeps the local up at each place. The app `apps/world` uses it.

## Stream a tileset

A `tileset.json` lists the tiles. The paths in it are from its URL. The tiles can be on another server: that server must allow the page with CORS.

<!-- example: globe/tileset -->
```ts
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
```

`flyTo` resolves `false` when a click, the wheel or a later flight stops it. With `0` seconds the camera jumps.

## Pins, colours and the values of a tile object

<!-- example: globe/pins -->
```ts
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
```

A key of `setTileColors` is a GlobalId or the category of a GlobalId: the text before its first `:`. The values of a tile object come from the `.info.json` beside its `.ifcview`.

## Places on the earth

These functions have no viewer. They run in Node too.

<!-- example: globe/places -->
```ts
import { ecefToGeodetic, enuToEcef, geodeticToEcef, transformPoint } from '@aeco-dev/bonsaiweb';

// latitude and longitude in degrees, height in metres above the WGS84 ellipsoid
const centre = geodeticToEcef( 34.02, - 6.84, 0 );        // earth-centred metres (ECEF)
const back = ecefToGeodetic( centre );                   // { lat: 34.02, lon: -6.84, h: 0 }

// the east-north-up frame of the place: a tile of a region is in it
const frame = enuToEcef( 34.02, - 6.84 );
const roof = ecefToGeodetic( transformPoint( frame, [ 0, 0, 30 ] ) );   // 30 m up
const north = ecefToGeodetic( transformPoint( frame, [ 0, 1000, 0 ] ) ); // 1 km north
```

## The data

`context.geo` keeps the settings, the tilesets, the pins and the colours. A save writes it, and each change is one undo step. `null` is no globe. The camera is not in the data.

## The tileset.json

| Key | What it is |
| --- | --- |
| `globe.levels` | `{ <level>: { file, bytes } }`, in earth-centred metres. A level replaces the level before it |
| `regions.<name>.frame.enu_to_ecef` | The east-north-up frame of the region: 16 numbers, column-major |
| `regions.<name>.tiles` | `{ z, x, y, south, west, north, east, file, bytes }` of each tile, in the frame of the region |
| `switch_distance_m` | `{ <z>: metres }`: a tile of zoom z replaces its parent when the eye is nearer to the parent than this |

`tests/fixtures/world/make.py` writes a small tileset with the Python package of `ifcview-rs`.
