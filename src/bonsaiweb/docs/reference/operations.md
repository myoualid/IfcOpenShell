# operations

The operations: the functions of the library as a user does them, with a
label, when each can run, and whether it is one undo step. The ribbon,
the panels and the plugins run them; a page can call the functions
directly instead.

Each operation is one export, named after its id: `object.setColor` is
`objectSetColor`. A bundler keeps only those a page uses.

```ts
import { objectSetColor, runOperation, viewFitAll } from '@aeco-dev/bonsaiweb/operations';

await runOperation( project, objectSetColor, { color: '#d04040' } );
await runOperation( project, viewFitAll );
```

Import it from `@aeco-dev/bonsaiweb/operations`.

## measure

### measureAddPoint

```ts
const measureAddPoint: Operation<{
  x: number;
  y: number;
}, MeasureReadout>;
```

Adds a measure point on the surface under a click, in canvas pixels.

***

### measureClear

```ts
const measureClear: Operation<void, MeasureReadout>;
```

Removes every measure point.

***

### measureUndoPoint

```ts
const measureUndoPoint: Operation<void, MeasureReadout>;
```

Removes the last measure point.

## model

### modelExport

```ts
const modelExport: Operation<{
  format: ExportFormat;
  modelId: string;
}, File>;
```

One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

***

### modelLoad

```ts
const modelLoad: Operation<{
  source: string | Blob & object;
}, Opened>;
```

Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there.

***

### modelNew

```ts
const modelNew: Operation<void, {
  modelId: string;
  name: string;
}>;
```

Adds an empty IFC4 model (project, site, building, storey) to the project.

***

### modelRemove

```ts
const modelRemove: Operation<{
  modelId: string;
}, void>;
```

Takes one model out of the project and the viewer, and closes its live file. Undo does not bring it back.

***

### modelRename

```ts
const modelRename: Operation<{
  modelId: string;
  name: string;
}, void>;
```

Gives one model the name that the project shows. The file name does not change.

***

### modelSetHidden

```ts
const modelSetHidden: Operation<{
  hidden?: boolean;
  modelId: string;
}, void>;
```

Hides or shows one whole model, and remembers it in the project.

***

### modelSetTransform

```ts
const modelSetTransform: Operation<{
  modelId: string;
  transform: Partial<ViewerTransform> | null;
}, void>;
```

Moves, rotates or re-pivots one model. With a null transform, the model goes back where its file puts it.

## object

### objectClearStyle

```ts
const objectClearStyle: Operation<void, void>;
```

Removes every colour set with `setColor`.

***

### objectHideAll

```ts
const objectHideAll: Operation<void, void>;
```

Hides every object.

***

### objectIsolate

```ts
const objectIsolate: Operation<
  | {
  ids?: Ids;
}
| undefined, void>;
```

Hides everything except these objects.

***

### objectReveal

```ts
const objectReveal: Operation<{
  guid: string;
}, void>;
```

Shows, selects and frames the element with this GlobalId.

***

### objectSelect

```ts
const objectSelect: Operation<{
  ids: Ids;
  mode?: SelectMode;
}, void>;
```

Changes the selection: set replaces it (an empty list clears it), add adds, remove takes out.

***

### objectSelectAll

```ts
const objectSelectAll: Operation<
  | {
  on?: boolean;
}
| undefined, void>;
```

Selects every object, or with `on: false` clears the selection.

***

### objectSelectByClass

```ts
const objectSelectByClass: Operation<{
  ifcClass: string;
}, {
  class: string;
  matched: number;
  selected: number;
}>;
```

Selects every element of one IFC class, such as IfcWindow, in the live files.

***

### objectSetActive

```ts
const objectSetActive: Operation<{
  pick: Pick;
}, void>;
```

Makes an object the active one, as a click does: panels such as Properties follow it. The selection does not change.

***

### objectSetColor

```ts
const objectSetColor: Operation<{
  color: string;
  ids?: Ids;
}, void>;
```

Paints objects with one colour, and remembers it in the project.

***

### objectSetHidden

```ts
const objectSetHidden: Operation<{
  hidden?: boolean;
  ids?: Ids;
}, void>;
```

Hides or shows objects, and remembers it in the project.

***

### objectShowAll

```ts
const objectShowAll: Operation<void, void>;
```

Makes every object visible again. Models hidden in the project stay hidden.

## Other

### Operation

A function of the library as a user does it.

#### Type Parameters

| Type Parameter | Default type | Description |
| ------ | ------ | ------ |
| <a id="type-parameter-a"></a> `A` | `void` | what `run` takes after the project; `void` when nothing |
| <a id="type-parameter-r"></a> `R` | `unknown` | what `run` gives back |

#### Properties

| Property | Modifier | Type | Description |
| ------ | ------ | ------ | ------ |
| <a id="property-id"></a> `id` | `readonly` | `string` | `domain.verb` in camelCase: it names the operation in an error |
| <a id="property-label"></a> `label` | `readonly` | `string` | the text of its button, and the name of its undo step |
| <a id="property-undoable"></a> `undoable` | `readonly` | `boolean` | a run is one undo step, when undo is attached |

#### Methods

##### available()

```ts
available(project): string | true;
```

true when it can run now, or the reason it cannot

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

###### Returns

`string` \| `true`

##### run()

```ts
run(project, args): R | Promise<R>;
```

does the work; `args` are those runOperation() was given

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `args` | `A` |

###### Returns

`R` \| `Promise`\<`R`\>

***

### OperationSpec

