<!-- This file was generated with the assistance of an AI coding tool. -->

# `view`

The camera, navigation and the standard views.

```js
import { … } from '@aeco-dev/bonsaiweb/view';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`fitView`](#fitview) | Fits every model. |
| [`frame`](#frame) | Fits the selection. |
| [`getCamera`](#getcamera) | The camera now: { target, distance, yaw, pitch, eye, ortho }. |
| [`look`](#look) | Looks at the models from one side, or its number 0 to 5. |
| [`RENDER_MODES`](#rendermodes) |  |
| [`setCamera`](#setcamera) | Moves the camera, or switches its projection. |
| [`setClipping`](#setclipping) | Turns the section tool on or off, and sets or removes the cuts. |
| [`setOverlay`](#setoverlay) | Shows or hides what the viewport draws over the models. |
| [`setShading`](#setshading) | Chooses how surfaces are drawn and changes their settings. |
| [`SIDES`](#sides) |  |
| [`snapshot`](#snapshot) | Renders the view offscreen. |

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

### `RENDER_MODES`

```ts
RENDER_MODES: readonly ["shaded", "shadedEdges", "technical", "clay", "xray"]
```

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

### `setOverlay`

```ts
setOverlay(project: Project, { grid, originAxes, selectionOutline }: Overlays): void
```

Shows or hides what the viewport draws over the models. Only the keys given change.

### `setShading`

```ts
setShading(project: Project, { mode, shading, edges, ambientOcclusion, xray }: Shading): Promise<void>
```

Chooses how surfaces are drawn and changes their settings. Only the keys given change. The project keeps all but x-ray.

### `SIDES`

```ts
SIDES: Readonly<{ FRONT: 0; BACK: 1; LEFT: 2; RIGHT: 3; TOP: 4; BOTTOM: 5; }>
```

### `snapshot`

```ts
snapshot(project: Project, options?: SnapshotOptions | undefined): Promise<Blob>
```

Renders the view offscreen. Without options, the size and background of the preferences.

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

## Types

`CameraChange`, `Clipping`, `Overlays`, `RenderMode`, `Shading`, `Side`, `SnapshotOptions`
