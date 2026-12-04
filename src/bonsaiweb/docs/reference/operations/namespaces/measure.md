# measure

The length measurement.

## Variables

### addPoint

```ts
readonly addPoint: Operation<{
  x: number;
  y: number;
}, MeasureReadout>;
```

Adds a measure point on the surface under a click, in canvas pixels.

***

### clear

```ts
readonly clear: Operation<void, MeasureReadout>;
```

Removes every measure point.

***

### undoPoint

```ts
readonly undoPoint: Operation<void, MeasureReadout>;
```

Removes the last measure point.
