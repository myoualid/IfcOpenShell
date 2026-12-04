<!-- This file was generated with the assistance of an AI coding tool. -->

# `pointer`

What a click in the viewport does: select, fly or measure.

```js
import { … } from '@aeco-dev/bonsaiweb/pointer';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`POINTER_MODES`](#pointermodes) |  |
| [`setPointer`](#setpointer) | Select, fly, measure lengths from the points clicked, or give the volume of the selection. |

### `POINTER_MODES`

```ts
POINTER_MODES: readonly ["select", "fly", "measure.length", "measure.volume"]
```

### `setPointer`

```ts
setPointer(project: Project, mode: "select" | "fly" | "measure.length" | "measure.volume"): MeasureReadout
```

Select, fly, measure lengths from the points clicked, or give the volume of the selection. Returns the measure readout.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`pointer.set`](#pointerset) | Set Pointer Mode |

### `pointer.set`

Set Pointer Mode (action). Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout.

| Argument | Type | |
| --- | --- | --- |
| `mode` | one of `select`, `fly`, `measure.length`, `measure.volume` | what a click does |

```js
await run( project, 'pointer.set', { mode: "select" } );
```

## Types

`PointerMode`
