<!-- This file was generated with the assistance of an AI coding tool. -->

# `@aeco-dev/bonsaiweb`

The main entry: the project, the engine and the three domains. This page has the project and the engine; each domain has its own page.

```js
import { … } from '@aeco-dev/bonsaiweb';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`bonsaiError`](#bonsaierror) |  |
| [`createEngine`](#createengine) | Makes the engine. |
| [`createProject`](#createproject) | With an engine, its viewer draws the project and follows it. |
| [`destroyEngine`](#destroyengine) | Ends the viewer, the worker and the open files, and stops following the project. |
| [`ERROR_CODES`](#errorcodes) |  |
| [`errorData`](#errordata) | Plain data, for an agent or a log. |
| [`findEntity`](#findentity) | The entity with this GlobalId in a live file, and its model, or null. |
| [`isBonsaiError`](#isbonsaierror) |  |
| [`isDirty`](#isdirty) | Whether the project changed since the last save or open: its saved branch, or the IFC file of a model. |
| [`liveFile`](#livefile) | The live file of a model, or null. |
| [`markFileEdited`](#markfileedited) | Counts an edit of a model's live file: a save writes the file again, and panels that show the model read it again. |
| [`measureReadout`](#measurereadout) |  |
| [`off`](#off) |  |
| [`on`](#on) | Calls `fn` with the payload of each signal `name`. |
| [`once`](#once) |  |
| [`same`](#same) | Arrays compare item by item, so a selector may return [ a, b ]. |
| [`SIGNALS`](#signals) | What each signal means: a log, the reference and an agent read it. |
| [`SNAPSHOT_SIZES`](#snapshotsizes) | The snapshot sizes, in the options the viewer's snapshot takes. |
| [`subscribe`](#subscribe) | `selector( project )` picks a part; `fn( part, previous )` runs when it changes. |
| [`update`](#update) | The recipe changes the draft, or returns a whole new { saved, current }. |
| [`whenDrawn`](#whendrawn) | Resolves once a model is drawn, or after the timeout. |
| [`whenSettled`](#whensettled) | Resolves once every change so far is on screen. |

### `bonsaiError`

```ts
bonsaiError(code: "ABORTED" | "INVALID_ARGUMENT" | "NOT_FOUND" | "NOT_ALLOWED" | "NO_TRANSACTION" | "NOT_SUPPORTED" | "UNKNOWN_OPERATION" | "FAILED", message: string, { cause, operation }?: { cause?: unknown; operation?: string | null | undefined; }): BonsaiError
```

### `createEngine`

```ts
createEngine(container: HTMLElement | null, options?: EngineOptions): Promise<Engine>
```

Makes the engine. `container` is where the viewer draws; null makes a headless engine, unless options.viewerApi gives a viewer.

### `createProject`

```ts
createProject(engine?: Engine | null): Project
```

With an engine, its viewer draws the project and follows it.

### `destroyEngine`

```ts
destroyEngine(engine: Engine): void
```

Ends the viewer, the worker and the open files, and stops following the project. The project stays as it is: plain data.

### `ERROR_CODES`

```ts
ERROR_CODES: readonly ["ABORTED", "INVALID_ARGUMENT", "NOT_FOUND", "NOT_ALLOWED", "NO_TRANSACTION", "NOT_SUPPORTED", "UNKNOWN_OPERATION", "FAILED"]
```

### `errorData`

```ts
errorData(error: BonsaiError): ErrorData
```

Plain data, for an agent or a log.

### `findEntity`

```ts
findEntity(project: Project, guid: string, modelId?: string | null): { modelId: string; file: File; entity: EntityInstance; } | null
```

The entity with this GlobalId in a live file, and its model, or null.

### `isBonsaiError`

```ts
isBonsaiError(value: unknown): value is BonsaiError
```

### `isDirty`

```ts
isDirty(project: Project): boolean
```

Whether the project changed since the last save or open: its saved branch, or the IFC file of a model.

### `liveFile`

```ts
liveFile(project: Project, modelId: string): File | null
```

The live file of a model, or null.

### `markFileEdited`

```ts
markFileEdited(project: Project, modelId: string): void
```

Counts an edit of a model's live file: a save writes the file again, and panels that show the model read it again.

### `measureReadout`

```ts
measureReadout(project: Project): MeasureReadout
```

### `off`

```ts
off<K extends SignalName>(project: Project, name: K, fn: (payload: Signals[K]) => void): void
```

### `on`

```ts
on<K extends SignalName>(project: Project, name: K, fn: (payload: Signals[K]) => void): () => void
```

Calls `fn` with the payload of each signal `name`. Returns the function that stops it.

### `once`

```ts
once<K extends SignalName>(project: Project, name: K, fn: (payload: Signals[K]) => void): () => void
```

### `same`

```ts
same(a: unknown, b: unknown): boolean
```

Arrays compare item by item, so a selector may return [ a, b ].

### `SIGNALS`

```ts
SIGNALS: Record<SignalName, string>
```

What each signal means: a log, the reference and an agent read it.

### `SNAPSHOT_SIZES`

```ts
SNAPSHOT_SIZES: Readonly<Record<string, { scale?: number | undefined; width?: number | undefined; height?: number | undefined; }>>
```

The snapshot sizes, in the options the viewer's snapshot takes.

### `subscribe`

```ts
subscribe<T>(project: Project, selector: (project: Project) => T, fn: (next: T, previous: T | undefined) => void, { equals, immediate }?: SubscribeOptions<T>): () => void
```

`selector( project )` picks a part; `fn( part, previous )` runs when it changes. Returns the function that stops it.

### `update`

```ts
update(project: Project, recipe: (draft: ProjectData) => void | ProjectData): boolean
```

The recipe changes the draft, or returns a whole new { saved, current }. Returns true when the project changed. A change of `saved` counts a revision.

### `whenDrawn`

```ts
whenDrawn(project: Project, modelId: string, timeoutMs?: number): Promise<void>
```

Resolves once a model is drawn, or after the timeout.

### `whenSettled`

```ts
whenSettled(engine: Engine): Promise<void>
```

Resolves once every change so far is on screen. It reads the queue a turn later, so a caller in a subscriber waits for the change it was told about.

## Types

`BonsaiError`, `Camera`, `Current`, `Engine`, `EngineOptions`, `ErrorCode`, `ErrorData`, `FalseOrigin`, `Federation`, `Group`, `Ids`, `Listener`, `LoadedModel`, `Measurement`, `MeasureReadout`, `ModelEntry`, `NamedBytes`, `ObjectRef`, `ObjectState`, `Pick`, `Project`, `ProjectData`, `Render`, `Saved`, `SignalName`, `Signals`, `SubscribeOptions`, `Transform`, `UndoHooks`, `Unit`, `Vec3`, `View`, `ViewerApi`, `ViewerCamera`, `ViewerPick`, `ViewerTransform`
