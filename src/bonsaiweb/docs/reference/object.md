# `object`

Select, hide, colour and read the elements of the models.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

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

## `object.clearStyle`

Clear Colors (action, undoable). Remove every colour set with object.setColor.

```js
await bonsai.ops.run( 'object.clearStyle' );
```

## `object.describe`

Describe Element (query). Attributes, type, storey, property sets and quantity sets of one element. Without a pick it describes nothing.

| Argument | Type | |
| --- | --- | --- |
| `pick` (optional) | object { objectId, guid, modelId } | A pick, as bonsai.context.get().active gives it. |

Returns `ElementState`: what the properties panel shows.

```js
await bonsai.ops.run( 'object.describe' );
```

## `object.hideAll`

Hide All (action, undoable). Hide every object.

```js
await bonsai.ops.run( 'object.hideAll' );
```

## `object.isolate`

Isolate (action, undoable). Hide everything except these objects. Without ids, the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds |

```js
await bonsai.ops.run( 'object.isolate' );
```

## `object.list`

List Objects (query). The objects in the viewer: { objectId, guid, name, type, modelId }. hidden: true lists only the hidden ones. Empty until a model is drawn.

| Argument | Type | |
| --- | --- | --- |
| `hidden` (optional) | boolean | true lists only the objects that are hidden now |

Returns `Array<{ objectId: number, guid: string, name: string, type: string, modelId: string | null }>`: one row per element.

```js
await bonsai.ops.run( 'object.list' );
```

## `object.reveal`

Reveal GlobalId (action). Show, select and frame the element with this IFC GlobalId.

| Argument | Type | |
| --- | --- | --- |
| `guid` | string | IFC GlobalId |

```js
await bonsai.ops.run( 'object.reveal', { guid: 'guid' } );
```

## `object.select`

Select (action). Change the selection: set replaces it with these objects (an empty list clears it), add adds them, remove takes them out.

| Argument | Type | |
| --- | --- | --- |
| `ids` | ids | objectIds, or GlobalIds |
| `mode` (optional) | one of `set`, `add`, `remove` | how the ids change the selection |

```js
await bonsai.ops.run( 'object.select', { ids: [ guid ] } );
```

## `object.selectAll`

Select All (action). Select every object in the viewer, or deselect everything.

| Argument | Type | |
| --- | --- | --- |
| `action` (optional) | one of `select`, `deselect` | select or deselect everything |

```js
await bonsai.ops.run( 'object.selectAll' );
```

## `object.selectByClass`

Select By Class (action). Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }.

| Argument | Type | |
| --- | --- | --- |
| `ifcClass` | string | IfcWindow, or Window |

Returns `{ class: string, matched: number, selected: number }`: the IFC class, the elements of that class and those selected.

```js
await bonsai.ops.run( 'object.selectByClass', { ifcClass: 'ifcClass' } );
```

## `object.setActive`

Set Active Object (action). Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection.

| Argument | Type | |
| --- | --- | --- |
| `pick` | object { objectId, guid, modelId, type, name } | objectId, or guid with modelId. The viewer fills in the name and class when it can. |

```js
await bonsai.ops.run( 'object.setActive', { pick: {} } );
```

## `object.setColor`

Set Color (action, undoable). Paint objects with one colour, and remember it in the project. object.clearStyle removes every colour.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds. Without them, the selection. |
| `color` | color | #rrggbb |

```js
await bonsai.ops.run( 'object.setColor', { color: '#d04040' } );
```

## `object.setHidden`

Hide Objects (action, undoable). Hide or show objects, and remember it in the project. Without ids it acts on the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds |
| `hidden` (optional) | boolean | true hides, false shows |

```js
await bonsai.ops.run( 'object.setHidden' );
```

## `object.showAll`

Show All (action, undoable). Make every object visible again. Models hidden in the project stay hidden.

```js
await bonsai.ops.run( 'object.showAll' );
```

## `object.summarize`

Summarize Element (query). One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. object.describe gives the values.

| Argument | Type | |
| --- | --- | --- |
| `guid` (optional) | string | IFC GlobalId. Without it, the active element. |

Returns `{ guid: string, model: string, class: string, step: number, attrs: Record<string, string>, psets: string[] }`: the element in names only.

```js
await bonsai.ops.run( 'object.summarize' );
```
