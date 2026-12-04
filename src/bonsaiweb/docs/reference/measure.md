# `measure`

The points of the measurement.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`measure.addPoint`](#measureaddpoint) | Measure Click |
| [`measure.clear`](#measureclear) | Clear Measure |
| [`measure.undoPoint`](#measureundopoint) | Undo Measure Point |

## `measure.addPoint`

Measure Click (action). Add a length measure point on the surface where the user clicked on the canvas.

| Argument | Type | |
| --- | --- | --- |
| `click` | object { x, y } | A click in canvas pixels. |

Returns `MeasureReadout`: the measurement now.

```js
await bonsai.ops.run( 'measure.addPoint', { click: {} } );
```

## `measure.clear`

Clear Measure (action). Remove every measure point.

Returns `MeasureReadout`: the measurement now.

```js
await bonsai.ops.run( 'measure.clear' );
```

## `measure.undoPoint`

Undo Measure Point (action). Remove the last measure point.

Returns `MeasureReadout`: the measurement now.

```js
await bonsai.ops.run( 'measure.undoPoint' );
```
