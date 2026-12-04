# engine

The engine: the resources of a page that are not data.

Import it from `@aeco-dev/bonsaiweb`.

## Interfaces

### Engine

The engine of a page: the viewer, the open IFC files and the convert
worker. createEngine() makes it; its fields are the library's own.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-alive"></a> `alive` | `boolean` | false once destroyEngine() ran |
| <a id="property-container"></a> `container` | `HTMLElement` \| `null` | where the viewer draws, or null for a headless engine |

***

### EngineOptions

What createEngine() takes besides the container.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-viewcache"></a> `viewCache?` | [`ViewCache`](#viewcache) | where loadIfc finds and keeps the .ifcview of each IFC |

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

A file as bytes, with its name.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-data"></a> `data` | `Uint8Array` |
| <a id="property-name"></a> `name` | `string` |

***

### ViewCache

The .ifcview of IFC bytes, kept from one open to the next, as the desktop
viewer keeps <stem>.ifcview beside an IFC. storage/ gives one.

#### Methods

##### get()

```ts
get(ifc): Promise<NamedBytes | null>;
```

the .ifcview kept for these IFC bytes, or null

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

keeps the .ifcview of these IFC bytes

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `ifc` | `Uint8Array` |
| `view` | [`NamedBytes`](#namedbytes) |

###### Returns

`Promise`\<`void`\>

***

### ViewerCamera

The orbit camera of the viewer: where it looks, how far, and from which angle.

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

## Type Aliases

### Ids

```ts
type Ids = string | readonly string[];
```

The elements a function acts on: one GlobalId or a list. A GlobalId
names the element in every model that has it.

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
