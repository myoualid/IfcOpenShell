# project

The project: plain data and the functions over it. It needs no engine,
no DOM and no ifcopenshell, so it runs in Node, a worker or a page.
Other folders import its modules; this file is its public part.

Import it from `@aeco-dev/bonsaiweb`.

## Interfaces

### BonsaiError

The error the library throws: an Error with a code and the operation that
failed.

#### Extends

- `Error`

#### Properties

| Property | Type | Description | Inherited from |
| ------ | ------ | ------ | ------ |
| <a id="property-cause"></a> `cause?` | `unknown` | - | `Error.cause` |
| <a id="property-code"></a> `code` | \| `"ABORTED"` \| `"INVALID_ARGUMENT"` \| `"NOT_FOUND"` \| `"NOT_ALLOWED"` \| `"NO_TRANSACTION"` \| `"NOT_SUPPORTED"` \| `"FAILED"` | - | - |
| <a id="property-message"></a> `message` | `string` | - | `Error.message` |
| <a id="property-name"></a> `name` | `string` | - | `Error.name` |
| <a id="property-operation"></a> `operation` | `string` \| `null` | the operation that failed, or null | - |
| <a id="property-stack"></a> `stack?` | `string` | - | `Error.stack` |

***

### Camera

An orbit camera: what a view and the home view keep.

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

### Current

