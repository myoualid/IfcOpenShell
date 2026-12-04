# object

The object domain: the visibility, colour, selection and description of
the elements of a project.

Import it from `@aeco-dev/bonsaiweb`.

## Interfaces

### ObjectListRow

One element the viewer draws.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-guid"></a> `guid` | `string` | its GlobalId |
| <a id="property-modelid"></a> `modelId` | `string` \| `null` | the model it belongs to, or null for a mesh of no model |
| <a id="property-name"></a> `name?` | `string` | its Name |
| <a id="property-type"></a> `type?` | `string` | its IFC class |

***

### ObjectSummary

One element in names only, with its GlobalId and the file of its model.

#### Extends

- [`ElementSummary`](ifc.md#elementsummary)

#### Properties

| Property | Type | Description | Inherited from |
| ------ | ------ | ------ | ------ |
| <a id="property-attrs"></a> `attrs` | `Record`\<`string`, `string`\> | - | [`ElementSummary`](ifc.md#elementsummary).[`attrs`](ifc.md#property-attrs) |
| <a id="property-class"></a> `class` | `string` | - | [`ElementSummary`](ifc.md#elementsummary).[`class`](ifc.md#property-class) |
| <a id="property-guid-1"></a> `guid` | `string` | - | - |
| <a id="property-model"></a> `model` | `string` | the file name of its model | - |
| <a id="property-psets"></a> `psets` | `string`[] | - | [`ElementSummary`](ifc.md#elementsummary).[`psets`](ifc.md#property-psets) |
| <a id="property-step"></a> `step` | `number` | - | [`ElementSummary`](ifc.md#elementsummary).[`step`](ifc.md#property-step) |

## Type Aliases

### SelectMode

```ts
type SelectMode = "set" | "add" | "remove";
```

How select() changes the selection: it sets it, adds to it, or removes from it.

## Functions

### clearStyle()

```ts
function clearStyle(project): Promise<void>;
```

Removes every colour setColor gave.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`Promise`\<`void`\>

***

### describeObject()

```ts
function describeObject(project, pick?): Promise<ElementDescription>;
```

The attributes, storey, property sets and quantity sets of a pick (the
active element by default), as the properties panel shows them. With no
live file, what the viewer knows: its class and its name.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `pick?` | [`Pick`](project.md#pick) \| `null` | `project.current.active` |

#### Returns

`Promise`\<[`ElementDescription`](ifc.md#elementdescription)\>

***

### hideAll()

```ts
function hideAll(project): Promise<void>;
```

Hides every element of every model. One revision.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`Promise`\<`void`\>

***

### isolate()

```ts
function isolate(project, ids?): Promise<void>;
```

Hides everything except these objects. Without ids, the selection.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `ids?` | [`Ids`](engine.md#ids) |

#### Returns

`Promise`\<`void`\>

***

### listObjects()

```ts
function listObjects(project, __namedParameters?): Promise<ObjectListRow[]>;
```

The elements the viewer draws, once each; with hidden, only those hidden
now. Empty until a model is drawn, and with no viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters?` | \{ `hidden?`: `boolean`; \} |
| `__namedParameters.hidden?` | `boolean` |

#### Returns

`Promise`\<[`ObjectListRow`](#objectlistrow)[]\>

***

### reveal()

```ts
function reveal(project, guid): Promise<void>;
```

Shows, selects and frames the element with this GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `guid` | `string` |

#### Returns

`Promise`\<`void`\>

***

### select()

```ts
function select(
   project, 
   ids, 
   mode?
): void;
```

set replaces the selection (an empty list clears it), add adds, remove takes out.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `ids` | [`Ids`](engine.md#ids) | `undefined` |
| `mode?` | [`SelectMode`](#selectmode) | `'set'` |

#### Returns

`void`

***

### selectAll()

```ts
function selectAll(project, on?): Promise<void>;
```

Selects every object, or none with `on` false.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `on?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

***

### selectByClass()

```ts
function selectByClass(project, ifcClass): Promise<{
  class: string;
  matched: number;
  selected: number;
}>;
```

Selects every element of one IFC class of the live files: 'IfcWindow' or 'window'.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `ifcClass` | `string` |

#### Returns

`Promise`\<\{
  `class`: `string`;
  `matched`: `number`;
  `selected`: `number`;
\}\>

***

### setActive()

```ts
function setActive(project, pick): Promise<void>;
```

Makes an element active, as a click would, without changing the
selection. The viewer fills in its name and class when the pick has none.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `pick` | [`Pick`](project.md#pick) |

#### Returns

`Promise`\<`void`\>

***

### setColor()

```ts
function setColor(
   project, 
   ids, 
   color
): Promise<void>;
```

Paints objects with one colour (#rrggbb). Without ids, the selection.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `ids` | [`Ids`](engine.md#ids) \| `undefined` |
| `color` | `string` |

#### Returns

`Promise`\<`void`\>

***

### setHidden()

```ts
function setHidden(
   project, 
   ids?, 
   hidden?
): Promise<void>;
```

Hides objects, or shows them with hidden false. Without ids, the selection.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `ids?` | [`Ids`](engine.md#ids) | `undefined` |
| `hidden?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

***

### showAll()

```ts
function showAll(project): Promise<void>;
```

Every object visible again. Models hidden in the project stay hidden.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`Promise`\<`void`\>

***

### summarizeObject()

```ts
function summarizeObject(project, guid?): Promise<ObjectSummary>;
```

One element in names only: its class, STEP id, main attributes and the
names of its property sets. Without a GlobalId, the active element.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `guid?` | `string` |

#### Returns

`Promise`\<[`ObjectSummary`](#objectsummary)\>
