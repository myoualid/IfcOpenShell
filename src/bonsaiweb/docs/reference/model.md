# `model`

Load, create, list and place the models of the project.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`model.export`](#modelexport) | Export Model |
| [`model.list`](#modellist) | List Models |
| [`model.load`](#modelload) | Load Model |
| [`model.loadSample`](#modelloadsample) | Load Sample |
| [`model.new`](#modelnew) | New Model |
| [`model.setHidden`](#modelsethidden) | Hide Model |
| [`model.setTransform`](#modelsettransform) | Set Model Transform |

## `model.export`

Export Model (action). One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

| Argument | Type | |
| --- | --- | --- |
| `modelId` | string | the model id, as model.list gives it |
| `format` | one of `ifc`, `view`, `zip` | which file |

Returns `File`: the .ifc, the .ifcview or the zip.

```js
await bonsai.ops.run( 'model.export', { modelId: 'modelId', format: "ifc" } );
```

## `model.list`

List Models (query). The loaded models: { modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open.

Returns `Array<{ modelId: string, name: string, visible: boolean, live: boolean, edited: boolean }>`: one entry per loaded model.

```js
await bonsai.ops.run( 'model.list' );
```

## `model.load`

Load Model (action). Load a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added to the scene; a project replaces it. Resolves when it is drawn.

| Argument | Type | |
| --- | --- | --- |
| `source` | file | a File, or an http(s) URL or a path that the page can fetch |

Returns `Opened`: the ids of the models added.

```js
await bonsai.ops.run( 'model.load', { source: file } );
```

## `model.loadSample`

Load Sample (action). Load the sample model, a small house with a window and a wall.

Returns `Opened`: the id of the model added.

```js
await bonsai.ops.run( 'model.loadSample' );
```

## `model.new`

New Model (action). Add an empty IFC4 model (project, site, building, storey) to the project.

Returns `{ modelId: string, name: string }`: the new model.

```js
await bonsai.ops.run( 'model.new' );
```

## `model.setHidden`

Hide Model (action, undoable). Hide or show one whole model, and remember it in the project.

| Argument | Type | |
| --- | --- | --- |
| `modelId` | string | the model id, as model.list gives it |
| `hidden` (optional) | boolean | true hides the model, false shows it |

```js
await bonsai.ops.run( 'model.setHidden', { modelId: 'modelId' } );
```

## `model.setTransform`

Set Model Transform (action, undoable). Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b. Without a transform, the model goes back where its file puts it.

| Argument | Type | |
| --- | --- | --- |
| `modelId` | string | the model id, as model.list gives it |
| `transform` (optional) | object { aFrame, a, b, rotationDeg, pivot } | The placement of the model. null puts it back where its file puts it. |

```js
await bonsai.ops.run( 'model.setTransform', { modelId: 'modelId' } );
```
