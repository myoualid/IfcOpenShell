# context

Make a context, change its data and watch it. Also the errors and the
operations. It needs no engine: it runs in Node, a worker or a page.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### bonsaiError()

```ts
function bonsaiError(
   code, 
   message, 
   options?
): BonsaiError;
```

Makes a BonsaiError. When a plugin throws one, the shell shows its message to
the user.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `code` | \| `"ABORTED"` \| `"INVALID_ARGUMENT"` \| `"NOT_FOUND"` \| `"NOT_ALLOWED"` \| `"NOT_SUPPORTED"` \| `"FAILED"` | what went wrong: one of ERROR_CODES |
| `message` | `string` | the text for the user |
| `options?` | \{ `cause?`: `unknown`; `operation?`: `string` \| `null`; \} | `cause`: the original error; `operation`: the operation that failed |
| `options.cause?` | `unknown` | - |
| `options.operation?` | `string` \| `null` | - |

#### Returns

[`BonsaiError`](#bonsaierror)

#### Example

```ts
import { bonsaiError, isBonsaiError } from '@aeco-dev/bonsaiweb';

try {

	throw bonsaiError( 'NOT_FOUND', 'no wall has this GlobalId', { operation: 'paintWall' } );

} catch ( error ) {

	if ( isBonsaiError( error ) ) console.log( error.code, error.operation, error.message );

}
```

***

### createContext()

```ts
function createContext(engine?): Context;
```

Makes an empty context. With an engine, the viewer of the engine draws the
context, and draws each change of it.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `engine?` | [`Engine`](engine.md#engine) \| `null` | `null` |

#### Returns

[`Context`](#context)

#### Example

```ts
import { createContext, createEngine } from '@aeco-dev/bonsaiweb';

// with an engine: the viewer draws the context
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// with no engine: data only, for a test or a worker
const data = createContext();
console.log( context.selection, data.federation.models );
```

***

### defineOperation()

```ts
function defineOperation<F>(spec): Operation<F>;
```

Makes an operation: returns `run` with the other fields on it.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-f-2"></a> `F` *extends* [`OperationRun`](#operationrun) |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `spec` | [`OperationSpec`](#operationspec)\<`F`\> | the id, the label, `undoable`, `available` and the function `run` |

#### Returns

[`Operation`](#operation)\<`F`\>

#### Example

```ts
import { attachUndo, createContext, defineOperation, runOperation, undo, update } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

const setDark = defineOperation( {
	id: 'setDark',
	label: 'Dark Background',     // the button text and the name of the undo step
	undoable: true,               // each run is one undo step
	run: ( context: Context ) => update( context, ( draft ) => {

		draft.render.background = '#101010';

	} ),
} );

const context = createContext();
attachUndo( context );
await runOperation( context, setDark );
undo( context );                // the background is as before
```

***

### isBonsaiError()

```ts
function isBonsaiError(value): value is BonsaiError;
```

Returns true for a BonsaiError, also for one that another copy of the library
made.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `value` | `unknown` |

#### Returns

`value is BonsaiError`

#### Example

```ts
import { createEngine, isBonsaiError } from '@aeco-dev/bonsaiweb';

try {

	await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );

} catch ( error ) {

	if ( isBonsaiError( error ) && error.code === 'NOT_SUPPORTED' ) console.log( 'This browser has no WebGPU' );
	else throw error;

}
```

***

### isDirty()

```ts
function isDirty(context): boolean;
```

Whether the context changed since the last save or open: its data, or the
IFC file of a model.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |

#### Returns

`boolean`

#### Example

```ts
import { createContext, isDirty, update } from '@aeco-dev/bonsaiweb';

const context = createContext();
console.log( isDirty( context ) );   // false
update( context, ( draft ) => {

	draft.render.background = '#ffffff';

} );
console.log( isDirty( context ) );   // true, until the next save
```

***

### markSaved()

```ts
function markSaved(context): void;
```

Records the revision of the context and of each model now. isDirty() compares
with these values. A page that opens a start model calls it, so that the
start model alone is no unsaved work.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, isDirty, loadModel, markSaved } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );
markSaved( context );
console.log( isDirty( context ) );   // false
```

***

### needsEngine()

```ts
function needsEngine(context): string | true;
```

An `available` function: returns true when the context has an engine, with or
without a viewer, else the reason.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |

#### Returns

`string` \| `true`

#### Example

```ts
import { createContext, defineOperation, needsEngine } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

const countModels = defineOperation( {
	id: 'countModels',
	label: 'Count Models',
	available: needsEngine,
	run: ( context: Context ) => context.models.length,
} );
console.log( countModels.available( createContext() ) );   // 'the context has no engine'
```

***

### needsViewer()

```ts
function needsViewer(context): string | true;
```

An `available` function: returns true when the context has an engine with a
viewer, else the reason.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |

#### Returns

`string` \| `true`

#### Example

```ts
import { createContext, defineOperation, getCamera, needsViewer } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

const logCamera = defineOperation( {
	id: 'logCamera',
	label: 'Log Camera',
	available: needsViewer,
	run: ( context: Context ) => console.log( getCamera( context ) ),
} );
console.log( logCamera.available( createContext() ) );   // 'the viewer is not ready'
```

***

### on()

```ts
function on<K>(
   context, 
   name, 
   fn
): () => void;
```

Calls `fn` with the payload of each signal `name`. Returns the function
that stops it.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-k"></a> `K` *extends* [`SignalName`](#signalname) |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |
| `name` | `K` |
| `fn` | (`payload`) => `void` |

#### Returns

() => `void`

#### Example

```ts
import { createContext, createEngine, loadModel, on } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const stop = on( context, 'modelLoaded', ( { modelId } ) => console.log( 'drawn:', modelId ) );
await loadModel( context, '/model.ifc' );
stop();
```

***

### same()

```ts
function same(a, b): boolean;
```

Returns true when two values are equal: the same value, or two arrays with
the same items in the same order. Thus a selector can return a new array,
such as [ a, b ], at each call: when the items are the same, subscribe() does
not call `fn`.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `a` | `unknown` |
| `b` | `unknown` |

#### Returns

`boolean`

#### Example

```ts
import { same } from '@aeco-dev/bonsaiweb';

console.log( same( [ 'a', 'b' ], [ 'a', 'b' ] ) );   // true: arrays compare item by item
console.log( same( { a: 1 }, { a: 1 } ) );           // false: two different objects
```

***

### subscribe()

```ts
function subscribe<T>(
   context, 
   selector, 
   fn, 
   options?
): () => void;
```

Calls `fn( next, previous )` each time `selector( context )` returns a value
that is not equal to the last one. Returns a function that stops the calls.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t-1"></a> `T` |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](#context) | - |
| `selector` | (`context`) => `T` | picks the part of the context to watch |
| `fn` | (`next`, `previous`) => `void` | runs with the new part and the part before |
| `options?` | [`SubscribeOptions`](#subscribeoptions)\<`T`\> | `equals` compares two parts (same() when not given); `immediate` also calls fn now |

#### Returns

() => `void`

#### Example

```ts
import { createContext, select, subscribe } from '@aeco-dev/bonsaiweb';

const context = createContext();
const stop = subscribe( context, ( c ) => c.selection, ( next, previous ) => {

	console.log( 'the selection was', previous, 'and is', next );

} );
select( context, [ '2O2Fr$t4X7Zf8NOew3FLOH' ] );   // the function runs
stop();
```

***

### update()

```ts
function update(context, recipe): boolean;
```

Changes the data of a context. `recipe( draft )` changes a draft copy of the
data, then update() applies the changes. The recipe must not be async: the
draft is valid only during the call. Returns true when the data changed. Each
change of a key that is not a page fact increases `revision` by 1.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |
| `recipe` | (`draft`) => `void` \| `undefined` |

#### Returns

`boolean`

#### Example

```ts
import { createContext, update } from '@aeco-dev/bonsaiweb';

const context = createContext();
update( context, ( draft ) => {

	draft.render.background = '#202830';

} );
console.log( context.render.background, context.revision );   // '#202830' 1
```

## Variables

### ERROR\_CODES

```ts
const ERROR_CODES: readonly ["ABORTED", "INVALID_ARGUMENT", "NOT_FOUND", "NOT_ALLOWED", "NOT_SUPPORTED", "FAILED"];
```

The codes of a BonsaiError: what went wrong, for a program to test.

#### Example

```ts
import { ERROR_CODES } from '@aeco-dev/bonsaiweb';

console.log( ERROR_CODES );   // [ 'ABORTED', 'INVALID_ARGUMENT', 'NOT_FOUND', 'NOT_ALLOWED', 'NOT_SUPPORTED', 'FAILED' ]
```

## Interfaces

### BonsaiError

The error the library throws: an Error with a code and the operation that
failed.

#### Extends

- `Error`

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-cause"></a> `cause?` | `unknown` | - |
| <a id="property-code"></a> `code` | \| `"ABORTED"` \| `"INVALID_ARGUMENT"` \| `"NOT_FOUND"` \| `"NOT_ALLOWED"` \| `"NOT_SUPPORTED"` \| `"FAILED"` | - |
| <a id="property-message"></a> `message` | `string` | - |
| <a id="property-name"></a> `name` | `string` | - |
| <a id="property-operation"></a> `operation` | `string` \| `null` | the operation that failed, or null |
| <a id="property-stack"></a> `stack?` | `string` | - |

***

### Camera

A camera position, as a saved view and the home view store it: the point it
looks at (`target`), its distance from that point, and its angles in degrees:
`yaw` about Z, `pitch` above the XY plane.

#### Indexable

```ts
[key: string]: unknown
```

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-distance"></a> `distance` | `number` |
| <a id="property-pitch"></a> `pitch` | `number` |
| <a id="property-target"></a> `target` | [`Vec3`](#vec3) |
| <a id="property-yaw"></a> `yaw` | `number` |

***

### Context

A context: plain data the functions read and change. createContext()
makes one. A panel or a plugin watches it with subscribe() and on().

#### Extends

- [`ContextData`](#contextdata)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-active"></a> `active` | [`Pick`](#pick) \| `null` | the element the properties panel shows, or null |
| <a id="property-engine"></a> `engine` | [`Engine`](engine.md#engine) \| `null` | the engine that draws this context, or null for a headless one |
| <a id="property-federation"></a> `federation` | [`Federation`](#federation) | the .ifcfed: the models, their groups and placement, the unit, the false origin, the home view |
| <a id="property-geo"></a> `geo` | [`Geo`](geo.md#geo) \| `null` | the globe, its tilesets and pins, or null for no globe |
| <a id="property-lastsave"></a> `lastSave` | `object` | page fact: the revision of the context and of each model at the last save or open |
| `lastSave.models` | `Record`\<`string`, `number`\> | - |
| `lastSave.revision` | `number` | - |
| <a id="property-measure"></a> `measure` | [`Measurement`](#measurement) \| `null` | - |
| <a id="property-models"></a> `models` | [`LoadedModel`](#loadedmodel)[] | page fact: the models loaded in this page |
| <a id="property-navpreset"></a> `navPreset` | `string` \| `null` | the mouse controls of the viewer (a NavPreset), or null for the default |
| <a id="property-objects"></a> `objects` | `Record`\<`string`, [`ObjectState`](#objectstate)\> | per model id: the visibility and colours of its objects |
| <a id="property-plugins"></a> `plugins` | `Record`\<`string`, `unknown`\> | per plugin id: its data, with the version of the plugin that wrote it |
| <a id="property-render"></a> `render` | [`Render`](#render) | - |
| <a id="property-revision"></a> `revision` | `number` | increases by 1 at each change of a key that is not a page fact |
| <a id="property-sections"></a> `sections` | `unknown` | the section planes, as the viewer gives them, or null |
| <a id="property-selection"></a> `selection` | `string`[] | the GlobalIds of the selected elements, once each |
| <a id="property-snapshot"></a> `snapshot` | `object` | what snapshot() uses with no options: the size name, and if the background is transparent |
| `snapshot.size` | `string` | - |
| `snapshot.transparent` | `boolean` | - |
| <a id="property-undo"></a> `undo` | `object` | page fact: how many steps undo() and redo() can do now |
| `undo.redo` | `number` | - |
| `undo.undo` | `number` | - |
| <a id="property-viewerflags"></a> `viewerFlags` | `Record`\<`string`, `boolean`\> \| `null` | what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up |
| <a id="property-views"></a> `views` | [`View`](#view)[] | - |

***

### ContextData

The data of a context. Change it with update(). Each change of a key that is
not a page fact increases `revision`, is one undo step when undo is attached,
and makes the context dirty.

#### Extended by

- [`Context`](#context)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-active-1"></a> `active` | [`Pick`](#pick) \| `null` | the element the properties panel shows, or null |
| <a id="property-federation-1"></a> `federation` | [`Federation`](#federation) | the .ifcfed: the models, their groups and placement, the unit, the false origin, the home view |
| <a id="property-geo-1"></a> `geo` | [`Geo`](geo.md#geo) \| `null` | the globe, its tilesets and pins, or null for no globe |
| <a id="property-lastsave-1"></a> `lastSave` | `object` | page fact: the revision of the context and of each model at the last save or open |
| `lastSave.models` | `Record`\<`string`, `number`\> | - |
| `lastSave.revision` | `number` | - |
| <a id="property-measure-1"></a> `measure` | [`Measurement`](#measurement) \| `null` | - |
| <a id="property-models-1"></a> `models` | [`LoadedModel`](#loadedmodel)[] | page fact: the models loaded in this page |
| <a id="property-navpreset-1"></a> `navPreset` | `string` \| `null` | the mouse controls of the viewer (a NavPreset), or null for the default |
| <a id="property-objects-1"></a> `objects` | `Record`\<`string`, [`ObjectState`](#objectstate)\> | per model id: the visibility and colours of its objects |
| <a id="property-plugins-1"></a> `plugins` | `Record`\<`string`, `unknown`\> | per plugin id: its data, with the version of the plugin that wrote it |
| <a id="property-render-1"></a> `render` | [`Render`](#render) | - |
| <a id="property-sections-1"></a> `sections` | `unknown` | the section planes, as the viewer gives them, or null |
| <a id="property-selection-1"></a> `selection` | `string`[] | the GlobalIds of the selected elements, once each |
| <a id="property-snapshot-1"></a> `snapshot` | `object` | what snapshot() uses with no options: the size name, and if the background is transparent |
| `snapshot.size` | `string` | - |
| `snapshot.transparent` | `boolean` | - |
| <a id="property-undo-1"></a> `undo` | `object` | page fact: how many steps undo() and redo() can do now |
| `undo.redo` | `number` | - |
| `undo.undo` | `number` | - |
| <a id="property-viewerflags-1"></a> `viewerFlags` | `Record`\<`string`, `boolean`\> \| `null` | what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up |
| <a id="property-views-1"></a> `views` | [`View`](#view)[] | - |

***

### FalseOrigin

The false origin of the federation: the point `xyz` where its coordinates
start, and its rotation `rzDeg` about Z, in degrees.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-rzdeg"></a> `rzDeg` | `number` |
| <a id="property-xyz"></a> `xyz` | [`Vec3`](#vec3) |

***

### Federation

The data of the .ifcfed file: the part of a context that the desktop
BonsaiViewer also reads and writes.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-created"></a> `created` | `string` | - |
| <a id="property-groups"></a> `groups` | [`Group`](#group)[] | - |
| <a id="property-homeview"></a> `homeView` | [`Camera`](#camera) \| `null` | - |
| <a id="property-models-2"></a> `models` | [`ModelEntry`](#modelentry)[] | - |
| <a id="property-modified"></a> `modified` | `string` | - |
| <a id="property-name-1"></a> `name` | `string` | - |
| <a id="property-origin"></a> `origin` | [`FalseOrigin`](#falseorigin) \| `null` | the false origin, or null when none is set. With null, the viewer calculates one from the first model. |
| <a id="property-schema"></a> `schema` | `string` | - |
| <a id="property-unit"></a> `unit` | [`Unit`](#unit) | - |

***

### FileEntry

A file of a context folder or zip: its path, relative to the .ifcfed, and
its bytes.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-bytes"></a> `bytes` | `Uint8Array` |
| <a id="property-path"></a> `path` | `string` |

***

### Group

A folder of models in the federation. Groups nest.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-children"></a> `children` | [`Group`](#group)[] |
| <a id="property-displayname"></a> `displayName` | `string` |
| <a id="property-id"></a> `id` | `string` |
| <a id="property-visible"></a> `visible` | `boolean` |

***

### LoadedModel

One loaded model. Its open IFC file and its bytes are in the engine.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-drawn"></a> `drawn` | `boolean` | true once the viewer has drawn it |
| <a id="property-id-1"></a> `id` | `string` | its id in federation.models |
| <a id="property-live"></a> `live` | `boolean` | true when its IFC file is open (an .ifcview alone has none) |
| <a id="property-name-2"></a> `name` | `string` | the file name, .ifc or .ifcview |
| <a id="property-revision-1"></a> `revision` | `number` | increases by 1 at each edit of its IFC file |
| <a id="property-viewstale"></a> `viewStale` | `boolean` | true after an edit changed the geometry: the .ifcview no longer matches the IFC file |

***

### Measurement

The measurement in progress: the points picked so far.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-mode"></a> `mode` | `"length"` \| `"volume"` \| `null` | - |
| <a id="property-normals"></a> `normals` | [`Vec3`](#vec3)[] | - |
| <a id="property-points"></a> `points` | [`Vec3`](#vec3)[] | - |
| <a id="property-volume"></a> `volume` | \| \{ `count`: `number`; `total`: `number`; \} \| `null` | the volume of the selection in volume mode |

***

### ModelEntry

One model of the federation, as the .ifcfed lists it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-connector"></a> `connector` | `string` | 'local' for a file in the folder of the .ifcfed. Another connector stores the model in a different place and keeps its own fields. |
| <a id="property-displayname-1"></a> `displayName` | `string` | - |
| <a id="property-groupid-1"></a> `groupId` | `string` | - |
| <a id="property-id-2"></a> `id` | `string` | - |
| <a id="property-path-1"></a> `path` | `string` | the file, relative to the .ifcfed ('' for another connector) |
| <a id="property-sourcedata"></a> `sourceData` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-transform"></a> `transform` | [`Transform`](#transform) \| `null` | - |
| <a id="property-visible-1"></a> `visible` | `boolean` | - |

***

### ObjectState

The visibility and colours of the objects of one model, by GlobalId. When
`base` is 'shown', `except` lists the hidden objects. When `base` is
'hidden', `except` lists the shown objects.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-base"></a> `base` | `"shown"` \| `"hidden"` |
| <a id="property-colors"></a> `colors` | `Record`\<`string`, `string`[]\> |
| <a id="property-except"></a> `except` | `string`[] |

***

### OperationInfo

The fields an operation has on its function.

#### Methods

##### available()

```ts
available(context): string | true;
```

returns true when the operation can run now, else the reason why it
cannot

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |

###### Returns

`string` \| `true`

#### Properties

| Property | Modifier | Type | Description |
| ------ | ------ | ------ | ------ |
| <a id="property-id-3"></a> `id` | `readonly` | `string` | the name of the function: it names the operation in an error |
| <a id="property-label"></a> `label` | `readonly` | `string` | the text of its button, and the name of its undo step |
| <a id="property-undoable"></a> `undoable` | `readonly` | `boolean` | true: each run is one undo step, when undo is attached |

***

### OperationSpec

What [defineOperation](#defineoperation) takes: `undoable` and `available` are optional.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-f"></a> `F` *extends* [`OperationRun`](#operationrun) |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-available"></a> `available?` | (`context`) => `string` \| `true` | returns true when the operation can run now, else the reason why it cannot. The default always returns true. |
| <a id="property-id-4"></a> `id` | `string` | the name of the function |
| <a id="property-label-1"></a> `label` | `string` | the text of its button, and the name of its undo step |
| <a id="property-run"></a> `run` | `F` | the function. defineOperation() returns it with the other fields on it. |
| <a id="property-undoable-1"></a> `undoable?` | `boolean` | true: each run is one undo step. The default is false. |

***

### Pick

An element that a click picked, or the active element.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-guid"></a> `guid` | `string` | its GlobalId |
| <a id="property-modelid"></a> `modelId?` | `string` \| `null` | the model it belongs to, or null when the viewer does not know it |
| <a id="property-name-3"></a> `name?` | `string` | its Name |
| <a id="property-type"></a> `type?` | `string` | its IFC class |

***

### Render

How the viewer draws: the background, the render mode and the effects, in the
form the viewer gives them. A null field uses the default of the viewer.
The render mode sets shading, edges and ambientOcclusion to its own look.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-ambientocclusion"></a> `ambientOcclusion` | `unknown` | - |
| <a id="property-backfaceculling"></a> `backfaceCulling` | `boolean` \| `null` | - |
| <a id="property-background"></a> `background` | `string` \| `null` | - |
| <a id="property-edges"></a> `edges` | `unknown` | - |
| <a id="property-fog"></a> `fog` | `unknown` | - |
| <a id="property-ground"></a> `ground` | `unknown` | - |
| <a id="property-mode-1"></a> `mode` | `string` \| `null` | - |
| <a id="property-sectioncaps"></a> `sectionCaps` | `boolean` \| `null` | - |
| <a id="property-sectioncapstyle"></a> `sectionCapStyle` | `unknown` | - |
| <a id="property-shading"></a> `shading` | `unknown` | - |
| <a id="property-shadows"></a> `shadows` | `unknown` | - |
| <a id="property-sky"></a> `sky` | `unknown` | - |
| <a id="property-transparency"></a> `transparency` | `boolean` \| `null` | order-independent transparency for overlapping translucent layers |

***

### Signals

The payload of each signal, by name.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-contextopened"></a> `contextOpened` | `object` | an opened context replaced the models |
| `contextOpened.name` | `string` | - |
| `contextOpened.warnings` | `string`[] | - |
| <a id="property-contextsaved"></a> `contextSaved` | `object` | the context was written |
| `contextSaved.name` | `string` | - |
| `contextSaved.warnings` | `string`[] | - |
| <a id="property-error"></a> `error` | `object` | an error occurred in work that no caller waits for |
| `error.message` | `string` | - |
| `error.source` | `string` | - |
| <a id="property-liveifcready"></a> `liveIfcReady` | `object` | the IFC file of a model is open |
| `liveIfcReady.modelId` | `string` | - |
| `liveIfcReady.name` | `string` | - |
| <a id="property-modelloaded"></a> `modelLoaded` | `object` | the geometry of a model is drawn |
| `modelLoaded.modelId` | `string` | - |
| <a id="property-modelloadstarted"></a> `modelLoadStarted` | `object` | a model or context started loading, or a conversion progressed |
| `modelLoadStarted.message?` | `string` | - |
| `modelLoadStarted.name?` | `string` | - |
| `modelLoadStarted.phase?` | `string` | - |
| `modelLoadStarted.ratio?` | `number` | - |
| `modelLoadStarted.source` | `"file"` \| `"url"` \| `"federation"` \| `"convert"` | - |
| <a id="property-pinclicked"></a> `pinClicked` | `object` | a click on a pin of the globe |
| `pinClicked.id` | `string` | - |

***

### SubscribeOptions

The options of subscribe(): how it compares two values, and if it calls `fn`
at once.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-equals"></a> `equals?` | (`a`, `b`) => `boolean` | returns true when two values are equal. The default is same(), which also compares arrays item by item. |
| <a id="property-immediate"></a> `immediate?` | `boolean` | true calls `fn` one time at once, with `previous` undefined |

***

### Transform

The placement of a model in the federation, as the .ifcfed stores it. It
turns the model by `rxyzDeg` (degrees, about X, Y and Z) about `pivot`, then
moves it so that point `a` of the model goes to point `b`.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-a"></a> `a` | [`Vec3`](#vec3) | - |
| <a id="property-aframe"></a> `aFrame` | `"ModelGlobal"` \| `"ModelLocal"` | the coordinates of `a`: 'ModelGlobal' is after the map conversion of the model (real-world coordinates); 'ModelLocal' is before it, in the project unit of the model |
| <a id="property-b"></a> `b` | [`Vec3`](#vec3) | - |
| <a id="property-pivot"></a> `pivot` | [`Vec3`](#vec3) | - |
| <a id="property-rxyzdeg"></a> `rxyzDeg` | [`Vec3`](#vec3) | - |

***

### Unit

The length unit of the federation, with IFC names: for example name 'METRE'
and prefix 'MILLI'.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-name-4"></a> `name` | `string` |
| <a id="property-prefix"></a> `prefix` | `string` |

***

### View

A saved view: a named camera.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-camera"></a> `camera` | [`Camera`](#camera) |
| <a id="property-id-5"></a> `id` | `string` |
| <a id="property-name-5"></a> `name` | `string` |

## Type Aliases

### ErrorCode

```ts
type ErrorCode = typeof ERROR_CODES[number];
```

One of ERROR_CODES.

***

### Operation

```ts
type Operation<F> = F & OperationInfo;
```

A library function that a ribbon button or a script can run: the function,
with the fields of [OperationInfo](#operationinfo) on it.

#### Type Parameters

| Type Parameter | Default type | Description |
| ------ | ------ | ------ |
| <a id="type-parameter-f-1"></a> `F` *extends* [`OperationRun`](#operationrun) | [`OperationRun`](#operationrun) | the function |

***

### OperationRun

```ts
type OperationRun = (context, ...args) => unknown;
```

The function of an operation: it takes the context first.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](#context) |
| ...`args` | `never`[] |

#### Returns

`unknown`

***

### PageFact

```ts
type PageFact = "models" | "undo" | "lastSave";
```

The keys of ContextData that the page sets itself, not the user. A save does
not write them, an open sets them again, and undo does not change them.

***

### SignalName

```ts
type SignalName = keyof Signals & string;
```

The name of a signal: a key of Signals.

***

### Vec3

```ts
type Vec3 = [number, number, number];
```

A point or a direction: x, y, z.
