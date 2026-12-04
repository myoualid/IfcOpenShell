<!-- This file was generated with the assistance of an AI coding tool. -->

# `model`

Load, create, list and place the models; open and clear a project.

```js
import { … } from '@aeco-dev/bonsaiweb';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addGroup`](#addgroup) | A new group, at the top or in the group `parentId`. |
| [`addModel`](#addmodel) | Adds a loaded model to the project: its entry in the federation (a new one, or the entry `modelId` of an opening project), its record in project.current.models. |
| [`clearProject`](#clearproject) | Removes every model and starts an empty, untitled project. |
| [`describeProject`](#describeproject) | What is loaded, in names and counts: each model with its schema, project name and product classes, the views, the selection and the active element. |
| [`exportModel`](#exportmodel) | One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip. |
| [`fetchFile`](#fetchfile) | Fetches a URL as a File. |
| [`listModels`](#listmodels) | The loaded models. |
| [`loadIfc`](#loadifc) | Draws an .ifc and opens its live file. |
| [`loadModel`](#loadmodel) | Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. |
| [`loadView`](#loadview) | Draws an .ifcview. |
| [`newModel`](#newmodel) | Adds an empty IFC4 model (project, site, building, storey). |
| [`openProject`](#openproject) | Opens a project: the files of a dropped folder as [ { path, bytes } ], a zip, or an .ifcfed. |
| [`openZip`](#openzip) | Opens a zip: a project when it holds an .ifcfed, which replaces what is there; else one model, an .ifc with the .ifcview beside it or an .ifcview alone, which is added as a model is. |
| [`removeGroup`](#removegroup) | Removes a group and the groups in it; their models belong to no group. |
| [`removeModel`](#removemodel) | Takes a model out of the project and the viewer, and closes its live file. |
| [`renameModel`](#renamemodel) |  |
| [`setGroupHidden`](#setgrouphidden) | Hides a group and every model in it, or shows it with hidden false. |
| [`setModelGroup`](#setmodelgroup) | Puts a model in a group; '' takes it out of any. |
| [`setModelHidden`](#setmodelhidden) | Hides a whole model, or shows it with hidden false. |
| [`setModelTransform`](#setmodeltransform) | Moves, rotates or re-pivots a model: rotate about pivot, then slide so point a lands on b. |
| [`sidecarName`](#sidecarname) |  |

### `addGroup`

```ts
addGroup(project: Project, name: string, parentId?: string): string
```

A new group, at the top or in the group `parentId`. Returns its id.

### `addModel`

```ts
addModel(project: Project, loaded: LoadedFiles, { modelId }?: { modelId?: string | null | undefined; }): string
```

Adds a loaded model to the project: its entry in the federation (a new one, or the entry `modelId` of an opening project), its record in project.current.models. Returns the model id.

### `clearProject`

```ts
clearProject(project: Project): void
```

Removes every model and starts an empty, untitled project.

### `describeProject`

```ts
describeProject(project: Project): Promise<ProjectDescription>
```

What is loaded, in names and counts: each model with its schema, project name and product classes, the views, the selection and the active element.

### `exportModel`

```ts
exportModel(project: Project, modelId: string, format: ExportFormat): Promise<File>
```

One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

### `fetchFile`

```ts
fetchFile(url: string, name?: string | undefined): Promise<File>
```

Fetches a URL as a File.

### `listModels`

```ts
listModels(project: Project): ModelListRow[]
```

The loaded models.

### `loadIfc`

```ts
loadIfc(engine: Engine, source: Blob & { name: string; }, { view: given, onProgress }?: LoadIfcOptions): Promise<LoadedFiles>
```

Draws an .ifc and opens its live file. The viewer draws the .ifcview given, or streams the geometry from the worker. With no viewer, the live file only.

### `loadModel`

```ts
loadModel(project: Project, source: string | (Blob & { name: string; })): Promise<Opened>
```

Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there.

### `loadView`

```ts
loadView(engine: Engine, source: Blob & { name: string; }): Promise<LoadedFiles>
```

Draws an .ifcview. It has no live file.

### `newModel`

```ts
newModel(project: Project): Promise<{ modelId: string; name: string; }>
```

Adds an empty IFC4 model (project, site, building, storey).

### `openProject`

```ts
openProject(project: Project, source: FileEntry[] | (Blob & { name: string; }), { label }?: OpenOptions): Promise<Opened>
```

Opens a project: the files of a dropped folder as [ { path, bytes } ], a zip, or an .ifcfed. Replaces the saved branch and every model.

### `openZip`

```ts
openZip(project: Project, file: Blob & { name: string; }): Promise<Opened>
```

Opens a zip: a project when it holds an .ifcfed, which replaces what is there; else one model, an .ifc with the .ifcview beside it or an .ifcview alone, which is added as a model is. "Export model" writes such a zip.

### `removeGroup`

```ts
removeGroup(project: Project, groupId: string): void
```

Removes a group and the groups in it; their models belong to no group.

### `removeModel`

```ts
removeModel(project: Project, modelId: string): Promise<void>
```

Takes a model out of the project and the viewer, and closes its live file.

### `renameModel`

```ts
renameModel(project: Project, modelId: string, name: string): void
```

### `setGroupHidden`

```ts
setGroupHidden(project: Project, groupId: string, hidden?: boolean): Promise<void>
```

Hides a group and every model in it, or shows it with hidden false.

### `setModelGroup`

```ts
setModelGroup(project: Project, modelId: string, groupId: string): void
```

Puts a model in a group; '' takes it out of any.

### `setModelHidden`

```ts
setModelHidden(project: Project, modelId: string, hidden?: boolean): Promise<void>
```

Hides a whole model, or shows it with hidden false.

### `setModelTransform`

```ts
setModelTransform(project: Project, modelId: string, transform: Partial<ViewerTransform> | null): Promise<void>
```

Moves, rotates or re-pivots a model: rotate about pivot, then slide so point a lands on b. null puts it back where its file puts it.

### `sidecarName`

```ts
sidecarName(ifcName: string): string
```

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`project.clear`](#projectclear) | New Project |
| [`project.describe`](#projectdescribe) | Describe Project |
| [`project.open`](#projectopen) | Open Project Files |
| [`model.export`](#modelexport) | Export Model |
| [`model.list`](#modellist) | List Models |
| [`model.load`](#modelload) | Load Model |
| [`model.loadSample`](#modelloadsample) | Load Sample |
| [`model.new`](#modelnew) | New Model |
| [`model.setHidden`](#modelsethidden) | Hide Model |
| [`model.setTransform`](#modelsettransform) | Set Model Transform |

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

### `model.export`

Export Model (action). One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

| Argument | Type | |
| --- | --- | --- |
| `modelId` | string | the model id, as model.list gives it |
| `format` | one of `ifc`, `view`, `zip` | which file |

```js
await run( project, 'model.export', { modelId: 'modelId', format: "ifc" } );
```

### `model.list`

List Models (query). The loaded models: { modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open.

```js
await run( project, 'model.list' );
```

### `model.load`

Load Model (action). Load a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there.

| Argument | Type | |
| --- | --- | --- |
| `source` | file | a File, or a URL the page can fetch |

```js
await run( project, 'model.load', { source: file } );
```

### `model.loadSample`

Load Sample (action). Load the sample model, a small house with a window and a wall.

```js
await run( project, 'model.loadSample' );
```

### `model.new`

New Model (action). Add an empty IFC4 model (project, site, building, storey) to the project.

```js
await run( project, 'model.new' );
```

### `model.setHidden`

Hide Model (action, undoable). Hide or show one whole model, and remember it in the project.

| Argument | Type | |
| --- | --- | --- |
| `modelId` | string | the model id, as model.list gives it |
| `hidden` (optional) | boolean | true hides the model, false shows it Default `true`. |

```js
await run( project, 'model.setHidden', { modelId: 'modelId' } );
```

### `model.setTransform`

Set Model Transform (action, undoable). Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b. Without a transform, the model goes back where its file puts it.

| Argument | Type | |
| --- | --- | --- |
| `modelId` | string | the model id, as model.list gives it |
| `transform` (optional) | object { aFrame, a, b, rotationDeg, pivot } | the placement of the model; without it, the model goes back where its file puts it |

```js
await run( project, 'model.setTransform', { modelId: 'modelId' } );
```

## Types

`ExportFormat`, `LoadedFiles`, `LoadIfcOptions`, `ModelListRow`, `ModelSummary`, `Opened`, `OpenOptions`, `ProjectDescription`
