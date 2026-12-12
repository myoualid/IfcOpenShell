# model

Load, add, hide, place, group, export and remove models. Open and clear
a context.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### addGroup()

```ts
function addGroup(
   context, 
   name, 
   parentId?
): string;
```

A new group, at the top or in the group `parentId`. Returns its id.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `name` | `string` | `undefined` |
| `parentId?` | `string` | `''` |

#### Returns

`string`

#### Example

```ts
import { addGroup, createContext, createEngine, loadModel, setModelGroup } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

const building = addGroup( context, 'Building A' );
const floors = addGroup( context, 'Floors', building );   // a group in a group
setModelGroup( context, modelId, floors );
```

***

### addModel()

```ts
function addModel(
   context, 
   loaded, 
   options?
): string;
```

Adds a loaded model to the context: its entry in the federation (a new
one, or the entry `modelId` of an opening context), its record in
context.models. Returns the model id.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `loaded` | [`LoadedFiles`](#loadedfiles) | what loadIfc() or loadView() returned |
| `options?` | \{ `modelId?`: `string` \| `null`; \} | `modelId`: the id to give the model; a new one when not given |
| `options.modelId?` | `string` \| `null` | - |

#### Returns

`string`

#### Example

```ts
import { addModel, createContext, createEngine, fetchFile, loadIfc } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const loaded = await loadIfc( engine, await fetchFile( '/model.ifc' ) );
const modelId = addModel( context, loaded );     // the model is in context.federation.models
console.log( modelId );
```

***

### clearContext()

```ts
function clearContext(context): void;
```

Removes every model and starts an empty, untitled context.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`void`

#### Example

```ts
import { clearContext, createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

clearContext( context );   // no models, no views: a new context
```

***

### closeLiveFile()

```ts
function closeLiveFile(context, modelId): void;
```

Closes the live file of a model; the model stays drawn. The edits are not
lost: the model keeps the edited file as its .ifc.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |

#### Returns

`void`

#### Example

```ts
import { closeLiveFile, createContext, createEngine, liveFile, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
await openLiveFile( context, modelId );

closeLiveFile( context, modelId );               // frees its memory; the geometry stays
console.log( liveFile( context, modelId ) );     // null
```

***

### describeContext()

```ts
function describeContext(context): Promise<ContextDescription>;
```

What is loaded, in names and counts: each model with its schema, IfcProject
name and product classes, the views, the selection and the active element.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Promise`\<[`ContextDescription`](#contextdescription)\>

#### Example

```ts
import { createContext, createEngine, describeContext, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const { name, models, selected } = await describeContext( context );
console.log( name, models.length, 'models', selected, 'selected' );
```

***

### exportModel()

```ts
function exportModel(
   context, 
   modelId, 
   format
): Promise<File>;
```

One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |
| `format` | [`ExportFormat`](#exportformat) |

#### Returns

`Promise`\<`File`\>

#### Example

```ts
import { createContext, createEngine, download, exportModel, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

const file = await exportModel( context, modelId, 'ifc' );   // 'ifc', 'view' or 'zip'
download( file, file.name );
```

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

#### Example

```ts
import { createContext, createEngine, fetchFile, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const file = await fetchFile( '/files/model.ifc' );   // a File named model.ifc
await loadModel( context, file );
```

***

### listModels()

```ts
function listModels(context): ModelListRow[];
```

The loaded models.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

[`ModelListRow`](#modellistrow)[]

#### Example

```ts
import { createContext, createEngine, listModels, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

for ( const row of listModels( context ) ) console.log( row.name, row.visible ? 'shown' : 'hidden', row.live ? 'live' : '' );
```

***

### loadIfc()

```ts
function loadIfc(
   engine, 
   source, 
   options?
): Promise<LoadedFiles>;
```

Draws an .ifc. When `view` is given, the viewer draws that .ifcview. Else the
worker converts the geometry, and the viewer draws it as it comes. With no
viewer, loadIfc() only opens the live file.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `engine` | [`Engine`](engine.md#engine) | - |
| `source` | `Blob` & `object` | the .ifc File |
| `options?` | [`LoadIfcOptions`](#loadifcoptions) | `view`: an .ifcview of these bytes, drawn in place of a new conversion; `onProgress`: called from 0 to 1 |

#### Returns

`Promise`\<[`LoadedFiles`](#loadedfiles)\>

#### Example

```ts
import { addModel, createContext, createEngine, fetchFile, loadIfc } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// the steps of loadModel(), for a progress bar of your own
const loaded = await loadIfc( engine, await fetchFile( '/model.ifc' ), {
	onProgress: ( ratio ) => console.log( Math.round( ratio * 100 ), '%' ),
} );
const modelId = addModel( context, loaded );
```

***

### loadModel()

```ts
function loadModel(context, source): Promise<Opened>;
```

Loads a model or a context from a File or a URL: .ifc, .ifcview, .ifcfed
or .zip. A model is added; a context replaces what is there.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `source` | `string` \| `Blob` & `object` |

#### Returns

`Promise`\<[`Opened`](#opened)\>

#### Example

```ts
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// a URL, or a File: .ifc, .ifcview, .ifcfed or a context .zip
const opened = await loadModel( context, '/model.ifc' );
console.log( opened.name, opened.modelIds, opened.warnings );
```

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

#### Example

```ts
import { addModel, createContext, createEngine, fetchFile, loadView } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// an .ifcview draws at once: it has the geometry, not the IFC data
const loaded = await loadView( engine, await fetchFile( '/model.ifcview' ) );
addModel( context, loaded );
```

***

### newModel()

```ts
function newModel(context): Promise<{
  modelId: string;
  name: string;
}>;
```

Adds an empty IFC4 model (context, site, building, storey).

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Promise`\<\{
  `modelId`: `string`;
  `name`: `string`;
\}\>

#### Example

```ts
import { createContext, createEngine, newModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const { modelId, name } = await newModel( context );   // an empty IFC4 model: site, building, storey
console.log( modelId, name );
```

***

### openContext()

```ts
function openContext(
   context, 
   source, 
   options?
): Promise<Opened>;
```

Opens a context from the files of a dropped folder ([ { path, bytes } ]), a
zip, or an .ifcfed. It replaces the data and every model. The selection, the
views and the plugin data come back as they were saved.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `source` | [`FileEntry`](context.md#fileentry)[] \| `Blob` & `object` | a context .zip or .ifcfed File, or a list of files as { path, bytes } |
| `options?` | [`OpenOptions`](#openoptions) | `label`: the context name when the files have none |

#### Returns

`Promise`\<[`Opened`](#opened)\>

#### Example

```ts
import { createContext, createEngine, openContext, pickFile } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const file = await pickFile( '.zip,.ifcfed' );
if ( file ) {

	const opened = await openContext( context, file, { label: 'Site review' } );   // replaces all models
	console.log( opened.name, opened.warnings );

}
```

***

### openLiveFile()

```ts
function openLiveFile(context, modelId): Promise<boolean>;
```

Opens the live file of a model from its .ifc. Property sets, the spatial
tree, element assemblies and edits need the live file. Returns false when
IfcOpenShell cannot open the file; the `error` signal gives the reason.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |

#### Returns

`Promise`\<`boolean`\>

#### Example

```ts
import { createContext, createEngine, liveFile, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

if ( await openLiveFile( context, modelId ) ) console.log( liveFile( context, modelId )?.schema );
```

***

### readContextData()

```ts
function readContextData(source): Promise<ContextData>;
```

Reads the data of a saved context (a context .zip or an .ifcfed) and opens
no model: for example, to put the plugin data of the last visit on a model
that the page loads again.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `source` | [`FileEntry`](context.md#fileentry)[] \| `Blob` & `object` | a context .zip or .ifcfed File, or a list of files as { path, bytes } |

#### Returns

`Promise`\<[`ContextData`](context.md#contextdata)\>

#### Example

```ts
import { createContext, createEngine, loadModel, opfsStorage, readContextData, update } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( null );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );   // the file as it is on the server now

const copy = await opfsStorage( 'review' ).read();
if ( copy ) {

	const saved = await readContextData( copy );
	update( context, ( draft ) => {

		draft.plugins = saved.plugins;   // the plugin data of the last visit

	} );

}
```

***

### removeGroup()

```ts
function removeGroup(context, groupId): void;
```

Removes a group and the groups in it; their models belong to no group.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `groupId` | `string` |

#### Returns

`void`

#### Example

```ts
import { addGroup, createContext, removeGroup } from '@aeco-dev/bonsaiweb';

const context = createContext();
const groupId = addGroup( context, 'Old' );
removeGroup( context, groupId );   // its models then belong to no group
```

***

### removeModel()

```ts
function removeModel(context, modelId): Promise<void>;
```

Takes a model out of the context and the viewer, and closes its live file.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, removeModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

await removeModel( context, modelId );
console.log( context.federation.models.length );   // 0
```

***

### renameModel()

```ts
function renameModel(
   context, 
   modelId, 
   name
): void;
```

Renames a model in the federation. It is one undo step.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |
| `name` | `string` |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, renameModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

renameModel( context, modelId, 'Structure' );
```

***

### setGroupHidden()

```ts
function setGroupHidden(
   context, 
   groupId, 
   hidden?
): Promise<void>;
```

Hides a group and every model in it, or shows it with hidden false.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `groupId` | `string` | `undefined` |
| `hidden?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { addGroup, createContext, createEngine, loadModel, setGroupHidden, setModelGroup } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
const groupId = addGroup( context, 'Structure' );
setModelGroup( context, modelId, groupId );

await setGroupHidden( context, groupId );          // hides each model in the group
await setGroupHidden( context, groupId, false );
```

***

### setModelGroup()

```ts
function setModelGroup(
   context, 
   modelId, 
   groupId
): void;
```

Puts a model in a group; '' takes it out of any.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |
| `groupId` | `string` |

#### Returns

`void`

#### Example

```ts
import { addGroup, createContext, createEngine, loadModel, setModelGroup } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

setModelGroup( context, modelId, addGroup( context, 'Architecture' ) );
setModelGroup( context, modelId, '' );   // '' is the top level
```

***

### setModelHidden()

```ts
function setModelHidden(
   context, 
   modelId, 
   hidden?
): Promise<void>;
```

Hides a whole model, or shows it with hidden false.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `modelId` | `string` | `undefined` |
| `hidden?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, setModelHidden } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

await setModelHidden( context, modelId );          // hide
await setModelHidden( context, modelId, false );   // show
```

***

### setModelTransform()

```ts
function setModelTransform(
   context, 
   modelId, 
   transform
): Promise<void>;
```

Moves or rotates a model: it turns the model about `pivot`, then moves it so
that point `a` goes to point `b`. null puts the model back at the position in
its file.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |
| `transform` | `Partial`\<[`ViewerTransform`](engine.md#viewertransform)\> \| `null` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, setModelTransform } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

// turn 90 degrees about the origin, then move 10 m along x
await setModelTransform( context, modelId, { rotationDeg: [ 0, 0, 90 ], a: [ 0, 0, 0 ], b: [ 10, 0, 0 ] } );
await setModelTransform( context, modelId, null );   // back to where the file puts it
```

## Interfaces

### ContextDescription

What describeContext() gives: the context in names and counts.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-active"></a> `active` | \| \{ `guid`: `string`; `name`: `string` \| `null`; `type`: `string` \| `null`; \} \| `null` | - |
| <a id="property-dirty"></a> `dirty` | `boolean` | - |
| <a id="property-models"></a> `models` | [`ModelSummary`](#modelsummary)[] | - |
| <a id="property-name"></a> `name` | `string` | the name of the federation |
| <a id="property-selected"></a> `selected` | `number` | - |
| <a id="property-views"></a> `views` | `object`[] | - |

***

### LoadedFiles

A model the engine has loaded, before a context takes it (addModel).

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-file"></a> `file` | `File` \| `null` | the live IFC file, or null (an .ifcview alone, or a file ifcopenshell cannot open) |
| <a id="property-ifc"></a> `ifc` | [`NamedBytes`](engine.md#namedbytes) \| `null` | - |
| <a id="property-name-1"></a> `name` | `string` | the file name, .ifc or .ifcview |
| <a id="property-view"></a> `view` | [`NamedBytes`](engine.md#namedbytes) \| `null` | - |

***

### LoadIfcOptions

What loadIfc() takes besides the file.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-onprogress"></a> `onProgress?` | (`ratio`) => `void` | called as the viewer streams the geometry, from 0 to 1 |
| <a id="property-view-1"></a> `view?` | [`NamedBytes`](engine.md#namedbytes) \| `null` | an .ifcview made from these bytes, for example from a context or a cache. The viewer draws it and does not stream the geometry. |

***

### ModelListRow

One model as listModels() gives it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-edited"></a> `edited` | `boolean` | its IFC file was edited |
| <a id="property-ifc-1"></a> `ifc` | `boolean` | it has an .ifc: openLiveFile() can open its live file |
| <a id="property-live"></a> `live` | `boolean` | its live file is open |
| <a id="property-modelid"></a> `modelId` | `string` | - |
| <a id="property-name-2"></a> `name` | `string` | - |
| <a id="property-visible"></a> `visible` | `boolean` | false when the model is hidden in the context |

***

### ModelSummary

One model in names and counts: its schema, IfcProject name, and products by class.
null where its IFC file is not open.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-modelid-1"></a> `modelId` | `string` | - |
| <a id="property-name-3"></a> `name` | `string` | - |
| <a id="property-products"></a> `products` | `number` \| `null` | - |
| <a id="property-project"></a> `project` | `string` \| `null` | the Name of its IfcProject |
| <a id="property-schema"></a> `schema` | `string` \| `null` | - |
| <a id="property-types"></a> `types` | `Record`\<`string`, `number`\> \| `null` | - |

***

### Opened

What an open gives: the context name, the ids of the models it added, and the
warnings.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-modelids"></a> `modelIds` | `string`[] |
| <a id="property-name-4"></a> `name` | `string` |
| <a id="property-warnings"></a> `warnings` | `string`[] |

***

### OpenOptions

What openContext() takes besides the files.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-label"></a> `label?` | `string` | the context name when the files have none |

## Type Aliases

### ExportFormat

```ts
type ExportFormat = "ifc" | "view" | "zip";
```

What exportModel() writes: the IFC, the .ifcview, or both in a zip.
