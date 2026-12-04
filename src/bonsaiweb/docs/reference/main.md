<!-- This file was generated with the assistance of an AI coding tool. -->

# `@aeco-dev/bonsaiweb`

The project, the engine, and the model and view domains. The project domain is in this page; model and view have their own.

```js
import { … } from '@aeco-dev/bonsaiweb';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addLocalModel`](#addlocalmodel) | The entry of a file added outside a project: a local model whose path is the file name. |
| [`basename`](#basename) |  |
| [`blankCurrent`](#blankcurrent) |  |
| [`blankFederation`](#blankfederation) |  |
| [`blankSaved`](#blanksaved) |  |
| [`bonsaiError`](#bonsaierror) |  |
| [`clearColors`](#clearcolors) |  |
| [`createEngine`](#createengine) | Makes the engine. |
| [`createLogger`](#createlogger) |  |
| [`createProject`](#createproject) | With an engine, its viewer draws the project and follows it. |
| [`destroyEngine`](#destroyengine) | Ends the viewer, the worker and the open files, and stops following the project. |
| [`drawn`](#drawn) | Resolves once a model is drawn, or after the timeout. |
| [`emit`](#emit) | Calls every listener in order. |
| [`ERROR_CODES`](#errorcodes) |  |
| [`errorData`](#errordata) | Plain data, for an agent or a log. |
| [`findLive`](#findlive) | The entity with this GlobalId in a live file, and its model, or null. |
| [`findModel`](#findmodel) |  |
| [`IFCFED_SCHEMA`](#ifcfedschema) | The schema of the .ifcfed. |
| [`ifcPathFor`](#ifcpathfor) | The live file is the model path. |
| [`isBonsaiError`](#isbonsaierror) |  |
| [`isDefaultTransform`](#isdefaulttransform) |  |
| [`isDirty`](#isdirty) | Whether the project changed since the last save or open: its saved branch, or the IFC file of a model. |
| [`isModelVisible`](#ismodelvisible) | A model is drawn when it and every group above it are visible. |
| [`isObjectVisible`](#isobjectvisible) |  |
| [`isolateObjects`](#isolateobjects) | Hides everything of these models but the objects given. |
| [`isProjectPath`](#isprojectpath) |  |
| [`keepModels`](#keepmodels) | Undo puts back an earlier saved branch, but models load and close outside the undo history: keep the models that are in `current`, in its order, and take the rest of each model entry from `target`. |
| [`listens`](#listens) | Whether something listens to this signal. |
| [`liveFile`](#livefile) | The live file of a model, or null. |
| [`loadedModel`](#loadedmodel) | The loaded model with this id, or null. |
| [`lookupFile`](#lookupfile) | Case-sensitive, then one case-insensitive match. |
| [`markEdited`](#markedited) | Counts an edit of a model's live file: a save writes the file again, and panels that show the model read it again. |
| [`markSaved`](#marksaved) | What isDirty() compares with: the revision now, and each model's. |
| [`newId`](#newid) |  |
| [`normalizeRelativePath`](#normalizerelativepath) | A path inside a project: forward slashes, no leading slash, no '..'. |
| [`objectState`](#objectstate) | The object state of a model: every object shown when it has none. |
| [`off`](#off) |  |
| [`on`](#on) | Calls `fn` with the payload of each signal `name`. |
| [`once`](#once) |  |
| [`produce`](#produce) | Runs `recipe( draft )` and returns the next value. |
| [`replaceSaved`](#replacesaved) | Replaces the whole saved branch, as open and undo do. |
| [`same`](#same) | Arrays compare item by item, so a selector may return [ a, b ]. |
| [`SAVED_SCHEMA`](#savedschema) | The schema of the .bonsaiweb.json, the part of `saved` that is not the .ifcfed. |
| [`setAllObjectsVisible`](#setallobjectsvisible) |  |
| [`setObjectsColor`](#setobjectscolor) | Paints objects with one colour; null takes their colour away. |
| [`setObjectsVisible`](#setobjectsvisible) | `guidsByModel`: model id → GlobalIds. |
| [`settled`](#settled) | Resolves once every change so far is on screen. |
| [`sidecarPath`](#sidecarpath) | `.ifc` → `.ifcview` with the same directory. |
| [`SIGNALS`](#signals) | What each signal means: a log, the reference and an agent read it. |
| [`SNAPSHOT_SIZES`](#snapshotsizes) | The snapshot sizes, in the options the viewer's snapshot takes. |
| [`subscribe`](#subscribe) | `selector( project )` picks a part; `fn( part, previous )` runs when it changes. |
| [`toBonsaiError`](#tobonsaierror) | The error a caller gets: a BonsaiError as it is (with the operation when it has none), an AbortError as ABORTED, anything else as FAILED with the original as `cause`. |
| [`update`](#update) | The recipe changes the draft, or returns a whole new { saved, current }. |
| [`vec3`](#vec3) | Three numbers, or [ 0, 0, 0 ]. |

### `addLocalModel`

```ts
addLocalModel(saved: Saved, filename: string, modelId?: string | null): string
```

The entry of a file added outside a project: a local model whose path is the file name. A `.ifc` arriving after its `.ifcview` takes over the path. Returns the model id.

### `basename`

```ts
basename(path: unknown): string
```

### `blankCurrent`

```ts
blankCurrent(): Current
```

### `blankFederation`

```ts
blankFederation(now?: string): Federation
```

### `blankSaved`

```ts
blankSaved(): Saved
```

### `bonsaiError`

```ts
bonsaiError(code: "ABORTED" | "INVALID_ARGUMENT" | "NOT_FOUND" | "NOT_ALLOWED" | "NO_TRANSACTION" | "NOT_SUPPORTED" | "UNKNOWN_OPERATION" | "FAILED", message: string, { cause, operation }?: { cause?: unknown; operation?: string | null | undefined; }): BonsaiError
```

### `clearColors`

```ts
clearColors(saved: Saved): void
```

### `createEngine`

```ts
createEngine(container: HTMLElement | null, options?: EngineOptions): Promise<Engine>
```

Makes the engine. `container` is where the viewer draws; null makes a headless engine, unless options.viewerApi gives a viewer.

### `createLogger`

```ts
createLogger(tag: string): Logger
```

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

### `drawn`

```ts
drawn(project: Project, modelId: string, timeoutMs?: number): Promise<void>
```

Resolves once a model is drawn, or after the timeout.

### `emit`

```ts
emit<K extends SignalName>(project: Project, name: K, payload: Signals[K]): void
```

Calls every listener in order. A listener that throws is logged and the others still run.

### `ERROR_CODES`

```ts
ERROR_CODES: readonly ["ABORTED", "INVALID_ARGUMENT", "NOT_FOUND", "NOT_ALLOWED", "NO_TRANSACTION", "NOT_SUPPORTED", "UNKNOWN_OPERATION", "FAILED"]
```

### `errorData`

```ts
errorData(error: BonsaiError): ErrorData
```

Plain data, for an agent or a log.

### `findLive`

```ts
findLive(project: Project, guid: string, modelId?: string | null): { modelId: string; file: File; entity: EntityInstance; } | null
```

The entity with this GlobalId in a live file, and its model, or null.

### `findModel`

```ts
findModel(saved: Saved, modelId: string): ModelEntry | null
```

### `IFCFED_SCHEMA`

```ts
IFCFED_SCHEMA: "ifcfed/1"
```

The schema of the .ifcfed.

### `ifcPathFor`

```ts
ifcPathFor(path: unknown): string
```

The live file is the model path. A sidecar name is only the path when there is no `.ifc`.

### `isBonsaiError`

```ts
isBonsaiError(value: unknown): value is BonsaiError
```

### `isDefaultTransform`

```ts
isDefaultTransform(transform: Transform | null | undefined): boolean
```

### `isDirty`

```ts
isDirty(project: Project): boolean
```

Whether the project changed since the last save or open: its saved branch, or the IFC file of a model.

### `isModelVisible`

```ts
isModelVisible(federation: Federation, model: ModelEntry | null | undefined): boolean
```

A model is drawn when it and every group above it are visible.

### `isObjectVisible`

```ts
isObjectVisible(entry: ObjectState, guid: string): boolean
```

### `isolateObjects`

```ts
isolateObjects(saved: Saved, modelIds: Iterable<string>, guidsByModel: Map<string, Iterable<string>>): void
```

Hides everything of these models but the objects given.

### `isProjectPath`

```ts
isProjectPath(path: unknown): boolean
```

### `keepModels`

```ts
keepModels(target: Saved, current: Saved): Saved
```

Undo puts back an earlier saved branch, but models load and close outside the undo history: keep the models that are in `current`, in its order, and take the rest of each model entry from `target`.

### `listens`

```ts
listens(project: Project, name: SignalName): boolean
```

Whether something listens to this signal.

### `liveFile`

```ts
liveFile(project: Project, modelId: string): File | null
```

The live file of a model, or null.

### `loadedModel`

```ts
loadedModel(current: Current, modelId: string): LoadedModel | null
```

The loaded model with this id, or null.

### `lookupFile`

```ts
lookupFile<T>(files: Map<string, T>, path: unknown): { path: string; bytes: T; } | null
```

Case-sensitive, then one case-insensitive match.

### `markEdited`

```ts
markEdited(project: Project, modelId: string): void
```

Counts an edit of a model's live file: a save writes the file again, and panels that show the model read it again.

### `markSaved`

```ts
markSaved(project: Project): void
```

What isDirty() compares with: the revision now, and each model's.

### `newId`

```ts
newId(): string
```

### `normalizeRelativePath`

```ts
normalizeRelativePath(path: unknown): string
```

A path inside a project: forward slashes, no leading slash, no '..'. '' when it is not one.

### `objectState`

```ts
objectState(saved: Saved, modelId: string): ObjectState
```

The object state of a model: every object shown when it has none.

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

### `produce`

```ts
produce<T extends object>(base: T, recipe: (draft: T) => void | T): T
```

Runs `recipe( draft )` and returns the next value. The recipe changes the draft, or returns a whole new value. Returns `base` itself when nothing changed.

### `replaceSaved`

```ts
replaceSaved(project: Project, saved: Saved, { revision }?: { revision?: number | undefined; }): void
```

Replaces the whole saved branch, as open and undo do. Open gives the revision.

### `same`

```ts
same(a: unknown, b: unknown): boolean
```

Arrays compare item by item, so a selector may return [ a, b ].

### `SAVED_SCHEMA`

```ts
SAVED_SCHEMA: "bonsaiweb/1"
```

The schema of the .bonsaiweb.json, the part of `saved` that is not the .ifcfed.

### `setAllObjectsVisible`

```ts
setAllObjectsVisible(saved: Saved, modelIds: Iterable<string>, visible: boolean): void
```

### `setObjectsColor`

```ts
setObjectsColor(saved: Saved, guidsByModel: Map<string, Iterable<string>>, color: string | null): void
```

Paints objects with one colour; null takes their colour away.

### `setObjectsVisible`

```ts
setObjectsVisible(saved: Saved, guidsByModel: Map<string, Iterable<string>>, visible: boolean): void
```

`guidsByModel`: model id → GlobalIds.

### `settled`

```ts
settled(engine: Engine): Promise<void>
```

Resolves once every change so far is on screen. It reads the queue a turn later, so a caller in a subscriber waits for the change it was told about.

### `sidecarPath`

```ts
sidecarPath(path: unknown): string
```

`.ifc` → `.ifcview` with the same directory. Anything else returns ''.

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

### `toBonsaiError`

```ts
toBonsaiError(value: unknown, operation?: string | null): BonsaiError
```

The error a caller gets: a BonsaiError as it is (with the operation when it has none), an AbortError as ABORTED, anything else as FAILED with the original as `cause`.

### `update`

```ts
update(project: Project, recipe: (draft: ProjectData) => void | ProjectData): boolean
```

The recipe changes the draft, or returns a whole new { saved, current }. Returns true when the project changed. A change of `saved` counts a revision.

### `vec3`

```ts
vec3(value: unknown): Vec3
```

Three numbers, or [ 0, 0, 0 ].

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`project.clear`](#projectclear) | New Project |
| [`project.describe`](#projectdescribe) | Describe Project |
| [`project.open`](#projectopen) | Open Project Files |

### `project.clear`

New Project (action). Remove every model and start an empty, untitled project. Forgets the undo history.

```js
await run( project, 'project.clear' );
```

### `project.describe`

Describe Project (query). What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.

```js
await run( project, 'project.describe' );
```

### `project.open`

Open Project Files (action). Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces what is there.

| Argument | Type | |
| --- | --- | --- |
| `entries` | array of object | the files, as [ { path, bytes } ] |
| `label` (optional) | string | the project name |

```js
await run( project, 'project.open', { entries: [] } );
```

## Types

`BonsaiError`, `Camera`, `Current`, `Engine`, `EngineOptions`, `ErrorCode`, `ErrorData`, `FalseOrigin`, `Federation`, `Group`, `Ids`, `Listener`, `LoadedModel`, `Logger`, `Measurement`, `MeasureReadout`, `ModelEntry`, `NamedBytes`, `ObjectRef`, `ObjectState`, `Pick`, `Project`, `ProjectData`, `Render`, `Saved`, `SignalName`, `Signals`, `SubscribeOptions`, `Transform`, `UndoHooks`, `Unit`, `Vec3`, `View`, `ViewerApi`, `ViewerCamera`, `ViewerPick`, `ViewerTransform`
