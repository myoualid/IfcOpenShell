# `viewpoint`

The named views of the project.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`viewpoint.new`](#viewpointnew) | Save View |
| [`viewpoint.remove`](#viewpointremove) | Remove View |
| [`viewpoint.restore`](#viewpointrestore) | Restore View |
| [`viewpoint.setHome`](#viewpointsethome) | Set Home View |

## `viewpoint.new`

Save View (action, undoable). Remember the camera as a named view in the project. Returns the view.

| Argument | Type | |
| --- | --- | --- |
| `name` (optional) | string | the view name |

Returns `{ id: string, name: string, camera: Camera }`: the new view.

```js
await bonsai.ops.run( 'viewpoint.new' );
```

## `viewpoint.remove`

Remove View (action, undoable). Forget a named view.

| Argument | Type | |
| --- | --- | --- |
| `id` | string | the view id |

```js
await bonsai.ops.run( 'viewpoint.remove', { id: 'id' } );
```

## `viewpoint.restore`

Restore View (action). Move the camera to a named view, or to the home view with "home".

| Argument | Type | |
| --- | --- | --- |
| `id` | string | a view id, or home |

```js
await bonsai.ops.run( 'viewpoint.restore', { id: 'id' } );
```

## `viewpoint.setHome`

Set Home View (action, undoable). Make the camera the home view of the project, the one it opens with.

```js
await bonsai.ops.run( 'viewpoint.setHome' );
```
