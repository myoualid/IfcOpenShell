# engine

The engine: the resources of a page that are not data.

Import it from `@aeco-dev/bonsaiweb`.

## Interfaces

### Engine

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-alive"></a> `alive` | `boolean` | false once destroyEngine() ran |
| <a id="property-attach"></a> `attach` | (`project`) => `void` | createProject( engine ) calls it: the viewer follows that project |
| <a id="property-boxserial"></a> `boxSerial` | `number` | - |
| <a id="property-cleanups"></a> `cleanups` | (() => `void`)[] | what destroyEngine() and the next attach undo |
| <a id="property-container"></a> `container` | `HTMLElement` \| `null` | where the viewer draws, or null for a headless engine |
| <a id="property-createworker"></a> `createWorker` | () => [`WorkerLike`](#workerlike) | - |
| <a id="property-disposeviewer"></a> `disposeViewer` | (() => `void`) \| `null` | - |
| <a id="property-early"></a> `early` | `Set`\<`number`\> | sources drawn before they had a model (trackModel adopts them) |
| <a id="property-jobs"></a> `jobs` | `Map`\<`number`, [`Job`](#job)\> | - |
| <a id="property-lastjob"></a> `lastJob` | `number` | - |
| <a id="property-models"></a> `models` | `Map`\<`string`, [`EngineModel`](#enginemodel)\> | per model id |
| <a id="property-pickserial"></a> `pickSerial` | `number` | a slower lookup of an earlier click does not publish after a later one |
| <a id="property-project"></a> `project` | [`Project`](project.md#project) \| `null` | the project the viewer draws, or null |
| <a id="property-queue"></a> `queue` | `Promise`\<`void`\> | the viewer changes in order: each change of the project waits for the one before |
| <a id="property-spawning"></a> `spawning` | `Promise`\<[`WorkerLike`](#workerlike)\> \| `null` | - |
| <a id="property-viewcache"></a> `viewCache` | [`ViewCache`](#viewcache) \| `null` | - |
| <a id="property-viewer"></a> `viewer` | [`ViewerApi`](#viewerapi) \| `null` | - |
| <a id="property-waiters"></a> `waiters` | `Set`\<(`sourceId`) => `void`\> | run when a source is drawn (drawn()) |
| <a id="property-worker"></a> `worker` | [`WorkerLike`](#workerlike) \| `null` | the convert worker and its jobs |

***

### EngineModel

What the engine holds for one model of the project.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-file"></a> `file` | `File` \| `null` | the live ifcopenshell file, or null (an .ifcview alone) |
| <a id="property-ifc"></a> `ifc` | [`NamedBytes`](#namedbytes) \| `null` | the .ifc bytes as loaded, or null |
| <a id="property-modelid"></a> `modelId` | `string` | - |
| <a id="property-sourceid"></a> `sourceId` | `number` \| `null` | the viewer's handle, or null for a model the viewer does not draw |
| <a id="property-view"></a> `view` | [`NamedBytes`](#namedbytes) \| `null` | the .ifcview bytes, or null |

***

### EngineOptions

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-createworker-1"></a> `createWorker?` | () => [`WorkerLike`](#workerlike) | makes the convert worker (the tests give a fake one) |
| <a id="property-viewcache-1"></a> `viewCache?` | [`ViewCache`](#viewcache) | where loadIfc finds and keeps the .ifcview of each IFC |
| <a id="property-viewerapi"></a> `viewerApi?` | [`ViewerApi`](#viewerapi) | an object with the IfcViewer methods, used in place of it (the tests) |

***

### Job

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-onprogress"></a> `onProgress?` | (`ratio`) => `void` |
| <a id="property-onshapes"></a> `onShapes?` | (`shapes`) => `void` |
| <a id="property-reject"></a> `reject` | (`error`) => `void` |
| <a id="property-resolve"></a> `resolve` | (`data`) => `void` |
| <a id="property-worker-1"></a> `worker` | [`WorkerLike`](#workerlike) |

***

### MeasureSegment

A measure line, its label at its middle.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-a"></a> `a` | [`Vec3`](project.md#vec3) |
| <a id="property-b"></a> `b` | [`Vec3`](project.md#vec3) |
| <a id="property-color"></a> `color` | `string` |
| <a id="property-dashed"></a> `dashed` | `boolean` |
| <a id="property-label"></a> `label` | `string` |

***

### NamedBytes

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-data"></a> `data` | `Uint8Array` |
| <a id="property-name"></a> `name` | `string` |

***

### ObjectRow

One element row of the viewer's element table.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-guid"></a> `guid` | `string` |
| <a id="property-name-1"></a> `name?` | `string` |
| <a id="property-objectid"></a> `objectId` | `number` |
| <a id="property-sourceid-1"></a> `sourceId` | `number` |
| <a id="property-type"></a> `type?` | `string` |

***

### SurfaceHit

A surface under a canvas point.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-normal"></a> `normal` | [`Vec3`](project.md#vec3) |
| <a id="property-objectid-1"></a> `objectId` | `number` |
| <a id="property-point"></a> `point` | [`Vec3`](project.md#vec3) |

***

### ViewCache

The .ifcview of IFC bytes, kept from one open to the next, as the desktop
viewer keeps <stem>.ifcview beside an IFC. storage/ gives one.

#### Methods

##### get()

```ts
get(ifc): Promise<NamedBytes | null>;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ifc` | `Uint8Array` |

###### Returns

`Promise`\<[`NamedBytes`](#namedbytes) \| `null`\>

##### put()

```ts
put(ifc, view): Promise<void>;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ifc` | `Uint8Array` |
| `view` | [`NamedBytes`](#namedbytes) |

###### Returns

`Promise`\<`void`\>

***

### ViewerApi

#### Extended by

- [`FakeViewer`](testing.md#fakeviewer)

#### Methods

##### addFile()

```ts
addFile(file, options?): Promise<number>;
```

models

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `options?` | \{ `replace?`: `boolean`; \} |
| `options.replace?` | `boolean` |

###### Returns

`Promise`\<`number`\>

##### addToSelection()

```ts
addToSelection(ids): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | (`string` \| `number`)[] |

###### Returns

`void`

##### clearAssemblies()

```ts
clearAssemblies(sourceId?): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId?` | `number` |

###### Returns

`void`

##### clearFalseOrigin()

```ts
clearFalseOrigin(): void;
```

###### Returns

`void`

##### clearModelTransform()

```ts
clearModelTransform(sourceId): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId` | `number` |

###### Returns

`void`

##### clearScene()

```ts
clearScene(): void;
```

###### Returns

`void`

##### clearSection()

```ts
clearSection(): void;
```

###### Returns

`void`

##### clearSelection()

```ts
clearSelection(): void;
```

###### Returns

`void`

##### destroy()

```ts
destroy(): void;
```

lifecycle and events

###### Returns

`void`

##### flyActive()

```ts
flyActive(): boolean;
```

###### Returns

`boolean`

##### fog()

```ts
fog(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

##### fogVisible()

```ts
fogVisible(): boolean;
```

###### Returns

`boolean`

##### frameSelection()

```ts
frameSelection(): void;
```

###### Returns

`void`

##### getActiveObject()

```ts
getActiveObject(): number;
```

###### Returns

`number`

##### getAmbientOcclusion()

```ts
getAmbientOcclusion(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

##### getCamera()

```ts
getCamera(): ViewerCamera;
```

camera

###### Returns

[`ViewerCamera`](#viewercamera)

##### getEdges()

```ts
getEdges(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

##### getFalseOrigin()

```ts
getFalseOrigin(): FalseOrigin & object | null;
```

the false origin, with the unit of its numbers and whether it was set rather than guessed

###### Returns

[`FalseOrigin`](project.md#falseorigin) & `object` \| `null`

##### getHidden()

```ts
getHidden(): number[];
```

###### Returns

`number`[]

##### getModelGeoref()

```ts
getModelGeoref(sourceId): unknown;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId` | `number` |

###### Returns

`unknown`

##### getObjects()

```ts
getObjects(): Promise<ObjectRow[]>;
```

objects

###### Returns

`Promise`\<[`ObjectRow`](#objectrow)[]\>

##### getSectionPlanes()

```ts
getSectionPlanes(): unknown;
```

###### Returns

`unknown`

##### getSelectedObjects()

```ts
getSelectedObjects(): ObjectRow[];
```

###### Returns

[`ObjectRow`](#objectrow)[]

##### getSelection()

```ts
getSelection(): number[];
```

###### Returns

`number`[]

##### getShading()

```ts
getShading(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

##### measure()

```ts
measure(points, normals): object;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `points` | [`Vec3`](project.md#vec3)[] |
| `normals` | [`Vec3`](project.md#vec3)[] |

###### Returns

`object`

| Name | Type |
| ------ | ------ |
| `lines` | `string`[] |
| `segments` | [`MeasureSegment`](#measuresegment)[] |

##### navPreset()

```ts
navPreset(): string;
```

###### Returns

`string`

##### onModelLoaded()

```ts
onModelLoaded(fn): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `fn` | (`payload`) => `void` |

###### Returns

`void`

##### onSelect()

```ts
onSelect(fn): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `fn` | (`pick`) => `void` |

###### Returns

`void`

##### onSelectionChange()

```ts
onSelectionChange(fn): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `fn` | (`ids`) => `void` |

###### Returns

`void`

##### pickSurface()

```ts
pickSurface(x, y): Promise<SurfaceHit | null>;
```

measure

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `x` | `number` |
| `y` | `number` |

###### Returns

`Promise`\<[`SurfaceHit`](#surfacehit) \| `null`\>

##### projectWorld()

```ts
projectWorld(xyz): 
  | {
  x: number;
  y: number;
}
  | null;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `xyz` | [`Vec3`](project.md#vec3) |

###### Returns

  \| \{
  `x`: `number`;
  `y`: `number`;
\}
  \| `null`

##### registerFileSource()

```ts
registerFileSource(blob): number;
```

reserves a source id for a model that streams nothing yet

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `blob` | `Blob` |

###### Returns

`number`

##### removeFromSelection()

```ts
removeFromSelection(ids): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | (`string` \| `number`)[] |

###### Returns

`void`

##### removeObjects()

```ts
removeObjects(ids): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | `number`[] |

###### Returns

`void`

##### requestRedraw()

```ts
requestRedraw(): void;
```

###### Returns

`void`

##### sectionActive()

```ts
sectionActive(): boolean;
```

###### Returns

`boolean`

##### setAmbientOcclusion()

```ts
setAmbientOcclusion(settings): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `settings` | `unknown` |

###### Returns

`void`

##### setAssemblies()

```ts
setAssemblies(sourceId, assemblies): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId` | `number` |
| `assemblies` | `unknown`[] |

###### Returns

`void`

##### setBackground()

```ts
setBackground(color): void;
```

render

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `color` | `unknown` |

###### Returns

`void`

##### setCamera()

```ts
setCamera(camera): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `camera` | `Partial`\<[`ViewerCamera`](#viewercamera)\> |

###### Returns

`void`

##### setColor()

```ts
setColor(ids, color): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | `number`[] |
| `color` | `string` \| `null` |

###### Returns

`void`

##### setEdges()

```ts
setEdges(edges): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `edges` | `unknown` |

###### Returns

`void`

##### setFalseOrigin()

```ts
setFalseOrigin(origin): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `origin` | [`FalseOrigin`](project.md#falseorigin) |

###### Returns

`void`

##### setFederationUnit()

```ts
setFederationUnit(unit): void;
```

placement

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `unit` | [`Unit`](project.md#unit) |

###### Returns

`void`

##### setFog()

```ts
setFog(fog): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `fog` | `unknown` |

###### Returns

`void`

##### setGridVisible()

```ts
setGridVisible(visible): void;
```

overlays and sections

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `visible` | `boolean` |

###### Returns

`void`

##### setModelTransform()

```ts
setModelTransform(sourceId, transform): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId` | `number` |
| `transform` | [`ViewerTransform`](#viewertransform) |

###### Returns

`void`

##### setNavPreset()

```ts
setNavPreset(preset): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `preset` | `string` |

###### Returns

`void`

##### setOriginAxesVisible()

```ts
setOriginAxesVisible(visible): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `visible` | `boolean` |

###### Returns

`void`

##### setRenderMode()

```ts
setRenderMode(mode): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `mode` | `unknown` |

###### Returns

`void`

##### setSectionPlanes()

```ts
setSectionPlanes(planes): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `planes` | `unknown` |

###### Returns

`void`

##### setSelection()

```ts
setSelection(ids): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | (`string` \| `number`)[] |

###### Returns

`void`

##### setSelectionOutline()

```ts
setSelectionOutline(enabled): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `enabled` | `boolean` |

###### Returns

`void`

##### setShading()

```ts
setShading(shading): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `shading` | `unknown` |

###### Returns

`void`

##### setStandardView()

```ts
setStandardView(side): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `side` | `number` |

###### Returns

`void`

##### setVisible()

```ts
setVisible(ids, visible): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | `number`[] |
| `visible` | `boolean` |

###### Returns

`void`

##### showAll()

```ts
showAll(): void;
```

###### Returns

`void`

##### snapshot()

```ts
snapshot(options): Promise<Blob>;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `options` | `Record`\<`string`, `unknown`\> |

###### Returns

`Promise`\<`Blob`\>

##### streamBegin()

```ts
streamBegin(options?): object;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `options?` | \{ `name?`: `string`; `sourceId?`: `number`; \} |
| `options.name?` | `string` |
| `options.sourceId?` | `number` |

###### Returns

`object`

| Name | Type |
| ------ | ------ |
| `sessionModelId` | `number` |
| `sourceId` | `number` |

##### streamCancel()

```ts
streamCancel(sessionModelId): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sessionModelId` | `number` |

###### Returns

`void`

##### streamEnd()

```ts
streamEnd(sessionModelId, options?): Promise<Uint8Array<ArrayBufferLike> | null>;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sessionModelId` | `number` |
| `options?` | \{ `georef?`: [`Georef`](ifc.md#georef); `sidecar?`: `boolean`; \} |
| `options.georef?` | [`Georef`](ifc.md#georef) |
| `options.sidecar?` | `boolean` |

###### Returns

`Promise`\<`Uint8Array`\<`ArrayBufferLike`\> \| `null`\>

##### streamShapes()

```ts
streamShapes(sessionModelId, shapes): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sessionModelId` | `number` |
| `shapes` | [`Shape`](ifc.md#shape)[] |

###### Returns

`void`

##### surveyPoint()

```ts
surveyPoint(): Vec3;
```

the survey marker and the world origin, in metres

###### Returns

[`Vec3`](project.md#vec3)

##### toggleFly()

```ts
toggleFly(): void;
```

###### Returns

`void`

##### toggleSection()

```ts
toggleSection(): void;
```

###### Returns

`void`

##### toggleXray()

```ts
toggleXray(): void;
```

###### Returns

`void`

##### viewAll()

```ts
viewAll(): void;
```

###### Returns

`void`

##### volumeOf()

```ts
volumeOf(ids): number;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ids` | `number`[] |

###### Returns

`number`

##### worldOrigin()

```ts
worldOrigin(): Vec3;
```

###### Returns

[`Vec3`](project.md#vec3)

##### xrayActive()

```ts
xrayActive(): boolean;
```

###### Returns

`boolean`

***

### ViewerCamera

#### Indexable

```ts
[key: string]: unknown
```

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-distance"></a> `distance` | `number` |
| <a id="property-pitch"></a> `pitch` | `number` |
| <a id="property-target"></a> `target` | [`Vec3`](project.md#vec3) |
| <a id="property-yaw"></a> `yaw` | `number` |

***

### ViewerPick

What a click gives.

#### Indexable

```ts
[key: string]: unknown
```

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-guid-1"></a> `guid?` | `string` |
| <a id="property-objectid-2"></a> `objectId?` | `number` |
| <a id="property-sourceid-2"></a> `sourceId?` | `number` |

***

### ViewerTransform

A model placement in the form the viewer takes.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-a-1"></a> `a` | [`Vec3`](project.md#vec3) |
| <a id="property-aframe"></a> `aFrame` | `"global"` \| `"local"` |
| <a id="property-b-1"></a> `b` | [`Vec3`](project.md#vec3) |
| <a id="property-pivot"></a> `pivot` | [`Vec3`](project.md#vec3) |
| <a id="property-rotationdeg"></a> `rotationDeg` | [`Vec3`](project.md#vec3) |

***

### WorkerLike

The part of a Worker the engine uses: a test gives a fake one.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-onerror"></a> `onerror` | ((`event`) => `void`) \| `null` |
| <a id="property-onmessage"></a> `onmessage` | ((`event`) => `void`) \| `null` |

#### Methods

##### postMessage()

```ts
postMessage(message, transfer?): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `message` | `unknown` |
| `transfer?` | `Transferable`[] |

###### Returns

`void`

##### terminate()

```ts
terminate(): void;
```

###### Returns

`void`

## Type Aliases

### Ids

```ts
type Ids = string | readonly string[];
```

The elements a function acts on: one GlobalId or a list. A GlobalId
names the element in every model that has it.

***

### ObjectRef

```ts
type ObjectRef = number | string;
```

A viewer objectId or a GlobalId.

## Variables

### SNAPSHOT\_SIZES

```ts
const SNAPSHOT_SIZES: Readonly<Record<string, {
  height?: number;
  scale?: number;
  width?: number;
}>>;
```

The snapshot sizes, in the options the viewer's snapshot takes.

## Functions

### createEngine()

```ts
function createEngine(container, options?): Promise<Engine>;
```

Makes the engine. `container` is where the viewer draws; null makes a
headless engine, unless options.viewerApi gives a viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `container` | `HTMLElement` \| `null` |
| `options?` | [`EngineOptions`](#engineoptions) |

#### Returns

`Promise`\<[`Engine`](#engine)\>

***

### destroyEngine()

```ts
function destroyEngine(engine): void;
```

Ends the viewer, the worker and the open files, and stops following the
project. The project stays as it is: plain data.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `engine` | [`Engine`](#engine) |

#### Returns

`void`

***

### findEntity()

```ts
function findEntity(
   project, 
   guid, 
   modelId?
): 
  | {
  entity: EntityInstance;
  file: File;
  modelId: string;
}
  | null;
```

The entity with this GlobalId in a live file, and its model, or null.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `guid` | `string` | `undefined` |
| `modelId?` | `string` \| `null` | `null` |

#### Returns

  \| \{
  `entity`: `EntityInstance`;
  `file`: `File`;
  `modelId`: `string`;
\}
  \| `null`

***

### liveFile()

```ts
function liveFile(project, modelId): File | null;
```

The live file of a model, or null.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |

#### Returns

`File` \| `null`

***

### markFileEdited()

```ts
function markFileEdited(project, modelId): void;
```

Counts an edit of a model's live file: a save writes the file again, and
panels that show the model read it again.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `modelId` | `string` |

#### Returns

`void`

***

### whenDrawn()

```ts
function whenDrawn(
   project, 
   modelId, 
   timeoutMs?
): Promise<void>;
```

Resolves once a model is drawn, or after the timeout.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `modelId` | `string` | `undefined` |
| `timeoutMs?` | `number` | `10000` |

#### Returns

`Promise`\<`void`\>

***

### whenSettled()

```ts
function whenSettled(engine): Promise<void>;
```

Resolves once every change so far is on screen. It reads the queue a turn
later, so a caller in a subscriber waits for the change it was told about.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `engine` | [`Engine`](#engine) |

#### Returns

`Promise`\<`void`\>
