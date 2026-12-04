<!-- This file was generated with the assistance of an AI coding tool. -->

# `preferences`

Geometry and snapshot settings of the session.

```js
import { … } from '@aeco-dev/bonsaiweb/preferences';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`NAV_PRESETS`](#navpresets) |  |
| [`setPreferences`](#setpreferences) | Changes the keys given. |

### `NAV_PRESETS`

```ts
NAV_PRESETS: readonly ["blender", "rhino", "revit", "web"]
```

### `setPreferences`

```ts
setPreferences(project: Project, { navPreset, snapshot }: Preferences): { navPreset: string | null; snapshot: { size: string; transparent: boolean; }; }
```

Changes the keys given. Returns the preferences now.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`preferences.set`](#preferencesset) | Set Preferences |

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

`NavPreset`, `Preferences`
