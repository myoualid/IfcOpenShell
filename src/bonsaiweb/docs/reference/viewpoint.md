<!-- This file was generated with the assistance of an AI coding tool. -->

# `viewpoint`

The named views of the project.

```js
import { … } from '@aeco-dev/bonsaiweb/viewpoint';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`removeView`](#removeview) |  |
| [`restoreView`](#restoreview) | Moves the camera to a named view, or to the home view with 'home'. |
| [`saveView`](#saveview) | Remembers the camera as a named view. |
| [`setHomeView`](#sethomeview) | Makes the camera the home view, the one the project opens with. |

### `removeView`

```ts
removeView(project: Project, id: string): void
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

### `setHomeView`

```ts
setHomeView(project: Project): void
```

Makes the camera the home view, the one the project opens with.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`viewpoint.new`](#viewpointnew) | Save View |
| [`viewpoint.remove`](#viewpointremove) | Remove View |
| [`viewpoint.restore`](#viewpointrestore) | Restore View |
| [`viewpoint.setHome`](#viewpointsethome) | Set Home View |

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
