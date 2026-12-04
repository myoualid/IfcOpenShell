# view

The view domain: the camera, what the viewport draws, the named views,
the scene settings (background, unit, false origin), what a click does,
the measurement and the preferences of the page.

Import it from `@aeco-dev/bonsaiweb`.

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
| <a id="property-target"></a> `target?` | [`Vec3`](project.md#vec3) | - |
| <a id="property-yaw"></a> `yaw?` | `number` | - |

***

### Clipping

What setClipping() changes: the section tool and its cuts.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-enabled"></a> `enabled?` | `boolean` | the section tool on or off |
| <a id="property-planes"></a> `planes?` | `unknown`[] | the cuts, as the viewer gives them; [] removes every cut |

***

### MeasureReadout

What a panel draws: the points, the text lines, and the segments with
their label at the middle.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-lines"></a> `lines` | `string`[] |
| <a id="property-mode"></a> `mode` | `"length"` \| `"volume"` \| `null` |
| <a id="property-points"></a> `points` | [`Vec3`](project.md#vec3)[] |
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

The preferences of the page: never saved in the project.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-navpreset"></a> `navPreset?` | [`NavPreset`](#navpreset) | which mouse buttons orbit, pan and select: the program whose controls to copy |
| <a id="property-snapshot"></a> `snapshot?` | `object` | what snapshot() uses without options: viewport is the size on screen |
| `snapshot.size?` | `string` | - |
| `snapshot.transparent?` | `boolean` | - |

***

### Shading

What setShading() changes: the render mode and its settings.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-ambientocclusion"></a> `ambientOcclusion?` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-edges"></a> `edges?` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-mode-1"></a> `mode?` | [`RenderMode`](#rendermode) | - |
| <a id="property-shading"></a> `shading?` | `Record`\<`string`, `unknown`\> | partial settings, merged into the saved ones |
| <a id="property-xray"></a> `xray?` | `boolean` | x-ray display, for this page only |

***

### SnapshotOptions

The size and background of a snapshot. Without them, the preferences say.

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
type NavPreset = "blender" | "rhino" | "revit" | "web";
```

The mouse controls of the viewer: those of Blender, Rhino, Revit, or a web map.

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

## Functions

### addMeasurePoint()

```ts
function addMeasurePoint(project, click): Promise<MeasureReadout>;
```

Adds the surface point under a click on the canvas.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `click` | \{ `x`: `number`; `y`: `number`; \} |
| `click.x` | `number` |
| `click.y` | `number` |

#### Returns

`Promise`\<[`MeasureReadout`](#measurereadout)\>

***

### clearMeasure()

```ts
function clearMeasure(project): MeasureReadout;
```

Removes every point.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

[`MeasureReadout`](#measurereadout)

***

### fitAll()

```ts
function fitAll(project): void;
```

Fits every model.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`void`

***

### fitSelection()

```ts
function fitSelection(project): void;
```

Fits the selection.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`void`

***

### getCamera()

```ts
function getCamera(project): ViewerCamera;
```

The camera now: { target, distance, yaw, pitch, eye, ortho }.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

[`ViewerCamera`](engine.md#viewercamera)

***

### lookFrom()

```ts
function lookFrom(project, side): void;
```

Looks at the models from one side, or its number 0 to 5.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `side` | `number` \| [`Side`](#side) |

#### Returns

`void`

***

### measureReadout()

```ts
function measureReadout(project): MeasureReadout;
```

The measurement as the viewport shows it: its lines with their labels,
and the total.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

[`MeasureReadout`](#measurereadout)

***

### removeViewpoint()

```ts
function removeViewpoint(project, id): void;
```

Removes the saved view `id`. One revision.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `id` | `string` |

#### Returns

`void`

***

### restoreViewpoint()

```ts
function restoreViewpoint(project, id): void;
```

Moves the camera to a named view, or to the home view with 'home'.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `id` | `string` |

#### Returns

`void`

***

### saveViewpoint()

```ts
function saveViewpoint(project, name?): View;
```

Remembers the camera as a named view. Returns the view.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `name?` | `string` |

#### Returns

[`View`](project.md#view)

***

### setBackground()

```ts
function setBackground(project, __namedParameters): Promise<{
  background: string | null;
  fog: Record<string, unknown> | null;
}>;
```

Sets the background and the fog; the fog changes only the keys given.
Returns them as they are now.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters` | [`Background`](#background) |

#### Returns

`Promise`\<\{
  `background`: `string` \| `null`;
  `fog`: `Record`\<`string`, `unknown`\> \| `null`;
\}\>

***

### setCamera()

```ts
function setCamera(project, change): void;
```

Moves the camera, or switches its projection. Only the keys given change.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `change` | [`CameraChange`](#camerachange) |

#### Returns

`void`

***

### setClipping()

```ts
function setClipping(project, __namedParameters): void;
```

Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters` | [`Clipping`](#clipping) |

#### Returns

`void`

***

### setGeoreference()

```ts
function setGeoreference(project, origin): Promise<void>;
```

The false origin that large coordinates are drawn relative to.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `origin` | `Partial`\<[`FalseOrigin`](project.md#falseorigin)\> |

#### Returns

`Promise`\<`void`\>

***

### setHomeViewpoint()

```ts
function setHomeViewpoint(project): void;
```

Makes the camera the home view, the one the project opens with.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`void`

***

### setOverlay()

```ts
function setOverlay(project, __namedParameters): void;
```

Shows or hides what the viewport draws over the models. Only the keys given change.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters` | [`Overlays`](#overlays) |

#### Returns

`void`

***

### setPointer()

```ts
function setPointer(project, mode): MeasureReadout;
```

Select, fly, measure lengths from the points clicked, or give the volume
of the selection. Returns the measure readout.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `mode` | [`PointerMode`](#pointermode) |

#### Returns

[`MeasureReadout`](#measurereadout)

***

### setPreferences()

```ts
function setPreferences(project, __namedParameters): object;
```

Changes the keys given. Returns the preferences now.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters` | [`Preferences`](#preferences) |

#### Returns

`object`

| Name | Type |
| ------ | ------ |
| `navPreset` | `string` \| `null` |
| `snapshot` | `object` |
| `snapshot.size` | `string` |
| `snapshot.transparent` | `boolean` |

***

### setShading()

```ts
function setShading(project, __namedParameters): Promise<void>;
```

Chooses how surfaces are drawn and changes their settings. Only the keys
given change. The project keeps all but x-ray.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters` | [`Shading`](#shading) |

#### Returns

`Promise`\<`void`\>

***

### setUnits()

```ts
function setUnits(project, length): Promise<void>;
```

The IFC length unit of the federation: { name: 'METRE', prefix: 'MILLI' }.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `length` | `Partial`\<[`Unit`](project.md#unit)\> |

#### Returns

`Promise`\<`void`\>

***

### snapshot()

```ts
function snapshot(project, options?): Promise<Blob>;
```

Renders the view offscreen. Without options, the size and background of
the preferences.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `options?` | [`SnapshotOptions`](#snapshotoptions) |

#### Returns

`Promise`\<`Blob`\>

***

### undoMeasurePoint()

```ts
function undoMeasurePoint(project): MeasureReadout;
```

Removes the last point.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

[`MeasureReadout`](#measurereadout)
