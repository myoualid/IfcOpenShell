# `scene`

The unit, the false origin, the section and the render settings.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`scene.setGeoreference`](#scenesetgeoreference) | Set False Origin |
| [`scene.setUnits`](#scenesetunits) | Set Units |
| [`scene.setWorld`](#scenesetworld) | Set World |

## `scene.setGeoreference`

Set False Origin (action, undoable). Move the false origin that large coordinates are drawn relative to.

| Argument | Type | |
| --- | --- | --- |
| `origin` | object { xyz, rzDeg } | The new false origin. |

```js
await bonsai.ops.run( 'scene.setGeoreference', { origin: {} } );
```

## `scene.setUnits`

Set Units (action, undoable). Set the length unit of the federation.

| Argument | Type | |
| --- | --- | --- |
| `length` | object { name, prefix } | The IFC length unit. |

```js
await bonsai.ops.run( 'scene.setUnits', { length: {} } );
```

## `scene.setWorld`

Set World (action, undoable). Set the viewport background and the fog. The fog changes only the keys given. Returns { background, fog }.

| Argument | Type | |
| --- | --- | --- |
| `background` (optional) | color | #rrggbb |
| `fog` (optional) | object { enabled, mode, near, far, density } | The fog keys to change. |

Returns `{ background: string | null, fog: Record<string, unknown> | null }`: the background and the fog now.

```js
await bonsai.ops.run( 'scene.setWorld' );
```
