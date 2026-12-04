# `view`

The camera, navigation and the standard views.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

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

## `view.fit`

Fit All (action). Move the camera to fit every model.

```js
await bonsai.ops.run( 'view.fit' );
```

## `view.frame`

Frame Selection (action). Move the camera to fit the selection.

```js
await bonsai.ops.run( 'view.frame' );
```

## `view.getCamera`

Get Camera (query). The camera now: { target, distance, yaw, pitch, eye, ortho }.

Returns `Camera`: the camera.

```js
await bonsai.ops.run( 'view.getCamera' );
```

## `view.look`

Look From Side (action). Look at the models from one side.

| Argument | Type | |
| --- | --- | --- |
| `side` | one of `FRONT`, `BACK`, `LEFT`, `RIGHT`, `TOP`, `BOTTOM` | a side, or its number 0 to 5 |

```js
await bonsai.ops.run( 'view.look', { side: "FRONT" } );
```

## `view.setCamera`

Set Camera (action). Move the camera, or switch it between perspective and orthographic. Only the keys given change. view.getCamera gives the current one.

| Argument | Type | |
| --- | --- | --- |
| `target` (optional) | array of number | the point the camera looks at, [x, y, z] |
| `distance` (optional) | number | from the target |
| `yaw` (optional) | number | degrees |
| `pitch` (optional) | number | degrees |
| `ortho` (optional) | boolean | true is orthographic, false is perspective |

```js
await bonsai.ops.run( 'view.setCamera' );
```

## `view.setClipping`

Set Clipping (action). Turn the section tool on or off, and set or remove the section cuts. Only the keys given change.

| Argument | Type | |
| --- | --- | --- |
| `enabled` (optional) | boolean | true turns the section tool on |
| `planes` (optional) | array of object | the section cuts, as the viewer gives them. [] removes every cut. |

```js
await bonsai.ops.run( 'view.setClipping' );
```

## `view.setOverlay`

Set Overlays (action). Show or hide what the viewport draws over the models. Only the keys given change.

| Argument | Type | |
| --- | --- | --- |
| `grid` (optional) | boolean | the ground grid |
| `originAxes` (optional) | boolean | the axes at the origin |
| `selectionOutline` (optional) | boolean | the outline around selected objects |

```js
await bonsai.ops.run( 'view.setOverlay' );
```

## `view.setShading`

Set Shading (action, undoable). Choose how surfaces are drawn, and change the shading, feature-line and ambient occlusion settings. Only the keys given change. The project remembers all but xray.

| Argument | Type | |
| --- | --- | --- |
| `mode` (optional) | one of `shaded`, `shadedEdges`, `technical`, `clay`, `xray` | how surfaces are drawn |
| `shading` (optional) | object | partial settings, as the setShading() of the viewer takes them |
| `edges` (optional) | object | partial feature-line settings. { antialias } smooths the lines. |
| `ambientOcclusion` (optional) | object | partial ambient occlusion settings |
| `xray` (optional) | boolean | x-ray display, for this session |

```js
await bonsai.ops.run( 'view.setShading' );
```

## `view.snapshot`

Snapshot (action). Render the view offscreen and return the image Blob. Without options, the size and background chosen in Settings apply.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object { width, height, scale, transparent, background, type, quality } | The image to render. |

Returns `Blob`: the image.

```js
await bonsai.ops.run( 'view.snapshot' );
```
