# testing

For the tests of a page or an add-on: a project drawn by a fake viewer,
in Node, with no WebGPU and no wasm.

```ts
import { createTestProject } from '@aeco-dev/bonsaiweb/testing';

const { project, viewer } = await createTestProject( [ 'g1', 'g2' ] );
await setHidden( project, [ 'g1' ] );
viewer.state();                                   // { hidden: [ 1 ], colors: {} }
```

Import it from `@aeco-dev/bonsaiweb/testing`.

## Interfaces

### FakeViewer

#### Extends

- [`ViewerApi`](engine.md#viewerapi)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-assemblies"></a> `assemblies` | `Map`\<`number`, `unknown`[]\> | - |
| <a id="property-calls"></a> `calls` | `unknown`[][] | - |
| <a id="property-colors"></a> `colors` | `Map`\<`number`, `string`\> | - |
| <a id="property-flags"></a> `flags` | `Record`\<`string`, `boolean`\> | what the viewer has on: fly, xray, section, grid, originAxes, outline |
| <a id="property-hidden"></a> `hidden` | `Set`\<`number`\> | - |
| <a id="property-hits"></a> `hits` | ( \| \{ `normal`: \[`number`, `number`, `number`\]; `objectId`: `number`; `point`: \[`number`, `number`, `number`\]; \} \| `null`)[] | what pickSurface() gives next, and the volume of each object |
| <a id="property-look"></a> `look` | `number` \| `null` | the last standard view, the last snapshot options, the assemblies by source |
| <a id="property-objects"></a> `objects` | [`ObjectRow`](engine.md#objectrow)[] | - |
| <a id="property-origin"></a> `origin` | `unknown` | - |
| <a id="property-render"></a> `render` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-snapshots"></a> `snapshots` | `Record`\<`string`, `unknown`\>[] | - |
| <a id="property-transforms"></a> `transforms` | `Map`\<`number`, `unknown`\> | - |
| <a id="property-unit"></a> `unit` | `unknown` | - |
| <a id="property-volumes"></a> `volumes` | `Map`\<`number`, `number`\> | - |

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`addFile`](engine.md#addfile)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`addToSelection`](engine.md#addtoselection)

##### arrive()

```ts
arrive(sourceId, guids): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId` | `number` |
| `guids` | `string`[] |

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`clearAssemblies`](engine.md#clearassemblies)

##### clearFalseOrigin()

```ts
clearFalseOrigin(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`clearFalseOrigin`](engine.md#clearfalseorigin)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`clearModelTransform`](engine.md#clearmodeltransform)

##### clearScene()

```ts
clearScene(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`clearScene`](engine.md#clearscene)

##### clearSection()

```ts
clearSection(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`clearSection`](engine.md#clearsection)

##### clearSelection()

```ts
clearSelection(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`clearSelection`](engine.md#clearselection)

##### click()

```ts
click(objectId): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `objectId` | `number` |

###### Returns

`void`

##### destroy()

```ts
destroy(): void;
```

lifecycle and events

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`destroy`](engine.md#destroy)

##### flyActive()

```ts
flyActive(): boolean;
```

###### Returns

`boolean`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`flyActive`](engine.md#flyactive)

##### fog()

```ts
fog(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`fog`](engine.md#fog)

##### fogVisible()

```ts
fogVisible(): boolean;
```

###### Returns

`boolean`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`fogVisible`](engine.md#fogvisible)

##### frameSelection()

```ts
frameSelection(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`frameSelection`](engine.md#frameselection)

##### getActiveObject()

```ts
getActiveObject(): number;
```

###### Returns

`number`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getActiveObject`](engine.md#getactiveobject)

##### getAmbientOcclusion()

```ts
getAmbientOcclusion(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getAmbientOcclusion`](engine.md#getambientocclusion)

##### getCamera()

```ts
getCamera(): ViewerCamera;
```

camera

###### Returns

[`ViewerCamera`](engine.md#viewercamera)

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getCamera`](engine.md#getcamera)

##### getEdges()

```ts
getEdges(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getEdges`](engine.md#getedges)

##### getFalseOrigin()

```ts
getFalseOrigin(): FalseOrigin & object | null;
```

the false origin, with the unit of its numbers and whether it was set rather than guessed

###### Returns

[`FalseOrigin`](project.md#falseorigin) & `object` \| `null`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getFalseOrigin`](engine.md#getfalseorigin)

##### getHidden()

```ts
getHidden(): number[];
```

###### Returns

`number`[]

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getHidden`](engine.md#gethidden)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getModelGeoref`](engine.md#getmodelgeoref)

##### getObjects()

```ts
getObjects(): Promise<ObjectRow[]>;
```

objects

###### Returns

`Promise`\<[`ObjectRow`](engine.md#objectrow)[]\>

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getObjects`](engine.md#getobjects)

##### getSectionPlanes()

```ts
getSectionPlanes(): unknown;
```

###### Returns

`unknown`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getSectionPlanes`](engine.md#getsectionplanes)

##### getSelectedObjects()

```ts
getSelectedObjects(): ObjectRow[];
```

###### Returns

[`ObjectRow`](engine.md#objectrow)[]

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getSelectedObjects`](engine.md#getselectedobjects)

##### getSelection()

```ts
getSelection(): number[];
```

###### Returns

`number`[]

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getSelection`](engine.md#getselection)

##### getShading()

```ts
getShading(): Record<string, unknown>;
```

###### Returns

`Record`\<`string`, `unknown`\>

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`getShading`](engine.md#getshading)

##### loadObjects()

```ts
loadObjects(name, guids): Promise<number>;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `name` | `string` |
| `guids` | `string`[] |

###### Returns

`Promise`\<`number`\>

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
| `segments` | [`MeasureSegment`](engine.md#measuresegment)[] |

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`measure`](engine.md#measure)

##### navPreset()

```ts
navPreset(): string;
```

###### Returns

`string`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`navPreset`](engine.md#navpreset)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`onModelLoaded`](engine.md#onmodelloaded)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`onSelect`](engine.md#onselect)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`onSelectionChange`](engine.md#onselectionchange)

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

`Promise`\<[`SurfaceHit`](engine.md#surfacehit) \| `null`\>

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`pickSurface`](engine.md#picksurface)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`projectWorld`](engine.md#projectworld)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`registerFileSource`](engine.md#registerfilesource)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`removeFromSelection`](engine.md#removefromselection)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`removeObjects`](engine.md#removeobjects)

##### requestRedraw()

```ts
requestRedraw(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`requestRedraw`](engine.md#requestredraw)

##### sectionActive()

```ts
sectionActive(): boolean;
```

###### Returns

`boolean`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`sectionActive`](engine.md#sectionactive)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setAmbientOcclusion`](engine.md#setambientocclusion)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setAssemblies`](engine.md#setassemblies)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setBackground`](engine.md#setbackground)

##### setCamera()

```ts
setCamera(camera): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `camera` | `Partial`\<[`ViewerCamera`](engine.md#viewercamera)\> |

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setCamera`](engine.md#setcamera)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setColor`](engine.md#setcolor)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setEdges`](engine.md#setedges)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setFalseOrigin`](engine.md#setfalseorigin)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setFederationUnit`](engine.md#setfederationunit)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setFog`](engine.md#setfog)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setGridVisible`](engine.md#setgridvisible)

##### setModelTransform()

```ts
setModelTransform(sourceId, transform): void;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `sourceId` | `number` |
| `transform` | [`ViewerTransform`](engine.md#viewertransform) |

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setModelTransform`](engine.md#setmodeltransform)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setNavPreset`](engine.md#setnavpreset)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setOriginAxesVisible`](engine.md#setoriginaxesvisible)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setRenderMode`](engine.md#setrendermode)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setSectionPlanes`](engine.md#setsectionplanes)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setSelection`](engine.md#setselection)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setSelectionOutline`](engine.md#setselectionoutline)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setShading`](engine.md#setshading)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setStandardView`](engine.md#setstandardview)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`setVisible`](engine.md#setvisible)

##### showAll()

```ts
showAll(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`showAll`](engine.md#showall)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`snapshot`](engine.md#snapshot)

##### state()

```ts
state(): object;
```

###### Returns

`object`

| Name | Type |
| ------ | ------ |
| `colors` | `Record`\<`number`, `string`\> |
| `hidden` | `number`[] |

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`streamBegin`](engine.md#streambegin)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`streamCancel`](engine.md#streamcancel)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`streamEnd`](engine.md#streamend)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`streamShapes`](engine.md#streamshapes)

##### surveyPoint()

```ts
surveyPoint(): Vec3;
```

the survey marker and the world origin, in metres

###### Returns

[`Vec3`](project.md#vec3)

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`surveyPoint`](engine.md#surveypoint)

##### toggleFly()

```ts
toggleFly(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`toggleFly`](engine.md#togglefly)

##### toggleSection()

```ts
toggleSection(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`toggleSection`](engine.md#togglesection)

##### toggleXray()

```ts
toggleXray(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`toggleXray`](engine.md#togglexray)

##### viewAll()

```ts
viewAll(): void;
```

###### Returns

`void`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`viewAll`](engine.md#viewall)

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

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`volumeOf`](engine.md#volumeof)

##### worldOrigin()

```ts
worldOrigin(): Vec3;
```

###### Returns

[`Vec3`](project.md#vec3)

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`worldOrigin`](engine.md#worldorigin)

##### xrayActive()

```ts
xrayActive(): boolean;
```

###### Returns

`boolean`

###### Inherited from

[`ViewerApi`](engine.md#viewerapi).[`xrayActive`](engine.md#xrayactive)

## Functions

### addTestModel()

```ts
function addTestModel(
   project, 
   viewer, 
   name, 
   guids, 
   file?
): Promise<{
  modelId: string;
  sourceId: number;
}>;
```

Adds a drawn model with these GlobalIds, and its live file when given.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `viewer` | [`FakeViewer`](#fakeviewer) | `undefined` |
| `name` | `string` | `undefined` |
| `guids` | `string`[] | `undefined` |
| `file?` | `File` \| `null` | `null` |

#### Returns

`Promise`\<\{
  `modelId`: `string`;
  `sourceId`: `number`;
\}\>

***

### createTestProject()

```ts
function createTestProject(guids?): Promise<{
  engine: Engine;
  modelId: string;
  project: Project;
  sourceId: number;
  viewer: FakeViewer;
}>;
```

A project with one drawn model, house.ifcview, of these GlobalIds.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `guids?` | `string`[] |

#### Returns

`Promise`\<\{
  `engine`: [`Engine`](engine.md#engine);
  `modelId`: `string`;
  `project`: [`Project`](project.md#project);
  `sourceId`: `number`;
  `viewer`: [`FakeViewer`](#fakeviewer);
\}\>

***

### fakeViewer()

```ts
function fakeViewer(): FakeViewer;
```

#### Returns

[`FakeViewer`](#fakeviewer)
