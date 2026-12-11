# engine

Make and stop the engine: the viewer and the convert worker of a page.
Get the live IFC file of a model.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### createEngine()

```ts
function createEngine(container, options?): Promise<Engine>;
```

Makes the engine. `container` is the element where the viewer draws. With
null, the engine has no viewer: it only opens IFC files.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `container` | `HTMLElement` \| `null` |
| `options?` | [`EngineOptions`](#engineoptions) |

#### Returns

`Promise`\<[`Engine`](#engine)\>

#### Example

```ts
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

// in a page: the viewer fills the element; the assets are in public/bonsai/
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

// in Node or a worker: null gives an engine with no viewer
const headless = await createEngine( null );
```

***

### destroyEngine()

```ts
function destroyEngine(engine): void;
```

Ends the viewer, the workers and the open files. The engine no longer draws
the context. The context data does not change.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `engine` | [`Engine`](#engine) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, destroyEngine, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

destroyEngine( engine );        // the viewer and the worker stop
console.log( engine.alive );    // false
```

***

### findEntity()

```ts
function findEntity(
   context, 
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
| `context` | [`Context`](context.md#context) | `undefined` |
| `guid` | `string` | `undefined` |
| `modelId?` | `string` \| `null` | `null` |

#### Returns

  \| \{
  `entity`: `EntityInstance`;
  `file`: `File`;
  `modelId`: `string`;
\}
  \| `null`

#### Example

```ts
import { createContext, createEngine, findEntity, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
await openLiveFile( context, modelId );

const found = findEntity( context, '2O2Fr$t4X7Zf8NOew3FLOH' );   // looks in each open live file
if ( found ) console.log( found.modelId, found.entity.isA() );
```

***

### liveFile()

```ts
function liveFile(context, modelId): File | null;
```

The live file of a model, or null.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |

#### Returns

`File` \| `null`

#### Example

```ts
import { createContext, createEngine, liveFile, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];

await openLiveFile( context, modelId );
const ifc = liveFile( context, modelId );          // null before openLiveFile()
console.log( ifc?.byType( 'IfcWall' ).length, 'walls' );
```

***

### whenSettled()

```ts
function whenSettled(engine): Promise<void>;
```

Resolves when the viewer shows every change made so far. It waits one task
before it reads the queue. Thus a subscriber that calls it also waits for the
change that started the subscriber.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `engine` | [`Engine`](#engine) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, snapshot, update, whenSettled } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

update( context, ( draft ) => {

	draft.render.background = '#ffffff';

} );
await whenSettled( engine );    // the viewer shows the change
const image = await snapshot( context );
```

## Variables

### SNAPSHOT\_SIZES

```ts
const SNAPSHOT_SIZES: Readonly<Record<string, {
  height?: number;
  scale?: number;
  width?: number;
}>>;
```

The size names that snapshot() accepts, with the scale or the pixel size of
each. 'viewport' is the size on screen.

#### Example

```ts
import { SNAPSHOT_SIZES, createContext, createEngine, loadModel, setPreferences, snapshot } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

console.log( Object.keys( SNAPSHOT_SIZES ) );   // [ 'viewport', 'viewport2x', 'hd', 'uhd', 'uhd8k' ]
setPreferences( context, { snapshot: { size: 'hd' } } );
const image = await snapshot( context );         // 1920 x 1080
```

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
| <a id="property-assets"></a> `assets?` | `string` \| `URL` | The URL of the assets folder of the package (`dist/assets/`): the viewer scripts and the convert worker. The default is beside the package. An app that bundles the package copies the folder to its server and gives its URL here, or its path from the page, such as `/bonsai/`. |
| <a id="property-kernels"></a> `kernels?` | `string`[] | The kernels that make the geometry of an .ifc, in order: each element goes to the first kernel that converts it. The default is `[ 'manifold', 'opencascade' ]`, the kernels that the build copies to `dist/assets/wasm/`. A kernel that is not in that folder fails to load: copy its wasm there from the wasm build. |
| <a id="property-viewcache"></a> `viewCache?` | [`ViewCache`](#viewcache) | where loadIfc finds and keeps the .ifcview of each IFC |
| <a id="property-workercount"></a> `workerCount?` | `number` | How many workers convert a large .ifc at the same time: each one takes a part of its shapes. The default is 1: no file is split. Each worker opens the whole file and loads ifcopenshell, so a higher number uses more memory, and it is faster only when a worker starts fast. |

***

### MeasureSegment

A line of a measurement, with the position of its label at the middle of the
line.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-a"></a> `a` | [`Vec3`](context.md#vec3) |
| <a id="property-b"></a> `b` | [`Vec3`](context.md#vec3) |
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

A store of .ifcview files, by the IFC bytes they come from. With it, the next
open of the same IFC draws the stored .ifcview and does not convert the
geometry again. opfsViewCache() makes one.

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

The camera of the viewer: the point it looks at, its distance from that
point, and its angles in degrees (`yaw` about Z, `pitch` above the XY plane).

#### Indexable

```ts
[key: string]: unknown
```

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-distance"></a> `distance` | `number` |
| <a id="property-pitch"></a> `pitch` | `number` |
| <a id="property-target"></a> `target` | [`Vec3`](context.md#vec3) |
| <a id="property-yaw"></a> `yaw` | `number` |

***

### ViewerTransform

A model placement in the form the viewer takes.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-a-1"></a> `a` | [`Vec3`](context.md#vec3) |
| <a id="property-aframe"></a> `aFrame` | `"global"` \| `"local"` |
| <a id="property-b-1"></a> `b` | [`Vec3`](context.md#vec3) |
| <a id="property-pivot"></a> `pivot` | [`Vec3`](context.md#vec3) |
| <a id="property-rotationdeg"></a> `rotationDeg` | [`Vec3`](context.md#vec3) |

## Type Aliases

### Ids

```ts
type Ids = string | readonly string[];
```

The elements a function acts on: one GlobalId or a list. A GlobalId
names the element in every model that has it.
