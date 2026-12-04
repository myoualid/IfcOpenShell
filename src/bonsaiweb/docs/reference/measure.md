<!-- This file was generated with the assistance of an AI coding tool. -->

# `measure`

The points of the measurement.

```js
import { … } from '@aeco-dev/bonsaiweb/measure';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addPoint`](#addpoint) | Adds the surface point under a click on the canvas. |
| [`clearMeasure`](#clearmeasure) | Removes every point. |
| [`measureReadout`](#measurereadout) |  |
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

### `measureReadout`

```ts
measureReadout(project: Project): MeasureReadout
```

### `undoPoint`

```ts
undoPoint(project: Project): MeasureReadout
```

Removes the last point.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`measure.addPoint`](#measureaddpoint) | Measure Click |
| [`measure.clear`](#measureclear) | Clear Measure |
| [`measure.undoPoint`](#measureundopoint) | Undo Measure Point |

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

## Types

`MeasureReadout`