```ts
type OperationSpec<A, R> = Pick<Operation<A, R>, "id" | "label" | "run"> & Partial<Pick<Operation<A, R>, "undoable" | "available">>;
```

What [defineOperation](#defineoperation) takes: `undoable` and `available` are optional.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a-1"></a> `A` |
| <a id="type-parameter-r-1"></a> `R` |

***

### RunArgs

```ts
type RunArgs<A> = undefined extends A ? [args?: A] : [args: A];
```

The arguments of a run: none when the operation takes none, or when they are all optional.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a-2"></a> `A` |

***

### defineOperation()

```ts
function defineOperation<A, R>(spec): Operation<A, R>;
```

Makes an operation.

```ts
export const setRating = defineOperation( {
    id: 'fire.setRating',
    label: 'Set Fire Rating',
    undoable: true,
    available: ( project ) => ( project.current.active ? true : 'select a wall' ),
    run: ( project, { rating }: { rating: string } ) => writeRating( project, rating ),
} );
await runOperation( project, setRating, { rating: 'REI60' } );
```

#### Type Parameters

| Type Parameter | Default type |
| ------ | ------ |
| <a id="type-parameter-a-3"></a> `A` | `void` |
| <a id="type-parameter-r-2"></a> `R` | `unknown` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `spec` | [`OperationSpec`](#operationspec)\<`A`, `R`\> |

#### Returns

[`Operation`](#operation)\<`A`, `R`\>

***

### needsEngine()

```ts
function needsEngine(project): string | true;
```

`available` for an operation that needs an engine, with or without a viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`string` \| `true`

***

### needsViewer()

```ts
function needsViewer(project): string | true;
```

`available` for an operation that needs the viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`string` \| `true`

***

### runOperation()

```ts
function runOperation<A, R>(
   project, 
   operation, 
   ...__namedParameters
): Promise<R>;
```

Runs an operation: asks whether it can run, and runs it. An undoable one
is one undo step when undo is attached.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a-4"></a> `A` |
| <a id="type-parameter-r-3"></a> `R` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `operation` | [`Operation`](#operation)\<`A`, `R`\> |
| ...`__namedParameters` | [`RunArgs`](#runargs)\<`A`\> |

#### Returns

`Promise`\<`R`\>

#### Throws

a `BonsaiError`: `NOT_ALLOWED` with the reason when it cannot run
now, or what the operation threw, with the operation's id

## pointer

### pointerSet

```ts
const pointerSet: Operation<{
  mode: PointerMode;
}, MeasureReadout>;
```

Chooses what a click does: select, fly, measure a length, or the volume of the selection.

## preferences

### preferencesSet

```ts
const preferencesSet: Operation<Preferences, {
  navPreset: string | null;
  snapshot: {
     size: string;
     transparent: boolean;
  };
}>;
```

Changes the preferences. Only the keys given change.

## project

### projectClear

```ts
const projectClear: Operation<void, void>;
```

Removes every model and starts an empty, untitled project. Forgets the undo history.

***

### projectOpen

```ts
const projectOpen: Operation<{
  entries: FileEntry[];
  label?: string;
}, Opened>;
```

Opens a project (.ifcfed) from the files of a dropped folder or an archive. Replaces what is there.

## scene

### sceneSetBackground

```ts
const sceneSetBackground: Operation<Background, {
  background: string | null;
  fog: Record<string, unknown> | null;
}>;
```

Sets the background and the fog; the fog changes only the keys given.

***

### sceneSetGeoreference

```ts
const sceneSetGeoreference: Operation<Partial<FalseOrigin>, void>;
```

Moves the false origin that large coordinates are drawn relative to.

***

### sceneSetUnits

```ts
const sceneSetUnits: Operation<Partial<Unit>, void>;
```

Sets the length unit of the federation.

## view

### viewFitAll

```ts
const viewFitAll: Operation<void, void>;
```

Moves the camera to fit every model.

***

### viewFitSelection

```ts
const viewFitSelection: Operation<void, void>;
```

Moves the camera to fit the selection.

***

### viewLookFrom

```ts
const viewLookFrom: Operation<{
  side: Side;
}, void>;
```

Looks at the models from one side.

***

### viewSetCamera

```ts
const viewSetCamera: Operation<CameraChange, void>;
```

Moves the camera, or switches it between perspective and orthographic. Only the keys given change.

***

### viewSetClipping

```ts
const viewSetClipping: Operation<Clipping, void>;
```

Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.

***

### viewSetOverlay

```ts
const viewSetOverlay: Operation<Overlays, void>;
```

Shows or hides what the viewport draws over the models. Only the keys given change.

***

### viewSetShading

```ts
const viewSetShading: Operation<Shading, void>;
```

Chooses how surfaces are drawn and changes their settings. The project keeps all but x-ray.

***

### viewSnapshot

```ts
const viewSnapshot: Operation<SnapshotOptions | undefined, Blob>;
```

Renders the view offscreen and gives the image. Without options, the size and background of the preferences.

## viewpoint

### viewpointRemove

```ts
const viewpointRemove: Operation<{
  id: string;
}, void>;
```

Forgets a named view.

***

### viewpointRestore

```ts
const viewpointRestore: Operation<{
  id: string;
}, void>;
```

Moves the camera to a named view, or to the home view with `home`.

***

### viewpointSave

```ts
const viewpointSave: Operation<
  | {
  name?: string;
}
| undefined, View>;
```

Remembers the camera as a named view in the project.

***

### viewpointSetHome

```ts
const viewpointSetHome: Operation<void, void>;
```

Makes the camera the home view of the project, the one it opens with.
