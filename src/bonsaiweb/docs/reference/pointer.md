# `pointer`

What a click in the viewport does: select, fly or measure.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`pointer.set`](#pointerset) | Set Pointer Mode |

## `pointer.set`

Set Pointer Mode (action). Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout.

| Argument | Type | |
| --- | --- | --- |
| `mode` | one of `select`, `fly`, `measure.length`, `measure.volume` | what a click does |

Returns `MeasureReadout`: the measurement now.

```js
await bonsai.ops.run( 'pointer.set', { mode: "select" } );
```
