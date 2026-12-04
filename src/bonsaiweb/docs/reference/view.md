<!-- This file was generated with the assistance of an AI coding tool. -->

# `view`

The camera, what the viewport draws, the named views, the scene settings, what a click does, the measurement and the preferences.

```js
import { … } from '@aeco-dev/bonsaiweb';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addPoint`](#addpoint) | Adds the surface point under a click on the canvas. |
| [`clearMeasure`](#clearmeasure) | Removes every point. |
| [`fitView`](#fitview) | Fits every model. |
| [`frame`](#frame) | Fits the selection. |
| [`getCamera`](#getcamera) | The camera now: { target, distance, yaw, pitch, eye, ortho }. |
| [`look`](#look) | Looks at the models from one side, or its number 0 to 5. |
| [`NAV_PRESETS`](#navpresets) |  |
| [`POINTER_MODES`](#pointermodes) |  |
| [`removeView`](#removeview) |  |
| [`RENDER_MODES`](#rendermodes) |  |
| [`restoreView`](#restoreview) | Moves the camera to a named view, or to the home view with 'home'. |
| [`saveView`](#saveview) | Remembers the camera as a named view. |
| [`setCamera`](#setcamera) | Moves the camera, or switches its projection. |
| [`setClipping`](#setclipping) | Turns the section tool on or off, and sets or removes the cuts. |
| [`setGeoreference`](#setgeoreference) | The false origin that large coordinates are drawn relative to. |
| [`setHomeView`](#sethomeview) | Makes the camera the home view, the one the project opens with. |
| [`setOverlay`](#setoverlay) | Shows or hides what the viewport draws over the models. |
| [`setPointer`](#setpointer) | Select, fly, measure lengths from the points clicked, or give the volume of the selection. |
| [`setPreferences`](#setpreferences) | Changes the keys given. |
| [`setShading`](#setshading) | Chooses how surfaces are drawn and changes their settings. |
| [`setUnits`](#setunits) | The IFC length unit of the federation: { name: 'METRE', prefix: 'MILLI' }. |
| [`setWorld`](#setworld) | Sets the background and the fog; the fog changes only the keys given. |
| [`SIDES`](#sides) |  |
| [`snapshot`](#snapshot) | Renders the view offscreen. |
| [`undoPoint`](#undopoint) | Removes the last point. |

### `addPoint`

```ts
addPoint(project: Project, click: { x: number; y: number; }): Promise<MeasureReadout>
```

Adds the surface point under a click on the canvas.

### `clearMeasure`

```ts
clearMeasure(project: Project): MeasureReadout
```

Removes every point.

### `fitView`

```ts
fitView(project: Project): void
```

Fits every model.

### `frame`

```ts
frame(project: Project): void
```

Fits the selection.

### `getCamera`

```ts
getCamera(project: Project): ViewerCamera
```

The camera now: { target, distance, yaw, pitch, eye, ortho }.

### `look`

```ts
look(project: Project, side: number | "FRONT" | "BACK" | "LEFT" | "RIGHT" | "TOP" | "BOTTOM"): void
```

Looks at the models from one side, or its number 0 to 5.

### `NAV_PRESETS`

```ts
NAV_PRESETS: readonly ["blender", "rhino", "revit", "web"]
```

### `POINTER_MODES`

```ts
POINTER_MODES: readonly ["select", "fly", "measure.length", "measure.volume"]
```

### `removeView`

```ts
removeView(project: Project, id: string): void
```

### `RENDER_MODES`

```ts
RENDER_MODES: readonly ["shaded", "shadedEdges", "technical", "clay", "xray"]
```

### `restoreView`

```ts
restoreView(project: Project, id: string): void
```

Moves the camera to a named view, or to the home view with 'home'.

### `saveView`

```ts
saveView(project: Project, name?: string | undefined): View
```

Remembers the camera as a named view. Returns the view.

### `setCamera`

```ts
setCamera(project: Project, change: CameraChange): void
```

Moves the camera, or switches its projection. Only the keys given change.

### `setClipping`

```ts
setClipping(project: Project, { enabled, planes }: Clipping): void
```

Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.

### `setGeoreference`

```ts
setGeoreference(project: Project, origin: Partial<FalseOrigin>): Promise<void>
```

The false origin that large coordinates are drawn relative to.

### `setHomeView`

```ts
setHomeView(project: Project): void
```

Makes the camera the home view, the one the project opens with.

### `setOverlay`

```ts
setOverlay(project: Project, { grid, originAxes, selectionOutline }: Overlays): void
```

Shows or hides what the viewport draws over the models. Only the keys given change.

### `setPointer`

```ts
setPointer(project: Project, mode: "select" | "fly" | "measure.length" | "measure.volume"): MeasureReadout
```

Select, fly, measure lengths from the points clicked, or give the volume of the selection. Returns the measure readout.

### `setPreferences`

```ts
setPreferences(project: Project, { navPreset, snapshot }: Preferences): { navPreset: string | null; snapshot: { size: string; transparent: boolean; }; }
```

Changes the keys given. Returns the preferences now.

### `setShading`

```ts
setShading(project: Project, { mode, shading, edges, ambientOcclusion, xray }: Shading): Promise<void>
```

Chooses how surfaces are drawn and changes their settings. Only the keys given change. The project keeps all but x-ray.

### `setUnits`

```ts
setUnits(project: Project, length: Partial<Unit>): Promise<void>
```

The IFC length unit of the federation: { name: 'METRE', prefix: 'MILLI' }.

### `setWorld`

```ts
setWorld(project: Project, { background, fog }: World): Promise<{ background: string | null; fog: Record<string, unknown> | null; }>
```

Sets the background and the fog; the fog changes only the keys given. Returns them as they are now.

### `SIDES`

```ts
SIDES: Readonly<{ FRONT: 0; BACK: 1; LEFT: 2; RIGHT: 3; TOP: 4; BOTTOM: 5; }>
```

### `snapshot`

```ts
snapshot(project: Project, options?: SnapshotOptions | undefined): Promise<Blob>
```

Renders the view offscreen. Without options, the size and background of the preferences.

### `undoPoint`

```ts
undoPoint(project: Project): MeasureReadout
```

Removes the last point.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`view.fit`](#viewfit) | Fit All |
| [`view.frame`](#viewframe) | Frame Selection |
| [`view.getCamera`](#viewgetcamera) | Get Camera |
| [`view.look`](#viewlook) | Look From Side |
| [`view.setCamera`](#viewsetcamera) | Set Camera |
| [`view.setClipping`](#viewsetclipping) | Set Clipping |
| [`view.setOverlay`](#viewsetoverlay) | Set Overlays |
| [`view.setShading`](#viewsetshading) | Set Shading |
| [`view.snapshot`](#viewsnapshot) | Snapshot |
| [`viewpoint.new`](#viewpointnew) | Save View |
| [`viewpoint.remove`](#viewpointremove) | Remove View |
| [`viewpoint.restore`](#viewpointrestore) | Restore View |
| [`viewpoint.setHome`](#viewpointsethome) | Set Home View |
| [`scene.setGeoreference`](#scenesetgeoreference) | Set False Origin |
| [`scene.setUnits`](#scenesetunits) | Set Units |
| [`scene.setWorld`](#scenesetworld) | Set World |
| [`pointer.set`](#pointerset) | Set Pointer Mode |
| [`measure.addPoint`](#measureaddpoint) | Measure Click |
| [`measure.clear`](#measureclear) | Clear Measure |
| [`measure.undoPoint`](#measureundopoint) | Undo Measure Point |
| [`preferences.set`](#preferencesset) | Set Preferences |

### `view.fit`

Fit All (action). Move the camera to fit every model.

```js
await run( project, 'view.fit' );
```

### `view.frame`

Frame Selection (action). Move the camera to fit the selection.

```js
await run( project, 'view.frame' );
```

### `view.getCamera`

Get Camera (query). The camera now: { target, distance, yaw, pitch, eye, ortho }.

```js
await run( project, 'view.getCamera' );
```

### `view.look`

Look From Side (action). Look at the models from one side.

| Argument | Type | |
| --- | --- | --- |
| `side` | one of `FRONT`, `BACK`, `LEFT`, `RIGHT`, `TOP`, `BOTTOM` |  |

```js
await run( project, 'view.look', { side: "FRONT" } );
```

### `view.setCamera`

Set Camera (action). Move the camera, or switch it between perspective and orthographic. Only the keys given change. view.getCamera gives the current one.

| Argument | Type | |
| --- | --- | --- |
| `target` (optional) | array of number | the point the camera looks at, [x, y, z] |
| `distance` (optional) | number | from the target |
| `yaw` (optional) | number | degrees |
| `pitch` (optional) | number | degrees |
| `ortho` (optional) | boolean | true is orthographic, false is perspective |

```js
await run( project, 'view.setCamera' );
```

### `view.setClipping`

Set Clipping (action). Turn the section tool on or off, and set or remove the section cuts. Only the keys given change.

| Argument | Type | |
| --- | --- | --- |
| `enabled` (optional) | boolean | true turns the section tool on |
| `planes` (optional) | array of object | the section cuts, as the viewer gives them; [] removes every cut |

```js
await run( project, 'view.setClipping' );
```

### `view.setOverlay`

Set Overlays (action). Show or hide what the viewport draws over the models. Only the keys given change.

| Argument | Type | |
| --- | --- | --- |
| `grid` (optional) | boolean | the ground grid |
| `originAxes` (optional) | boolean | the axes at the origin |
| `selectionOutline` (optional) | boolean | the outline around selected objects |

```js
await run( project, 'view.setOverlay' );
```

### `view.setShading`

Set Shading (action, undoable). Choose how surfaces are drawn, and change the shading, feature-line and ambient occlusion settings. Only the keys given change. The project remembers all but xray.

| Argument | Type | |
| --- | --- | --- |
| `mode` (optional) | one of `shaded`, `shadedEdges`, `technical`, `clay`, `xray` | how surfaces are drawn |
| `shading` (optional) | object | partial settings, as the setShading() of the viewer takes them |
| `edges` (optional) | object | partial feature-line settings; { antialias } smooths the lines |
| `ambientOcclusion` (optional) | object | partial ambient occlusion settings |
| `xray` (optional) | boolean | x-ray display, for this page only |

```js
await run( project, 'view.setShading' );
```

### `view.snapshot`

Snapshot (action). Render the view offscreen and return the image Blob. Without options, the size and background chosen in the preferences.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object { width, height, scale, transparent, background, type, quality } | the image to render |

```js
await run( project, 'view.snapshot' );
```

### `viewpoint.new`

Save View (action, undoable). Remember the camera as a named view in the project. Returns the view.

| Argument | Type | |
| --- | --- | --- |
| `name` (optional) | string | the view name |

```js
await run( project, 'viewpoint.new' );
```

### `viewpoint.remove`

Remove View (action, undoable). Forget a named view.

| Argument | Type | |
| --- | --- | --- |
| `id` | string | the view id |

```js
await run( project, 'viewpoint.remove', { id: 'id' } );
```

### `viewpoint.restore`

Restore View (action). Move the camera to a named view, or to the home view with "home".

| Argument | Type | |
| --- | --- | --- |
| `id` | string | a view id, or home |

```js
await run( project, 'viewpoint.restore', { id: 'id' } );
```

### `viewpoint.setHome`

Set Home View (action, undoable). Make the camera the home view of the project, the one it opens with.

```js
await run( project, 'viewpoint.setHome' );
```

### `scene.setGeoreference`

Set False Origin (action, undoable). Move the false origin that large coordinates are drawn relative to.

| Argument | Type | |
| --- | --- | --- |
| `origin` | object { xyz, rzDeg } | the new false origin |

```js
await run( project, 'scene.setGeoreference', { origin: {} } );
```

### `scene.setUnits`

Set Units (action, undoable). Set the length unit of the federation.

| Argument | Type | |
| --- | --- | --- |
| `length` | object { name, prefix } | the IFC length unit |

```js
await run( project, 'scene.setUnits', { length: {} } );
```

### `scene.setWorld`

Set World (action, undoable). Set the viewport background and the fog. The fog changes only the keys given. Returns { background, fog }.

| Argument | Type | |
| --- | --- | --- |
| `background` (optional) | color | #rrggbb |
| `fog` (optional) | object { enabled, mode, near, far, density } | the fog keys to change |

```js
await run( project, 'scene.setWorld' );
```

### `pointer.set`

Set Pointer Mode (action). Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout.

| Argument | Type | |
| --- | --- | --- |
| `mode` | one of `select`, `fly`, `measure.length`, `measure.volume` | what a click does |

```js
await run( project, 'pointer.set', { mode: "select" } );
```

### `measure.addPoint`

Measure Click (action). Add a length measure point on the surface where the user clicked on the canvas. Returns the readout.

| Argument | Type | |
| --- | --- | --- |
| `click` | object { x, y } | a click in canvas pixels |

```js
await run( project, 'measure.addPoint', { click: {} } );
```

### `measure.clear`

Clear Measure (action). Remove every measure point. Returns the readout.

```js
await run( project, 'measure.clear' );
```

### `measure.undoPoint`

Undo Measure Point (action). Remove the last measure point. Returns the readout.

```js
await run( project, 'measure.undoPoint' );
```

### `preferences.set`

Set Preferences (action). Change the preferences of this page. Only the keys given change. Returns { navPreset, snapshot }.

| Argument | Type | |
| --- | --- | --- |
| `navPreset` (optional) | one of `blender`, `rhino`, `revit`, `web` | which mouse buttons orbit, pan and select: the program whose controls to copy |
| `snapshot` (optional) | object { size, transparent } | the size and background that view.snapshot uses without options |

```js
await run( project, 'preferences.set' );
```

## Types

`CameraChange`, `Clipping`, `NavPreset`, `Overlays`, `PointerMode`, `Preferences`, `RenderMode`, `Shading`, `Side`, `SnapshotOptions`, `World`
