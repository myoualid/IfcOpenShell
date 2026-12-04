<!-- This file was generated with the assistance of an AI coding tool. -->

# `object`

Select, hide, colour and read the elements of the models.

```js
import { … } from '@aeco-dev/bonsaiweb';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`clearStyle`](#clearstyle) | Removes every colour setColor gave. |
| [`describeObject`](#describeobject) | The attributes, storey, property sets and quantity sets of a pick (the active element by default), as the properties panel shows them. |
| [`hideAll`](#hideall) |  |
| [`isolate`](#isolate) | Hides everything except these objects. |
| [`listObjects`](#listobjects) | The objects of the viewer; with hidden, only those hidden now. |
| [`reveal`](#reveal) | Shows, selects and frames the element with this GlobalId. |
| [`select`](#select) | set replaces the selection (an empty list clears it), add adds, remove takes out. |
| [`selectAll`](#selectall) | Selects every object, or none with `on` false. |
| [`selectByClass`](#selectbyclass) | Selects every element of one IFC class of the live files: 'IfcWindow' or 'window'. |
| [`setActive`](#setactive) | Makes an object active, as a click would, without changing the selection: { objectId } or { guid, modelId }. |
| [`setColor`](#setcolor) | Paints objects with one colour (#rrggbb). |
| [`setHidden`](#sethidden) | Hides objects, or shows them with hidden false. |
| [`showAll`](#showall) | Every object visible again. |
| [`summarizeObject`](#summarizeobject) | One element in names only: its class, STEP id, main attributes and the names of its property sets. |

### `clearStyle`

```ts
clearStyle(project: Project): Promise<void>
```

Removes every colour setColor gave.

### `describeObject`

```ts
describeObject(project: Project, pick?: Pick | null): Promise<ElementDescription>
```

The attributes, storey, property sets and quantity sets of a pick (the active element by default), as the properties panel shows them. With no live file, what the viewer knows: its class and its name.

### `hideAll`

```ts
hideAll(project: Project): Promise<void>
```

### `isolate`

```ts
isolate(project: Project, ids?: Ids | undefined): Promise<void>
```

Hides everything except these objects. Without ids, the selection.

### `listObjects`

```ts
listObjects(project: Project, { hidden }?: { hidden?: boolean | undefined; }): Promise<ObjectListRow[]>
```

The objects of the viewer; with hidden, only those hidden now. Empty until a model is drawn, and with no viewer.

### `reveal`

```ts
reveal(project: Project, guid: string): Promise<void>
```

Shows, selects and frames the element with this GlobalId.

### `select`

```ts
select(project: Project, ids: Ids, mode?: SelectMode): void
```

set replaces the selection (an empty list clears it), add adds, remove takes out.

### `selectAll`

```ts
selectAll(project: Project, on?: boolean): Promise<void>
```

Selects every object, or none with `on` false.

### `selectByClass`

```ts
selectByClass(project: Project, ifcClass: string): Promise<{ class: string; matched: number; selected: number; }>
```

Selects every element of one IFC class of the live files: 'IfcWindow' or 'window'.

### `setActive`

```ts
setActive(project: Project, pick: Pick): Promise<void>
```

Makes an object active, as a click would, without changing the selection: { objectId } or { guid, modelId }. The viewer fills in its name and class.

### `setColor`

```ts
setColor(project: Project, ids: Ids | undefined, color: string): Promise<void>
```

Paints objects with one colour (#rrggbb). Without ids, the selection.

### `setHidden`

```ts
setHidden(project: Project, ids?: Ids | undefined, hidden?: boolean): Promise<void>
```

Hides objects, or shows them with hidden false. Without ids, the selection.

### `showAll`

```ts
showAll(project: Project): Promise<void>
```

Every object visible again. Models hidden in the project stay hidden.

### `summarizeObject`

```ts
summarizeObject(project: Project, guid?: string | undefined): Promise<ObjectSummary>
```

One element in names only: its class, STEP id, main attributes and the names of its property sets. Without a GlobalId, the active element.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`object.clearStyle`](#objectclearstyle) | Clear Colors |
| [`object.describe`](#objectdescribe) | Describe Element |
| [`object.hideAll`](#objecthideall) | Hide All |
| [`object.isolate`](#objectisolate) | Isolate |
| [`object.list`](#objectlist) | List Objects |
| [`object.reveal`](#objectreveal) | Reveal GlobalId |
| [`object.select`](#objectselect) | Select |
| [`object.selectAll`](#objectselectall) | Select All |
| [`object.selectByClass`](#objectselectbyclass) | Select By Class |
| [`object.setActive`](#objectsetactive) | Set Active Object |
| [`object.setColor`](#objectsetcolor) | Set Color |
| [`object.setHidden`](#objectsethidden) | Hide Objects |
| [`object.showAll`](#objectshowall) | Show All |
| [`object.summarize`](#objectsummarize) | Summarize Element |

### `object.clearStyle`

Clear Colors (action, undoable). Remove every colour set with object.setColor.

```js
await run( project, 'object.clearStyle' );
```

### `object.describe`

Describe Element (query). Attributes, type, storey, property sets and quantity sets of one element. Without a pick, the active element.

| Argument | Type | |
| --- | --- | --- |
| `pick` (optional) | object { objectId, guid, modelId, type, name } | a pick, as project.current.active gives it |

```js
await run( project, 'object.describe' );
```

### `object.hideAll`

Hide All (action, undoable). Hide every object.

```js
await run( project, 'object.hideAll' );
```

### `object.isolate`

Isolate (action, undoable). Hide everything except these objects. Without ids, the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds. Without them, the selection. |

```js
await run( project, 'object.isolate' );
```

### `object.list`

List Objects (query). The objects in the viewer: { objectId, guid, name, type, modelId }. hidden: true lists only the hidden ones. Empty until a model is drawn.

| Argument | Type | |
| --- | --- | --- |
| `hidden` (optional) | boolean | true lists only the objects that are hidden now Default `false`. |

```js
await run( project, 'object.list' );
```

### `object.reveal`

Reveal GlobalId (action). Show, select and frame the element with this IFC GlobalId.

| Argument | Type | |
| --- | --- | --- |
| `guid` | string | IFC GlobalId |

```js
await run( project, 'object.reveal', { guid: 'guid' } );
```

### `object.select`

Select (action). Change the selection: set replaces it with these objects (an empty list clears it), add adds them, remove takes them out.

| Argument | Type | |
| --- | --- | --- |
| `ids` | ids | objectIds, or GlobalIds |
| `mode` (optional) | one of `set`, `add`, `remove` | how the ids change the selection Default `"set"`. |

```js
await run( project, 'object.select', { ids: [ guid ] } );
```

### `object.selectAll`

Select All (action). Select every object in the viewer, or deselect everything.

| Argument | Type | |
| --- | --- | --- |
| `action` (optional) | one of `select`, `deselect` | Default `"select"`. |

```js
await run( project, 'object.selectAll' );
```

### `object.selectByClass`

Select By Class (action). Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }.

| Argument | Type | |
| --- | --- | --- |
| `ifcClass` | string | IfcWindow, or Window |

```js
await run( project, 'object.selectByClass', { ifcClass: 'ifcClass' } );
```

### `object.setActive`

Set Active Object (action). Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection.

| Argument | Type | |
| --- | --- | --- |
| `pick` | object { objectId, guid, modelId, type, name } | objectId, or guid with modelId |

```js
await run( project, 'object.setActive', { pick: {} } );
```

### `object.setColor`

Set Color (action, undoable). Paint objects with one colour, and remember it in the project. object.clearStyle removes every colour.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds. Without them, the selection. |
| `color` | color | #rrggbb |

```js
await run( project, 'object.setColor', { color: '#d04040' } );
```

### `object.setHidden`

Hide Objects (action, undoable). Hide or show objects, and remember it in the project. Without ids it acts on the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds. Without them, the selection. |
| `hidden` (optional) | boolean | true hides, false shows Default `true`. |

```js
await run( project, 'object.setHidden' );
```

### `object.showAll`

Show All (action, undoable). Make every object visible again. Models hidden in the project stay hidden.

```js
await run( project, 'object.showAll' );
```

### `object.summarize`

Summarize Element (query). One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. object.describe gives the values.

| Argument | Type | |
| --- | --- | --- |
| `guid` (optional) | string | IFC GlobalId. Without it, the active element. |

```js
await run( project, 'object.summarize' );
```

## Types

`ObjectListRow`, `ObjectSummary`, `SelectMode`
