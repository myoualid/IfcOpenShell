<!-- This file was generated with the assistance of an AI coding tool. -->

# `scene`

The unit, the false origin, the section and the render settings.

```js
import { … } from '@aeco-dev/bonsaiweb/scene';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`setGeoreference`](#setgeoreference) | The false origin that large coordinates are drawn relative to. |
| [`setUnits`](#setunits) | The IFC length unit of the federation: { name: 'METRE', prefix: 'MILLI' }. |
| [`setWorld`](#setworld) | Sets the background and the fog; the fog changes only the keys given. |

### `setGeoreference`

```ts
setGeoreference(project: Project, origin: Partial<FalseOrigin>): Promise<void>
```

The false origin that large coordinates are drawn relative to.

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

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`scene.setGeoreference`](#scenesetgeoreference) | Set False Origin |
| [`scene.setUnits`](#scenesetunits) | Set Units |
| [`scene.setWorld`](#scenesetworld) | Set World |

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

## Types

`World`
