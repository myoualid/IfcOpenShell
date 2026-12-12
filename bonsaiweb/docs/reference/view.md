# view

The camera, the display (shading, clipping, overlays, snapshots), saved
views, measurement, units and the false origin.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### addMeasurePoint()

```ts
function addMeasurePoint(context, click): Promise<MeasureReadout>;
```

Adds the surface point under a click on the canvas.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `click` | \{ `x`: `number`; `y`: `number`; \} |
| `click.x` | `number` |
| `click.y` | `number` |

#### Returns

`Promise`\<[`MeasureReadout`](#measurereadout)\>

#### Example

```ts
import { addMeasurePoint, createContext, createEngine, loadModel, setPointer } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.length' );
// x and y: pixels from the top-left corner of the viewer
await addMeasurePoint( context, { x: 300, y: 200 } );
const readout = await addMeasurePoint( context, { x: 500, y: 200 } );
console.log( readout.lines );   // the length, as text
```

***

### clearMeasure()

```ts
function clearMeasure(context): MeasureReadout;
```

Removes every point.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

[`MeasureReadout`](#measurereadout)

#### Example

```ts
import { clearMeasure, createContext, createEngine, loadModel, setPointer } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.length' );
clearMeasure( context );   // the mode stays; the points go
```

***

### fitAll()

```ts
function fitAll(context): void;
```

Moves the camera so that all models fill the view.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, fitAll, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

fitAll( context );   // the camera shows every model
```

***

### fitSelection()

```ts
function fitSelection(context): void;
```

Moves the camera so that the selected elements fill the view.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, fitSelection, loadModel, selectByClass } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await selectByClass( context, 'IfcStair' );
fitSelection( context );   // the camera shows the selected elements
```

***

### getCamera()

```ts
function getCamera(context): ViewerCamera;
```

The camera now: { target, distance, yaw, pitch, eye, ortho }.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

[`ViewerCamera`](engine.md#viewercamera)

#### Example

```ts
import { createContext, createEngine, getCamera, loadModel, setCamera } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const camera = getCamera( context );
setCamera( context, { distance: camera.distance / 2 } );   // move two times nearer
```

***

### lookFrom()

```ts
function lookFrom(context, side): void;
```

Looks at the models from one side.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `side` | [`Side`](#side) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, lookFrom } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

lookFrom( context, 'TOP' );   // FRONT, BACK, LEFT, RIGHT, TOP or BOTTOM
```

***

### measureReadout()

```ts
function measureReadout(context): MeasureReadout;
```

The measurement as the viewport shows it: its lines with their labels,
and the total.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

[`MeasureReadout`](#measurereadout)

#### Example

```ts
import { createContext, createEngine, loadModel, measureReadout, setPointer } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.volume' );
const { mode, lines } = measureReadout( context );   // 'volume', and the volume of the selection as text
console.log( mode, lines );
```

***

### pointerOf()

```ts
function pointerOf(context): PointerMode;
```

What a click does now: a measure mode, fly or select.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | `Pick`\<[`ContextData`](context.md#contextdata), `"measure"` \| `"viewerFlags"`\> |

#### Returns

[`PointerMode`](#pointermode)

#### Example

```ts
import { createContext, createEngine, loadModel, pointerOf, setPointer } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setPointer( context, 'fly' );
console.log( pointerOf( context ) );   // 'fly'
```

***

### removeViewpoint()

```ts
function removeViewpoint(context, id): void;
```

Removes the saved view `id`. It is one undo step.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `id` | `string` |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, removeViewpoint, saveViewpoint } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const view = saveViewpoint( context );
removeViewpoint( context, view.id );
```

***

### restoreViewpoint()

```ts
function restoreViewpoint(context, id): void;
```

Moves the camera to a named view, or to the home view with 'home'.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `id` | `string` |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, restoreViewpoint } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

for ( const view of context.views ) console.log( view.id, view.name );
if ( context.views.length ) restoreViewpoint( context, context.views[ 0 ].id );
```

***

### saveViewpoint()

```ts
function saveViewpoint(context, name?): View;
```

Remembers the camera as a named view. Returns the view.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `name?` | `string` |

#### Returns

[`View`](context.md#view)

#### Example

```ts
import { createContext, createEngine, loadModel, lookFrom, restoreViewpoint, saveViewpoint } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const view = saveViewpoint( context, 'Entrance' );   // the camera and the visibility of now
lookFrom( context, 'TOP' );
restoreViewpoint( context, view.id );
```

***

### setBackground()

```ts
function setBackground(context, change): Promise<{
  background: string | null;
  fog: Record<string, unknown> | null;
}>;
```

Sets the background and the fog; the fog changes only the keys given.
Returns them as they are now.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `change` | [`Background`](#background) |

#### Returns

`Promise`\<\{
  `background`: `string` \| `null`;
  `fog`: `Record`\<`string`, `unknown`\> \| `null`;
\}\>

#### Example

```ts
import { createContext, createEngine, loadModel, setBackground } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await setBackground( context, { background: '#202830' } );
await setBackground( context, { fog: { enabled: true, near: 10, far: 200 } } );   // the colour stays
```

***

### setCamera()

```ts
function setCamera(context, change): void;
```

Moves the camera, or switches its projection. Only the keys given change.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `change` | [`CameraChange`](#camerachange) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, setCamera } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setCamera( context, { target: [ 0, 0, 3 ], distance: 40, yaw: 45, pitch: 30 } );
setCamera( context, { ortho: true } );   // only the keys given change
```

***

### setClipping()

```ts
function setClipping(context, clipping): void;
```

Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `clipping` | [`Clipping`](#clipping) | the section tool and the cuts: only the keys given change |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, setClipping } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setClipping( context, { enabled: true } );   // the user can now drag a section plane
setClipping( context, { planes: [] } );      // remove every cut
```

***

### setGeoreference()

```ts
function setGeoreference(context, origin): Promise<void>;
```

Sets the false origin of the federation. The viewer draws coordinates
relative to this point, so that large coordinates stay precise.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `origin` | `Partial`\<[`FalseOrigin`](context.md#falseorigin)\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, setGeoreference } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

// the false origin: map coordinates in metres, and a rotation about z
await setGeoreference( context, { xyz: [ 2600000, 1200000, 400 ], rzDeg: 12 } );
```

***

### setHomeViewpoint()

```ts
function setHomeViewpoint(context): void;
```

Makes the camera the home view, the one the context opens with.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, setCamera, setHomeViewpoint } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setCamera( context, { yaw: 30, pitch: 20 } );
setHomeViewpoint( context );   // the next open of this context starts here
```

***

### setOverlay()

```ts
function setOverlay(context, overlays): void;
```

Shows or hides what the viewport draws over the models. Only the keys given change.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `overlays` | [`Overlays`](#overlays) | the grid, the origin axes and the selection outline: only the keys given change |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, setOverlay } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setOverlay( context, { grid: false, originAxes: true } );   // only the keys given change
```

***

### setPointer()

```ts
function setPointer(context, mode): MeasureReadout;
```

Sets what a click in the viewport does: select, fly, measure lengths between
the clicked points, or give the volume of the selection. Returns the
measurement readout.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `mode` | [`PointerMode`](#pointermode) |

#### Returns

[`MeasureReadout`](#measurereadout)

#### Example

```ts
import { createContext, createEngine, loadModel, setPointer } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.length' );   // select, fly, measure.length or measure.volume
```

***

### setPreferences()

```ts
function setPreferences(context, preferences): object;
```

Changes the preferences that are given; the others stay. Returns the
preferences now.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `preferences` | [`Preferences`](#preferences) | the mouse preset and the snapshot settings: only the keys given change |

#### Returns

`object`

| Name | Type |
| ------ | ------ |
| `navPreset` | `string` \| `null` |
| `snapshot` | `object` |
| `snapshot.size` | `string` |
| `snapshot.transparent` | `boolean` |

#### Example

```ts
import { createContext, createEngine, setPreferences } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// the mouse works as in Revit; snapshot() makes 4K images on a transparent background
setPreferences( context, { navPreset: 'revit', snapshot: { size: 'uhd', transparent: true } } );
```

***

### setShading()

```ts
function setShading(context, shading): Promise<void>;
```

Sets the render mode and changes its settings. Only the keys given change.
A new mode drops the saved shading, edges and ambient occlusion, so the look
of the mode shows; give them in the same call to change them on top of it.
The context saves all the settings except x-ray.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `shading` | [`Shading`](#shading) | the render mode and its settings: only the keys given change |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, setShading } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await setShading( context, { mode: 'technical' } );   // shaded, shadedEdges, technical, clay or xray
await setShading( context, { shadows: { enabled: true, strength: 0.6 } } );
await setShading( context, { xray: true } );          // for this page only: not saved
```

***

### setUnits()

```ts
function setUnits(context, length): Promise<void>;
```

Sets the length unit of the federation, with IFC names: { name: 'METRE',
prefix: 'MILLI' }.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `length` | `Partial`\<[`Unit`](context.md#unit)\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, setUnits } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await setUnits( context, { name: 'METRE', prefix: 'MILLI' } );   // lengths show in millimetres
```

***

### snapshot()

```ts
function snapshot(context, options?): Promise<Blob>;
```

Renders the current view to an image, offscreen. With no options, it uses the
size and the background of the preferences.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `options?` | [`SnapshotOptions`](#snapshotoptions) |

#### Returns

`Promise`\<`Blob`\>

#### Example

```ts
import { createContext, createEngine, download, loadModel, snapshot } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const image = await snapshot( context, { width: 1920, height: 1080, transparent: true } );
download( image, 'view.png' );
```

***

### undoMeasurePoint()

```ts
function undoMeasurePoint(context): MeasureReadout;
```

Removes the last point.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

[`MeasureReadout`](#measurereadout)

#### Example

```ts
import { addMeasurePoint, createContext, createEngine, loadModel, setPointer, undoMeasurePoint } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.length' );
await addMeasurePoint( context, { x: 300, y: 200 } );
console.log( undoMeasurePoint( context ).points.length );   // 0
```

## Interfaces

### Background

What setBackground() changes: the colour behind the models and the fog.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-background"></a> `background?` | `string` | #rrggbb |
| <a id="property-fog"></a> `fog?` | `Record`\<`string`, `unknown`\> | the fog keys to change: enabled, mode, near, far, density |

***

### CameraChange

What setCamera() changes: the keys given; the others stay.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-distance"></a> `distance?` | `number` | - |
| <a id="property-ortho"></a> `ortho?` | `boolean` | orthographic, or perspective with false |
| <a id="property-pitch"></a> `pitch?` | `number` | - |
| <a id="property-target"></a> `target?` | [`Vec3`](context.md#vec3) | - |
| <a id="property-yaw"></a> `yaw?` | `number` | - |

***

### Clipping

What setClipping() changes: the section tool and its cuts.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-enabled"></a> `enabled?` | `boolean` | the section tool on or off |
| <a id="property-planes"></a> `planes?` | `unknown`[] | the section planes, in the form the viewer gives them; [] removes every plane |

***

### MeasureReadout

What a panel draws: the points, the text lines, and the segments with
their label at the middle.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-lines"></a> `lines` | `string`[] |
| <a id="property-mode"></a> `mode` | `"length"` \| `"volume"` \| `null` |
| <a id="property-points"></a> `points` | [`Vec3`](context.md#vec3)[] |
| <a id="property-segments"></a> `segments` | [`MeasureSegment`](engine.md#measuresegment)[] |

***

### Overlays

What the viewport draws over the models: the keys given change.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-grid"></a> `grid?` | `boolean` | the ground grid |
| <a id="property-originaxes"></a> `originAxes?` | `boolean` | the axes at the false origin |
| <a id="property-selectionoutline"></a> `selectionOutline?` | `boolean` | the outline of the selected elements |

***

### Preferences

The preferences: the mouse preset and the snapshot settings.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-navpreset"></a> `navPreset?` | [`NavPreset`](#navpreset) | the program whose mouse controls the viewer copies: which buttons orbit, pan and select |
| <a id="property-snapshot"></a> `snapshot?` | `object` | what snapshot() uses with no options. The size 'viewport' is the size on screen. |
| `snapshot.size?` | `string` | - |
| `snapshot.transparent?` | `boolean` | - |

***

### Shading

What setShading() changes: the render mode and its settings.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-ambientocclusion"></a> `ambientOcclusion?` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-backfaceculling"></a> `backfaceCulling?` | `boolean` | hide the back faces of closed solids |
| <a id="property-edges"></a> `edges?` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-ground"></a> `ground?` | `Record`\<`string`, `unknown`\> | the ground plane that catches the shadows |
| <a id="property-mode-1"></a> `mode?` | [`RenderMode`](#rendermode) | the style; it sets shading, edges and ambient occlusion to its own look |
| <a id="property-sectioncaps"></a> `sectionCaps?` | `boolean` | fill the cut of a section plane |
| <a id="property-sectioncapstyle"></a> `sectionCapStyle?` | `Record`\<`string`, `unknown`\> | the hatch and outline of the section caps |
| <a id="property-shading"></a> `shading?` | `Record`\<`string`, `unknown`\> | partial settings, merged into the saved ones: surface, light, tone map, smooth normals |
| <a id="property-shadows"></a> `shadows?` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-sky"></a> `sky?` | `Record`\<`string`, `unknown`\> | the sky gradient behind the models |
| <a id="property-transparency"></a> `transparency?` | `boolean` | order-independent transparency for overlapping translucent layers |
| <a id="property-xray"></a> `xray?` | `boolean` | x-ray display, for this page only |

***

### SnapshotOptions

The size and the background of a snapshot. A key that is not given comes from
the preferences.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-background-1"></a> `background?` | `string` | #rrggbb |
| <a id="property-height"></a> `height?` | `number` | - |
| <a id="property-quality"></a> `quality?` | `number` | - |
| <a id="property-scale"></a> `scale?` | `number` | - |
| <a id="property-transparent"></a> `transparent?` | `boolean` | - |
| <a id="property-type"></a> `type?` | `string` | image MIME type |
| <a id="property-width"></a> `width?` | `number` | - |

## Type Aliases

### NavPreset

```ts
type NavPreset = "blender" | "rhino" | "revit" | "web" | "map";
```

The mouse controls of the viewer: those of Blender, Rhino, Revit, a web
page, or a map (a left drag orbits, a left click selects, a right drag pans).

***

### PointerMode

```ts
type PointerMode = "select" | "fly" | "measure.length" | "measure.volume";
```

What a click in the viewport does: select, fly, or measure.

***

### RenderMode

```ts
type RenderMode = "shaded" | "shadedEdges" | "technical" | "clay" | "xray";
```

How the viewer draws the models, as the render menu of BonsaiViewer names it.

***

### Side

```ts
type Side = "FRONT" | "BACK" | "LEFT" | "RIGHT" | "TOP" | "BOTTOM";
```

A side of the models to look from.
