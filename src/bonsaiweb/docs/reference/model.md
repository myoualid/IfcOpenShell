# model

The model domain: load models and projects, and manage the models of a
project.

Import it from `@aeco-dev/bonsaiweb`.

## Interfaces

### LoadedFiles

A model the engine has loaded, before a project takes it (addModel).

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-file"></a> `file` | `File` \| `null` | the live IFC file, or null (an .ifcview alone, or a file ifcopenshell cannot open) |
| <a id="property-ifc"></a> `ifc` | [`NamedBytes`](engine.md#namedbytes) \| `null` | - |
| <a id="property-name"></a> `name` | `string` | the file name, .ifc or .ifcview |
| <a id="property-view"></a> `view` | [`NamedBytes`](engine.md#namedbytes) \| `null` | - |

***

### LoadIfcOptions

What loadIfc() takes besides the file.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-onprogress"></a> `onProgress?` | (`ratio`) => `void` | called as the viewer streams the geometry, from 0 to 1 |
| <a id="property-view-1"></a> `view?` | [`NamedBytes`](engine.md#namedbytes) \| `null` | an .ifcview of these bytes (a project's, a cache's): drawn in place of a stream |

***

### ModelListRow

One model as listModels() gives it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-edited"></a> `edited` | `boolean` | its IFC file was edited |
| <a id="property-live"></a> `live` | `boolean` | its IFC file is open |
| <a id="property-modelid"></a> `modelId` | `string` | - |
| <a id="property-name-1"></a> `name` | `string` | - |
| <a id="property-visible"></a> `visible` | `boolean` | the project setting |

***

### ModelSummary

One model in names and counts: its schema, IFC project, and products by class.
null where its IFC file is not open.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-modelid-1"></a> `modelId` | `string` |
| <a id="property-name-2"></a> `name` | `string` |
| <a id="property-products"></a> `products` | `number` \| `null` |
| <a id="property-project"></a> `project` | `string` \| `null` |
| <a id="property-schema"></a> `schema` | `string` \| `null` |
| <a id="property-types"></a> `types` | `Record`\<`string`, `number`\> \| `null` |

***

### Opened

What an open gives.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-modelids"></a> `modelIds` | `string`[] |
| <a id="property-name-3"></a> `name` | `string` |
| <a id="property-warnings"></a> `warnings` | `string`[] |

***

### OpenOptions

What openProject() takes besides the files.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-label"></a> `label?` | `string` | the project name when the files have none |

***

### ProjectDescription

What describeProject() gives: the project in names and counts.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-active"></a> `active` | \| \{ `guid`: `string`; `name`: `string` \| `null`; `type`: `string` \| `null`; \} \| `null` |
| <a id="property-dirty"></a> `dirty` | `boolean` |
| <a id="property-models"></a> `models` | [`ModelSummary`](#modelsummary)[] |
| <a id="property-project-1"></a> `project` | `string` |
| <a id="property-selected"></a> `selected` | `number` |
| <a id="property-views"></a> `views` | `object`[] |

## Type Aliases

### ExportFormat

```ts
type ExportFormat = "ifc" | "view" | "zip";
```

What exportModel() writes: the IFC, the .ifcview, or both in a zip.

## Functions

### addGroup()

```ts
function addGroup(
   project, 
   name, 
   parentId?
): string;
```

A new group, at the top or in the group `parentId`. Returns its id.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `name` | `string` | `undefined` |
| `parentId?` | `string` | `''` |

#### Returns

`string`

***

### addModel()

```ts
function addModel(
   project, 
   loaded, 
   __namedParameters?
): string;
```

Adds a loaded model to the project: its entry in the federation (a new
one, or the entry `modelId` of an opening project), its record in
project.current.models. Returns the model id.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `loaded` | [`LoadedFiles`](#loadedfiles) |
| `__namedParameters?` | \{ `modelId?`: `string` \| `null`; \} |
| `__namedParameters.modelId?` | `string` \| `null` |

#### Returns

`string`

***

### clearProject()

```ts
function clearProject(project): void;
```

Removes every model and starts an empty, untitled project.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`void`

***

### describeProject()

```ts
function describeProject(project): Promise<ProjectDescription>;
```

What is loaded, in names and counts: each model with its schema, project
name and product classes, the views, the selection and the active element.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`Promise`\<[`ProjectDescription`](#projectdescription)\>

***

### exportModel()

```ts
function exportModel(
   project, 
   modelId, 
   format
): Promise<File>;
```

One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |
| `format` | [`ExportFormat`](#exportformat) |

#### Returns

`Promise`\<`File`\>

***

### fetchFile()

```ts
function fetchFile(url, name?): Promise<File>;
```

Fetches a URL as a File.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `url` | `string` |
| `name?` | `string` |

#### Returns

`Promise`\<`File`\>

***

### listModels()

```ts
function listModels(project): ModelListRow[];
```

The loaded models.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

[`ModelListRow`](#modellistrow)[]

***

### loadIfc()

```ts
function loadIfc(
   engine, 
   source, 
   __namedParameters?
): Promise<LoadedFiles>;
```

Draws an .ifc and opens its live file. The viewer draws the .ifcview given,
or streams the geometry from the worker. With no viewer, the live file only.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `engine` | [`Engine`](engine.md#engine) |
| `source` | `Blob` & `object` |
| `__namedParameters?` | [`LoadIfcOptions`](#loadifcoptions) |

#### Returns

`Promise`\<[`LoadedFiles`](#loadedfiles)\>

***

### loadModel()

```ts
function loadModel(project, source): Promise<Opened>;
```

Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed
or .zip. A model is added; a project replaces what is there.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `source` | `string` \| `Blob` & `object` |

#### Returns

`Promise`\<[`Opened`](#opened)\>

***

### loadView()

```ts
function loadView(engine, source): Promise<LoadedFiles>;
```

Draws an .ifcview. It has no live file.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `engine` | [`Engine`](engine.md#engine) |
| `source` | `Blob` & `object` |

#### Returns

`Promise`\<[`LoadedFiles`](#loadedfiles)\>

***

### newModel()

```ts
function newModel(project): Promise<{
  modelId: string;
  name: string;
}>;
```

Adds an empty IFC4 model (project, site, building, storey).

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`Promise`\<\{
  `modelId`: `string`;
  `name`: `string`;
\}\>

***

### openProject()

```ts
function openProject(
   project, 
   source, 
   __namedParameters?
): Promise<Opened>;
```

Opens a project: the files of a dropped folder as [ { path, bytes } ], a
zip, or an .ifcfed. Replaces the saved branch and every model.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `source` | [`FileEntry`](project.md#fileentry)[] \| `Blob` & `object` |
| `__namedParameters?` | [`OpenOptions`](#openoptions) |

#### Returns

`Promise`\<[`Opened`](#opened)\>

***

### removeGroup()

```ts
function removeGroup(project, groupId): void;
```

Removes a group and the groups in it; their models belong to no group.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `groupId` | `string` |

#### Returns

`void`

***

### removeModel()

```ts
function removeModel(project, modelId): Promise<void>;
```

Takes a model out of the project and the viewer, and closes its live file.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |

#### Returns

`Promise`\<`void`\>

***

### renameModel()

```ts
function renameModel(
   project, 
   modelId, 
   name
): void;
```

Renames a model in the federation. One revision.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |
| `name` | `string` |

#### Returns

`void`

***

### setGroupHidden()

```ts
function setGroupHidden(
   project, 
   groupId, 
   hidden?
): Promise<void>;
```

Hides a group and every model in it, or shows it with hidden false.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `groupId` | `string` | `undefined` |
| `hidden?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

***

### setModelGroup()

```ts
function setModelGroup(
   project, 
   modelId, 
   groupId
): void;
```

Puts a model in a group; '' takes it out of any.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |
| `groupId` | `string` |

#### Returns

`void`

***

### setModelHidden()

```ts
function setModelHidden(
   project, 
   modelId, 
   hidden?
): Promise<void>;
```

Hides a whole model, or shows it with hidden false.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `modelId` | `string` | `undefined` |
| `hidden?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

***

### setModelTransform()

```ts
function setModelTransform(
   project, 
   modelId, 
   transform
): Promise<void>;
```

Moves, rotates or re-pivots a model: rotate about pivot, then slide so
point a lands on b. null puts it back where its file puts it.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |
| `transform` | `Partial`\<[`ViewerTransform`](engine.md#viewertransform)\> \| `null` |

#### Returns

`Promise`\<`void`\>
