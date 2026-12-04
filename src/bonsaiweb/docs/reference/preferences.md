# `preferences`

Geometry and snapshot settings of the session.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`preferences.set`](#preferencesset) | Set Preferences |

## `preferences.set`

Set Preferences (action). Change the preferences of this session. Only the keys given change. Returns { navPreset, snapshot }.

| Argument | Type | |
| --- | --- | --- |
| `navPreset` (optional) | one of `blender`, `rhino`, `revit`, `web` | which mouse buttons orbit, pan and select: the program whose controls to copy |
| `snapshot` (optional) | object { size, transparent } | The size and background that view.snapshot uses when it is called without options. |

Returns `{ navPreset: string | null, snapshot: { size: string, transparent: boolean } }`: the preferences now.

```js
await bonsai.ops.run( 'preferences.set' );
```
