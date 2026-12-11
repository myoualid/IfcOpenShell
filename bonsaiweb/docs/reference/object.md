# object

Select, hide, show, isolate and colour elements.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### clearStyle()

```ts
function clearStyle(context): Promise<void>;
```

Removes every colour that setColor() gave.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { clearStyle, createContext, createEngine, loadModel, setColor } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await setColor( context, '#d04040', '2O2Fr$t4X7Zf8NOew3FLOH' );
await clearStyle( context );   // every element has the colour of its file again
```

***

### hideAll()

```ts
function hideAll(context): Promise<void>;
```

Hides every element of every model. It is one undo step.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, hideAll, loadModel, setHidden } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await hideAll( context );
await setHidden( context, '2O2Fr$t4X7Zf8NOew3FLOH', false );   // then show only this element
```

***

### isolate()

```ts
function isolate(context, ids?): Promise<void>;
```

Hides everything except these objects. With no ids, it acts on the selection.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `ids?` | [`Ids`](engine.md#ids) | `context.selection` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, isolate, loadModel, selectByClass } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await selectByClass( context, 'IfcDoor' );
await isolate( context );   // show the selection, hide all other elements
```

***

### listObjects()

```ts
function listObjects(context, options?): Promise<ObjectListRow[]>;
```

The elements the viewer draws, once each. With `hidden: true`, only the
elements that are hidden now. Empty until a model is drawn, and with no
viewer.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `options?` | \{ `hidden?`: `boolean`; \} | `hidden`: true gives only the hidden elements |
| `options.hidden?` | `boolean` | - |

#### Returns

`Promise`\<[`ObjectListRow`](#objectlistrow)[]\>

#### Example

```ts
import { createContext, createEngine, listObjects, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

for ( const row of await listObjects( context ) ) console.log( row.guid, row.type, row.name );
const hidden = await listObjects( context, { hidden: true } );   // only the hidden ones
```

***

### reveal()

```ts
function reveal(context, guid): Promise<void>;
```

Shows, selects and frames the element with this GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `guid` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, reveal } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await reveal( context, '2O2Fr$t4X7Zf8NOew3FLOH' );   // show, select and fit the element
```

***

### select()

```ts
function select(
   context, 
   ids, 
   mode?
): void;
```

Changes the selection. Mode 'set' replaces it (an empty list clears it),
'add' adds the elements, and 'remove' removes them.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `ids` | [`Ids`](engine.md#ids) | `undefined` |
| `mode?` | [`SelectMode`](#selectmode) | `'set'` |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, loadModel, select } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

select( context, [ '2O2Fr$t4X7Zf8NOew3FLOH', '1hOSvn6df7F8_7GcBWlRGQ' ] );   // replace
select( context, '0wVwSZ4ab4$ec6LsPzQTDF', 'add' );                          // add one
select( context, [] );                                                         // clear
```

***

### selectAll()

```ts
function selectAll(context, on?): Promise<void>;
```

Selects every object, or none with `on` false.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `on?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, selectAll } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await selectAll( context );          // every element
await selectAll( context, false );   // nothing
```

***

### selectByClass()

```ts
function selectByClass(context, ifcClass): Promise<{
  class: string;
  matched: number;
  selected: number;
}>;
```

Selects every element of an IFC class and of its subclasses. It reads the
classes from the element table of the viewer: no live file is necessary. The
class can be 'IfcWindow' or 'window'.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `ifcClass` | `string` |

#### Returns

`Promise`\<\{
  `class`: `string`;
  `matched`: `number`;
  `selected`: `number`;
\}\>

#### Example

```ts
import { createContext, createEngine, loadModel, selectByClass } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const result = await selectByClass( context, 'IfcWall' );   // also its subclasses
console.log( result.selected, 'walls are selected' );
```

***

### setActive()

```ts
function setActive(context, pick): Promise<void>;
```

Makes an element active, as a click would, without changing the
selection. The viewer fills in its name and class when the pick has none.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `pick` | [`Pick`](context.md#pick) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, setActive } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await setActive( context, { guid: '2O2Fr$t4X7Zf8NOew3FLOH' } );
console.log( context.active );   // { guid, modelId, name, type }: the properties panel shows it
```

***

### setColor()

```ts
function setColor(
   context, 
   color, 
   ids?
): Promise<void>;
```

Paints objects with one colour (#rrggbb). With no ids, it acts on the
selection.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `color` | `string` | `undefined` |
| `ids?` | [`Ids`](engine.md#ids) | `context.selection` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, selectByClass, setColor } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );                              // the selection
await setColor( context, '#40a040', '2O2Fr$t4X7Zf8NOew3FLOH' );    // one element
```

***

### setHidden()

```ts
function setHidden(
   context, 
   ids?, 
   hidden?
): Promise<void>;
```

Hides objects, or shows them with `hidden` false. With no ids, it acts on the
selection.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | `undefined` |
| `ids?` | [`Ids`](engine.md#ids) | `context.selection` |
| `hidden?` | `boolean` | `true` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, loadModel, selectByClass, setHidden } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await selectByClass( context, 'IfcSlab' );
await setHidden( context );                                      // hide the selection
await setHidden( context, '2O2Fr$t4X7Zf8NOew3FLOH', false );     // show one element
```

***

### showAll()

```ts
function showAll(context): Promise<void>;
```

Shows every object again. Models that are hidden in the context stay hidden.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, hideAll, loadModel, showAll } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

await hideAll( context );
await showAll( context );   // every element of every model
```

## Interfaces

### ObjectListRow

One element the viewer draws.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-guid"></a> `guid` | `string` | its GlobalId |
| <a id="property-modelid"></a> `modelId` | `string` \| `null` | the model it belongs to, or null for a mesh that belongs to no model |
| <a id="property-name"></a> `name?` | `string` | its Name |
| <a id="property-type"></a> `type?` | `string` | its IFC class |

## Type Aliases

### SelectMode

```ts
type SelectMode = "set" | "add" | "remove";
```

How select() changes the selection: it sets it, adds to it, or removes from it.
