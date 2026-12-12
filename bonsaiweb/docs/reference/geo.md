# geo

The globe: tilesets of .ifcview tiles on the earth, a camera that flies
over it, pins, the colours of tile objects, and places on the WGS84
ellipsoid.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### addTileset()

```ts
function addTileset(
   context, 
   url, 
   options?
): Promise<void>;
```

Streams a tileset.json: a globe and regions of .ifcview tiles. The paths in
it are from its URL, so the tiles can be on another server (it must allow
the page with CORS). Turns the globe on. A second call with the same URL
changes its settings.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `url` | `string` |
| `options?` | `Partial`\<`Omit`\<[`Tileset`](#tileset), `"url"`\>\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { addTileset, createContext, createEngine, flyTo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await addTileset( context, 'https://tiles.example.com/world/tileset.json', { memoryMB: 320 } );
await flyTo( context, { lat: 34.02, lon: -6.84, distance: 24000, tilt: 60 } );
```

***

### ecefToGeodetic()

```ts
function ecefToGeodetic(point): Geodetic;
```

The place of earth-centred coordinates (ECEF, metres).

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `point` | [`Vec3`](context.md#vec3) |

#### Returns

[`Geodetic`](#geodetic)

#### Example

```ts
import { ecefToGeodetic } from '@aeco-dev/bonsaiweb';

const { lat, lon, h } = ecefToGeodetic( [ 6378137, 0, 0 ] );
console.log( lat, lon, h );   // 0 0 0: on the equator at Greenwich
```

***

### enuToEcef()

```ts
function enuToEcef(
   lat, 
   lon, 
   h?
): Matrix4;
```

The east-north-up frame of a place as a matrix: x east, y north, z up, in
metres, to earth-centred coordinates. A tile of a region is in this frame.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `lat` | `number` | `undefined` |
| `lon` | `number` | `undefined` |
| `h?` | `number` | `0` |

#### Returns

[`Matrix4`](#matrix4)

#### Example

```ts
import { enuToEcef, transformPoint } from '@aeco-dev/bonsaiweb';

const frame = enuToEcef( 34.02, -6.84 );
const roof = transformPoint( frame, [ 0, 0, 30 ] );   // 30 m above the place, in ECEF
```

***

### flyTo()

```ts
function flyTo(
   context, 
   view, 
   seconds?
): Promise<boolean>;
```

Moves the camera over a place in one continuous flight. Resolves true at
the end, or false when a click, the wheel or a later flight stopped it.
With seconds 0 the camera jumps.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `view` | [`GeoView`](#geoview) |
| `seconds?` | `number` |

#### Returns

`Promise`\<`boolean`\>

#### Example

```ts
import { createContext, createEngine, flyTo, setGlobe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await setGlobe( context, {} );

await flyTo( context, { lat: 34.02, lon: -6.84, distance: 1.6e7 }, 0 );                 // the earth, at once
const reached = await flyTo( context, { lat: 34.02, lon: -6.84, distance: 1100, tilt: 38, heading: 25 } );
```

***

### geodeticAt()

```ts
function geodeticAt(
   context, 
   x, 
   y
): Promise<Geodetic | null>;
```

The place under a point of the canvas (pixels from its top-left corner),
or null when no surface is there.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `x` | `number` |
| `y` | `number` |

#### Returns

`Promise`\<[`Geodetic`](#geodetic) \| `null`\>

#### Example

```ts
import { createContext, createEngine, flyTo, geodeticAt, setGlobe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await setGlobe( context, {} );

const place = await geodeticAt( context, 300, 200 );
if ( place ) await flyTo( context, { lat: place.lat, lon: place.lon, distance: 500, tilt: 45 } );
```

***

### geodeticToEcef()

```ts
function geodeticToEcef(
   lat, 
   lon, 
   h?
): Vec3;
```

The earth-centred coordinates (ECEF, metres) of a place.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `lat` | `number` | `undefined` |
| `lon` | `number` | `undefined` |
| `h?` | `number` | `0` |

#### Returns

[`Vec3`](context.md#vec3)

#### Example

```ts
import { ecefToGeodetic, geodeticToEcef } from '@aeco-dev/bonsaiweb';

const point = geodeticToEcef( 34.02, -6.84, 0 );   // Rabat, on the ellipsoid
console.log( ecefToGeodetic( point ) );            // { lat: 34.02, lon: -6.84, h: 0 }
```

***

### getGeoView()

```ts
function getGeoView(context): Required<GeoView>;
```

The camera now, over the earth: the place it looks at, its distance,
tilt and heading.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Required`\<[`GeoView`](#geoview)\>

#### Example

```ts
import { createContext, createEngine, flyTo, getGeoView, setGlobe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await setGlobe( context, {} );

const view = getGeoView( context );
await flyTo( context, { ...view, distance: view.distance / 2 } );   // two times nearer
```

***

### projectGeodetic()

```ts
function projectGeodetic(
   context, 
   lat, 
   lon, 
   h?
): ScreenPoint;
```

Where a place is on the canvas, in CSS pixels, and if it is visible: in
front of the camera, inside the canvas and not behind the earth.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `lat` | `number` | `undefined` |
| `lon` | `number` | `undefined` |
| `h?` | `number` | `0` |

#### Returns

[`ScreenPoint`](#screenpoint)

#### Example

```ts
import { createContext, createEngine, projectGeodetic, setGlobe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await setGlobe( context, {} );

const { x, y, visible } = projectGeodetic( context, 34.02, -6.84 );
if ( visible ) console.log( `Rabat is at ${ x }, ${ y }` );
```

***

### removeTileset()

```ts
function removeTileset(context, url): Promise<void>;
```

Stops a tileset and takes its tiles out of the viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `url` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { addTileset, createContext, createEngine, removeTileset } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await addTileset( context, '/tiles/tileset.json' );
await removeTileset( context, '/tiles/tileset.json' );
```

***

### setGlobe()

```ts
function setGlobe(context, change): Promise<void>;
```

Turns the globe on, or changes its settings; null turns it off. With the
globe, the viewer draws in earth-centred coordinates and its camera keeps
the local up at each place. Resolves when the viewer follows.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `change` | [`GlobeChange`](#globechange) \| `null` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, setGlobe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await setGlobe( context, { sun: { azimuth: 235, elevation: 38 } } );   // a fixed afternoon sun
await setGlobe( context, { sun: { date: '2026-06-21T12:00:00Z' } } );  // the real sun at that time
await setGlobe( context, { unselectable: [ 'land', 'ocean' ] } );     // a click on the earth selects nothing
await setGlobe( context, null );                                       // no globe
```

***

### setPins()

```ts
function setPins(context, pins): Promise<void>;
```

Replaces the pins: labels on the screen at places. A click on a pin emits
the signal 'pinClicked' with its id.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `pins` | readonly [`PinInput`](#pininput)[] |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, flyTo, on, setPins } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const places = { rabat: { lat: 34.02, lon: -6.84 }, casa: { lat: 33.57, lon: -7.59 } };
await setPins( context, [
	{ id: 'rabat', ...places.rabat, label: 'Rabat', priority: 2 },
	{ id: 'casa', ...places.casa, label: 'Casablanca', maxHeight: 2e6 },   // hidden above 2,000 km
] );
on( context, 'pinClicked', ( { id } ) => void flyTo( context, { ...places[ id as keyof typeof places ], distance: 9000, tilt: 55 } ) );
```

***

### setTileColors()

```ts
function setTileColors(context, colors): Promise<void>;
```

Replaces the colours of tile objects. A key is a GlobalId, or the category
of a GlobalId (the text before its first ':'). A GlobalId key wins. An
empty object gives the colours of the tiles back.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `colors` | `Readonly`\<`Record`\<`string`, `string`\>\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { addTileset, createContext, createEngine, setTileColors } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await addTileset( context, '/tiles/tileset.json' );

// a night map: each object of the category 'road.motorway' and one building
await setTileColors( context, { 'road.motorway': '#f0f0f0', 'building.height:osm/way/123': '#ff4040' } );
await setTileColors( context, {} );   // the colours of the tiles
```

***

### tileInfo()

```ts
function tileInfo(context, guid): Promise<Record<string, unknown> | null>;
```

The values of a tile object from the sidecar of its tile (the .info.json
beside the .ifcview), or null when it is no tile object or has none.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `guid` | `string` |

#### Returns

`Promise`\<`Record`\<`string`, `unknown`\> \| `null`\>

#### Example

```ts
import { addTileset, createContext, createEngine, subscribe, tileInfo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await addTileset( context, '/tiles/tileset.json' );

// the values of the object a click picks
subscribe( context, ( data ) => data.active, async ( active ) => {

	if ( active ) console.log( await tileInfo( context, active.guid ) );   // { name: 'Tour Mohammed VI', Height: '250 m', … }

} );
```

***

### tileProgress()

```ts
function tileProgress(context): TileProgress;
```

The loading of the tiles now: if tiles load, the share of the bytes that
is in, and the tiles shown by tileset and zoom.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

[`TileProgress`](#tileprogress)

#### Example

```ts
import { addTileset, createContext, createEngine, tileProgress } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await addTileset( context, '/tiles/tileset.json' );

setInterval( () => {

	const { busy, ratio, shown } = tileProgress( context );
	console.log( busy ? `${ Math.round( ratio * 100 ) } %` : 'ready', shown );   // { 'globe 0': 1, 'rabat 14': 12 }

}, 500 );
```

***

### transformPoint()

```ts
function transformPoint(m, p): Vec3;
```

Applies a matrix to a point.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `m` | [`Matrix4`](#matrix4) |
| `p` | [`Vec3`](context.md#vec3) |

#### Returns

[`Vec3`](context.md#vec3)

#### Example

```ts
import { enuToEcef, ecefToGeodetic, transformPoint } from '@aeco-dev/bonsaiweb';

const east = transformPoint( enuToEcef( 0, 0 ), [ 1000, 0, 0 ] );
console.log( ecefToGeodetic( east ).lon );   // approximately 0.009: 1 km east of 0, 0
```

## Interfaces

### Geo

The globe of a context. With it, the viewer draws in earth-centred
coordinates and its camera keeps the local up at each place. null in
context.geo is no globe.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-atmosphere"></a> `atmosphere` | `boolean` | the glow and the haze of the air, seen from far |
| <a id="property-colors"></a> `colors` | `Record`\<`string`, `string`\> | The colours of tile objects, #rrggbb. A key is a GlobalId, or the category of a GlobalId: the text before its first ':' (the tileset convention, for example 'building.height' of 'building.height:osm/way/123'). A GlobalId key wins over its category. |
| <a id="property-pins"></a> `pins` | [`GeoPin`](#geopin)[] | - |
| <a id="property-sky"></a> `sky` | `boolean` | the sky changes from day near the ground to space above approximately 300 km |
| <a id="property-sun"></a> `sun` | [`Sun`](#sun) \| `null` | the sun of the light and the shadows, or null: the light follows the camera |
| <a id="property-tilesets"></a> `tilesets` | [`Tileset`](#tileset)[] | - |
| <a id="property-unselectable"></a> `unselectable` | `string`[] | The tile objects that a click does not select, as GlobalIds or categories (see `colors`): for example the land and the ocean of the globe. A click on one selects nothing, as a click on an empty place. |

***

### Geodetic

A place: latitude and longitude in degrees, height in metres above the WGS84 ellipsoid.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-h"></a> `h` | `number` |
| <a id="property-lat"></a> `lat` | `number` |
| <a id="property-lon"></a> `lon` | `number` |

***

### GeoPin

A label on the screen at a place.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-classname"></a> `className` | `string` | a CSS class added to its element |
| <a id="property-color"></a> `color` | `string` | the colour of its dot, #rrggbb |
| <a id="property-height"></a> `height` | `number` | metres above the ellipsoid |
| <a id="property-id"></a> `id` | `string` | - |
| <a id="property-label"></a> `label` | `string` | - |
| <a id="property-lat-1"></a> `lat` | `number` | - |
| <a id="property-lon-1"></a> `lon` | `number` | - |
| <a id="property-maxheight"></a> `maxHeight` | `number` | - |
| <a id="property-minheight"></a> `minHeight` | `number` | it shows only while the eye height is in this range, in metres (by default 0 to 1e9: always) |
| <a id="property-occlude"></a> `occlude` | `boolean` | buildings and terrain in front of it hide it (the earth always does) |
| <a id="property-priority"></a> `priority` | `number` | when labels overlap, the higher priority stays |

***

### GeoView

A camera over the earth: the place it looks at, its distance from that
place in metres, `tilt` in degrees above the horizon (90 looks straight
down), `heading` in degrees from north, clockwise (the compass direction
the camera looks), and `height` of the place in metres.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-distance"></a> `distance` | `number` |
| <a id="property-heading"></a> `heading?` | `number` |
| <a id="property-height-1"></a> `height?` | `number` |
| <a id="property-lat-2"></a> `lat` | `number` |
| <a id="property-lon-2"></a> `lon` | `number` |
| <a id="property-tilt"></a> `tilt?` | `number` |

***

### GlobeChange

What setGlobe() changes: the keys given; the others stay.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-atmosphere-1"></a> `atmosphere?` | `boolean` |
| <a id="property-sky-1"></a> `sky?` | `boolean` |
| <a id="property-sun-1"></a> `sun?` | [`Sun`](#sun) \| `null` |
| <a id="property-unselectable-1"></a> `unselectable?` | `string`[] |

***

### ScreenPoint

Where a place is on the canvas, in CSS pixels.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-behindearth"></a> `behindEarth` | `boolean` | - |
| <a id="property-distance-1"></a> `distance` | `number` | from the eye, in metres |
| <a id="property-visible"></a> `visible` | `boolean` | in front of the camera, inside the canvas, and not behind the earth |
| <a id="property-x"></a> `x` | `number` | - |
| <a id="property-y"></a> `y` | `number` | - |

***

### TileProgress

The loading of the tiles now.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-busy"></a> `busy` | `boolean` | tiles load, or loaded tiles are not complete on the GPU yet |
| <a id="property-done"></a> `done` | `number` | - |
| <a id="property-fading"></a> `fading` | `number` | tiles that cross-fade now |
| <a id="property-loaded"></a> `loaded` | `number` | - |
| <a id="property-ratio"></a> `ratio` | `number` | the share of the bytes of the current batch that is in, 0 to 1 |
| <a id="property-shown"></a> `shown` | `Record`\<`string`, `number`\> | the tiles shown, by '<tileset name> <zoom>' ('globe 0', 'site 13') |
| <a id="property-total"></a> `total` | `number` | the bytes of the current batch, and those that are in |

***

### Tileset

A tileset.json the viewer streams. Its tiles are .ifcview files; the paths
in it are from the URL of the tileset.json.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-fadems"></a> `fadeMs` | `number` | the cross-fade time when tiles replace each other; 0 switches at once |
| <a id="property-memorymb"></a> `memoryMB` | `number` | the size of the tiles kept in memory, by file size |
| <a id="property-url"></a> `url` | `string` | - |

## Type Aliases

### Matrix4

```ts
type Matrix4 = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
```

A 4x4 matrix: 16 numbers, column-major, in metres.

***

### PinInput

```ts
type PinInput = Pick<GeoPin, "id" | "lat" | "lon"> & Partial<GeoPin>;
```

A pin for setPins(): `id`, `lat` and `lon` are necessary.

***

### Sun

```ts
type Sun = 
  | {
  azimuth: number;
  elevation: number;
}
  | {
  date: string;
};
```

Where the sun is: azimuth (degrees from north, clockwise) and elevation
(degrees above the horizon), or the time (ISO 8601) that gives the real sun
at the place under the camera.