What is current and never saved: the selection, the active element, the
loaded models, the measurement, the undo depth.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-active"></a> `active` | [`Pick`](#pick) \| `null` | the element the properties panel shows, or null |
| <a id="property-lastsave"></a> `lastSave` | `object` | what the last save or open wrote: the project revision and each model's |
| `lastSave.models` | `Record`\<`string`, `number`\> | - |
| `lastSave.revision` | `number` | - |
| <a id="property-measure"></a> `measure` | [`Measurement`](#measurement) \| `null` | - |
| <a id="property-models"></a> `models` | [`LoadedModel`](#loadedmodel)[] | - |
| <a id="property-navpreset"></a> `navPreset` | `string` \| `null` | the mouse preset of the viewer |
| <a id="property-plugins"></a> `plugins` | `Record`\<`string`, `unknown`\> | per plugin id: its working state |
| <a id="property-selection"></a> `selection` | `string`[] | the GlobalIds of the selected elements, once each |
| <a id="property-snapshot"></a> `snapshot` | `object` | the size and background of a snapshot |
| `snapshot.size` | `string` | - |
| `snapshot.transparent` | `boolean` | - |
| <a id="property-undo"></a> `undo` | `object` | the number of steps on each undo stack (undo/) |
| `undo.redo` | `number` | - |
| `undo.undo` | `number` | - |
| <a id="property-viewerflags"></a> `viewerFlags` | `Record`\<`string`, `boolean`\> \| `null` | what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up |

***

### ErrorData

A BonsaiError as plain data, to log or to send.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-code-1"></a> `code` | \| `"ABORTED"` \| `"INVALID_ARGUMENT"` \| `"NOT_FOUND"` \| `"NOT_ALLOWED"` \| `"NO_TRANSACTION"` \| `"NOT_SUPPORTED"` \| `"FAILED"` |
| <a id="property-message-1"></a> `message` | `string` |
| <a id="property-operation-1"></a> `operation` | `string` \| `null` |

***

### FalseOrigin

The false origin of the federation: where its coordinates start, and its
turn about Z in degrees.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-rzdeg"></a> `rzDeg` | `number` |
| <a id="property-xyz"></a> `xyz` | [`Vec3`](#vec3) |

***

### Federation

The .ifcfed: the part of a project that BonsaiViewer reads and writes.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-created"></a> `created` | `string` | - |
| <a id="property-groups"></a> `groups` | [`Group`](#group)[] | - |
| <a id="property-homeview"></a> `homeView` | [`Camera`](#camera) \| `null` | - |
| <a id="property-models-1"></a> `models` | [`ModelEntry`](#modelentry)[] | - |
| <a id="property-modified"></a> `modified` | `string` | - |
| <a id="property-name-1"></a> `name` | `string` | - |
| <a id="property-origin"></a> `origin` | [`FalseOrigin`](#falseorigin) \| `null` | null until one is set: the viewer guesses it from the first model |
| <a id="property-schema"></a> `schema` | `string` | - |
| <a id="property-unit"></a> `unit` | [`Unit`](#unit) | - |

***

### FileEntry

A file of a project folder or zip: its path, relative to the .ifcfed, and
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
| <a id="property-id-1"></a> `id` | `string` | its id in saved.federation.models |
| <a id="property-live"></a> `live` | `boolean` | true when its IFC file is open (an .ifcview alone has none) |
| <a id="property-name-2"></a> `name` | `string` | the file name, .ifc or .ifcview |
| <a id="property-revision"></a> `revision` | `number` | counts the edits of its IFC file |
| <a id="property-viewstale"></a> `viewStale` | `boolean` | true once an edit redraws objects: the .ifcview is out of date |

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
| <a id="property-connector"></a> `connector` | `string` | 'local' for a file beside the .ifcfed; another connector keeps its own data |
| <a id="property-displayname-1"></a> `displayName` | `string` | - |
| <a id="property-groupid-1"></a> `groupId` | `string` | - |
| <a id="property-id-2"></a> `id` | `string` | - |
| <a id="property-path-1"></a> `path` | `string` | the file, relative to the .ifcfed ('' for another connector) |
| <a id="property-sourcedata"></a> `sourceData` | `Record`\<`string`, `unknown`\> | - |
| <a id="property-transform"></a> `transform` | [`Transform`](#transform) \| `null` | - |
| <a id="property-visible-1"></a> `visible` | `boolean` | - |

***

### ObjectState

The visibility and colours of the objects of one model, by GlobalId.
base 'shown': `except` lists the hidden objects; base 'hidden': the shown ones.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-base"></a> `base` | `"shown"` \| `"hidden"` |
| <a id="property-colors"></a> `colors` | `Record`\<`string`, `string`[]\> |
| <a id="property-except"></a> `except` | `string`[] |

***

### Pick

An element: what a click picked, or the active object.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-guid"></a> `guid` | `string` | its GlobalId |
| <a id="property-modelid"></a> `modelId?` | `string` \| `null` | the model it belongs to, or null when the viewer does not know it |
| <a id="property-name-3"></a> `name?` | `string` | its Name |
| <a id="property-type"></a> `type?` | `string` | its IFC class |

***

### Project

A project: plain data the functions read and change. createProject()
makes one. A panel or a plugin watches it with subscribe() and on().

#### Extends

- [`ProjectData`](#projectdata)

#### Properties

| Property | Type | Description | Inherited from |
| ------ | ------ | ------ | ------ |
| <a id="property-current"></a> `current` | [`Current`](#current) | - | [`ProjectData`](#projectdata).[`current`](#property-current-1) |
| <a id="property-engine"></a> `engine` | [`Engine`](engine.md#engine) \| `null` | the engine that draws this project, or null for a headless one | - |
| <a id="property-revision-1"></a> `revision` | `number` | counts the changes of `saved` | - |
| <a id="property-saved"></a> `saved` | [`Saved`](#saved) | - | [`ProjectData`](#projectdata).[`saved`](#property-saved-1) |

***

### ProjectData

The two branches of a project: `saved` and `current`.

#### Extended by

- [`Project`](#project)

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-current-1"></a> `current` | [`Current`](#current) |
| <a id="property-saved-1"></a> `saved` | [`Saved`](#saved) |

***

### Render

How the viewer draws: background, render mode and effects, as the viewer gives
them. null keeps the default of the viewer.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-ambientocclusion"></a> `ambientOcclusion` | `unknown` |
| <a id="property-background"></a> `background` | `string` \| `null` |
| <a id="property-edges"></a> `edges` | `unknown` |
| <a id="property-fog"></a> `fog` | `unknown` |
| <a id="property-mode-1"></a> `mode` | `string` \| `null` |
| <a id="property-shading"></a> `shading` | `unknown` |

***

### Saved

What the project files hold: the .ifcfed (federation) and the
.bonsaiweb.json (the rest). Change it with update(), which counts a revision.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-federation"></a> `federation` | [`Federation`](#federation) | - |
| <a id="property-objects"></a> `objects` | `Record`\<`string`, [`ObjectState`](#objectstate)\> | per model id |
| <a id="property-plugins-1"></a> `plugins` | `Record`\<`string`, `unknown`\> | per plugin id: what that plugin saves |
| <a id="property-render"></a> `render` | [`Render`](#render) | - |
| <a id="property-sections"></a> `sections` | `unknown` | the section planes, as the viewer gives them, or null |
| <a id="property-views"></a> `views` | [`View`](#view)[] | - |

***

### Signals

The payload of each signal, by name.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-destroyed"></a> `destroyed` | `undefined` | the engine was destroyed; release what you hold |
| <a id="property-error"></a> `error` | `object` | something failed with no caller to throw to |
| `error.message` | `string` | - |
| `error.source` | `string` | - |
| <a id="property-liveifcready"></a> `liveIfcReady` | `object` | the IFC file of a model is open |
| `liveIfcReady.modelId` | `string` | - |
| `liveIfcReady.name` | `string` | - |
| <a id="property-modelloaded"></a> `modelLoaded` | `object` | the geometry of a model is drawn |
| `modelLoaded.modelId` | `string` | - |
| <a id="property-modelloadstarted"></a> `modelLoadStarted` | `object` | a model or project started loading, or a conversion progressed |
| `modelLoadStarted.message?` | `string` | - |
| `modelLoadStarted.name?` | `string` | - |
| `modelLoadStarted.phase?` | `string` | - |
| `modelLoadStarted.ratio?` | `number` | - |
| `modelLoadStarted.source` | `"project"` \| `"file"` \| `"url"` \| `"convert"` | - |
| <a id="property-panelrequested"></a> `panelRequested` | `object` | something asks the shell, if there is one, to show a panel |
| `panelRequested.panel` | `string` | - |
| `panelRequested.show?` | `boolean` | - |
| <a id="property-projectopened"></a> `projectOpened` | `object` | a project replaced the models |
| `projectOpened.name` | `string` | - |
| `projectOpened.warnings` | `string`[] | - |
| <a id="property-projectsaved-1"></a> `projectSaved` | `object` | the project was written |
| `projectSaved.name` | `string` | - |
| `projectSaved.warnings` | `string`[] | - |
| <a id="property-ready"></a> `ready` | `undefined` | the engine is attached and ifcopenshell is up |

***

### SubscribeOptions

How subscribe() compares and when it first calls.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-equals"></a> `equals?` | (`a`, `b`) => `boolean` | true when two values are the same; same() by default, which compares arrays and plain objects by their items |
| <a id="property-immediate"></a> `immediate?` | `boolean` | call `fn` once now, with no previous value |

***

### Transform

The placement of a model in the federation, as the .ifcfed keeps it: it moves
point `a` of the model to point `b`, then turns it by `rxyzDeg` about `pivot`.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-a"></a> `a` | [`Vec3`](#vec3) | - |
| <a id="property-aframe"></a> `aFrame` | `"ModelGlobal"` \| `"ModelLocal"` | the frame of `a`: the model's global axes or its local ones |
| <a id="property-b"></a> `b` | [`Vec3`](#vec3) | - |
| <a id="property-pivot"></a> `pivot` | [`Vec3`](#vec3) | - |
| <a id="property-rxyzdeg"></a> `rxyzDeg` | [`Vec3`](#vec3) | - |

***

### Unit

The length unit of the federation, as IFC names it: name METRE, prefix MILLI.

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
| <a id="property-id-3"></a> `id` | `string` |
| <a id="property-name-5"></a> `name` | `string` |

## Type Aliases

### ErrorCode

```ts
type ErrorCode = typeof ERROR_CODES[number];
```

One of ERROR_CODES.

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

## Variables

### ERROR\_CODES

```ts
const ERROR_CODES: readonly ["ABORTED", "INVALID_ARGUMENT", "NOT_FOUND", "NOT_ALLOWED", "NO_TRANSACTION", "NOT_SUPPORTED", "FAILED"];
```

The codes of a BonsaiError: what went wrong, for a program to test.

***

### SIGNALS

```ts
const SIGNALS: Record<SignalName, string>;
```

What each signal means, for a log and the reference.

## Functions

### bonsaiError()

```ts
function bonsaiError(
   code, 
   message, 
   __namedParameters?
): BonsaiError;
```

Makes a BonsaiError. A plugin throws one so the shell shows its message.

```ts
throw bonsaiError( 'NOT_FOUND', `no element ${ guid }` );
```

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `code` | \| `"ABORTED"` \| `"INVALID_ARGUMENT"` \| `"NOT_FOUND"` \| `"NOT_ALLOWED"` \| `"NO_TRANSACTION"` \| `"NOT_SUPPORTED"` \| `"FAILED"` |
| `message` | `string` |
| `__namedParameters?` | \{ `cause?`: `unknown`; `operation?`: `string` \| `null`; \} |
| `__namedParameters.cause?` | `unknown` |
| `__namedParameters.operation?` | `string` \| `null` |

#### Returns

[`BonsaiError`](#bonsaierror)

***

### createProject()

```ts
function createProject(engine?): Project;
```

With an engine, its viewer draws the project and follows it.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `engine?` | [`Engine`](engine.md#engine) \| `null` | `null` |

#### Returns

[`Project`](#project)

***

### errorData()

```ts
function errorData(error): ErrorData;
```

Plain data, for a log.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `error` | [`BonsaiError`](#bonsaierror) |

#### Returns

[`ErrorData`](#errordata)

***

### isBonsaiError()

```ts
function isBonsaiError(value): value is BonsaiError;
```

true for a BonsaiError, also one from another copy of the library.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `value` | `unknown` |

#### Returns

`value is BonsaiError`

***

### isDirty()

```ts
function isDirty(project): boolean;
```

Whether the project changed since the last save or open: its saved branch,
or the IFC file of a model.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](#project) |

#### Returns

`boolean`

***

### off()

```ts
function off<K>(
   project, 
   name, 
   fn
): void;
```

Removes a function that on() added.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-k"></a> `K` *extends* [`SignalName`](#signalname) |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](#project) |
| `name` | `K` |
| `fn` | (`payload`) => `void` |

#### Returns

`void`

***

### on()

```ts
function on<K>(
   project, 
   name, 
   fn
): () => void;
```

Calls `fn` with the payload of each signal `name`. Returns the function
that stops it.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-k-1"></a> `K` *extends* [`SignalName`](#signalname) |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](#project) |
| `name` | `K` |
| `fn` | (`payload`) => `void` |

#### Returns

() => `void`

***

### once()

```ts
function once<K>(
   project, 
   name, 
   fn
): () => void;
```

Calls `fn` at the next signal `name` only. Returns what removes it before.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-k-2"></a> `K` *extends* [`SignalName`](#signalname) |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](#project) |
| `name` | `K` |
| `fn` | (`payload`) => `void` |

#### Returns

() => `void`

***

### same()

```ts
function same(a, b): boolean;
```

Arrays compare item by item, so a selector may return [ a, b ].

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `a` | `unknown` |
| `b` | `unknown` |

#### Returns

`boolean`

***

### subscribe()

```ts
function subscribe<T>(
   project, 
   selector, 
   fn, 
   __namedParameters?
): () => void;
```

`selector( project )` picks a part; `fn( part, previous )` runs when it
changes. Returns the function that stops it.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t-1"></a> `T` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](#project) |
| `selector` | (`project`) => `T` |
| `fn` | (`next`, `previous`) => `void` |
| `__namedParameters?` | [`SubscribeOptions`](#subscribeoptions)\<`T`\> |

#### Returns

() => `void`

***

### update()

```ts
function update(project, recipe): boolean;
```

The recipe changes the draft, or returns a whole new { saved, current }.
Returns true when the project changed. A change of `saved` counts a
revision.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](#project) |
| `recipe` | (`draft`) => `void` \| [`ProjectData`](#projectdata) |

#### Returns

`boolean`
