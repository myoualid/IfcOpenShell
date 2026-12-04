# view

The operations on the camera and on what the viewport draws.

## Variables

### fitAll

```ts
readonly fitAll: Operation<void, void>;
```

Moves the camera to fit every model.

***

### fitSelection

```ts
readonly fitSelection: Operation<void, void>;
```

Moves the camera to fit the selection.

***

### lookFrom

```ts
readonly lookFrom: Operation<{
  side: Side;
}, void>;
```

Looks at the models from one side.

***

### setCamera

```ts
readonly setCamera: Operation<CameraChange, void>;
```

Moves the camera, or switches it between perspective and orthographic. Only the keys given change.

***

### setClipping

```ts
readonly setClipping: Operation<Clipping, void>;
```

Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.

***

### setOverlay

```ts
readonly setOverlay: Operation<Overlays, void>;
```

Shows or hides what the viewport draws over the models. Only the keys given change.

***

### setShading

```ts
readonly setShading: Operation<Shading, void>;
```

Chooses how surfaces are drawn and changes their settings. The project keeps all but x-ray.

***

### snapshot

```ts
readonly snapshot: Operation<SnapshotOptions | undefined, Blob>;
```

Renders the view offscreen and gives the image. Without options, the size and background of the preferences.
