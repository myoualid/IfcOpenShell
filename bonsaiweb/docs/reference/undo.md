# undo

Undo and redo. step() is the one way to edit IFC data: undo reverts the
edits of a step as one.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### addUndo()

```ts
function addUndo(context, change): void;
```

Adds a change made outside the context data and the IFC files to the step
that runs now. Outside a step, the change cannot be undone.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `change` | [`UndoChange`](#undochange) |

#### Returns

`void`

#### Example

```ts
import { addUndo, attachUndo, createContext, step, undo } from '@aeco-dev/bonsaiweb';

const context = createContext();
attachUndo( context );

// a change outside the context, in a step: undo calls undo(), redo calls redo()
const markers: string[] = [];
await step( context, 'Add a marker', () => {

	markers.push( 'A' );
	addUndo( context, { undo: () => markers.pop(), redo: () => markers.push( 'A' ) } );

} );
undo( context );
console.log( markers );   // []
```

***

### attachUndo()

```ts
function attachUndo(context, options?): () => void;
```

Records the steps of a context from now on. Returns a function that stops the
recording. A second call returns the same function.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `options?` | \{ `limit?`: `number`; \} | `limit`: the most undo steps it keeps (50) |
| `options.limit?` | `number` | - |

#### Returns

() => `void`

#### Example

```ts
import { attachUndo, createContext, createEngine, loadModel, redo, setColor, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const detach = attachUndo( context, { limit: 100 } );
await loadModel( context, '/model.ifc' );

await setColor( context, '#d04040', '2O2Fr$t4X7Zf8NOew3FLOH' );
console.log( undo( context ) );   // 'Set Color'
console.log( redo( context ) );   // 'Set Color'
detach();
```

***

### clearUndo()

```ts
function clearUndo(context): void;
```

Forgets every step.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`void`

#### Example

```ts
import { attachUndo, clearUndo, createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

clearUndo( context );
console.log( context.undo );   // { undo: 0, redo: 0 }
```

***

### redo()

```ts
function redo(context): string | null;
```

Redoes the last undone step. Returns its label, or null when there is no step
or when a step is running.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`string` \| `null`

#### Example

```ts
import { attachUndo, createContext, createEngine, hideAll, loadModel, redo, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

await hideAll( context );
undo( context );
console.log( redo( context ) );   // 'Hide All'; null when there is nothing to redo
```

***

### runOperation()

```ts
function runOperation<A, R>(
   context, 
   operation, 
   ...args
): Promise<Awaited<R>>;
```

Runs an operation: it calls `available` first, then runs it. An undoable
operation is one step.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a"></a> `A` *extends* `unknown`[] |
| <a id="type-parameter-r"></a> `R` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `operation` | ((`context`, ...`args`) => `R`) & [`OperationInfo`](context.md#operationinfo) |
| ...`args` | `A` |

#### Returns

`Promise`\<`Awaited`\<`R`\>\>

#### Throws

a `BonsaiError`: `NOT_ALLOWED` with the reason when it cannot run now, or what the operation threw, with the operation's id

#### Example

```ts
import { attachUndo, createContext, createEngine, isBonsaiError, loadModel, runOperation, setColor } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

try {

	// checks available() first, then runs as one undo step
	await runOperation( context, setColor, '#d04040', '2O2Fr$t4X7Zf8NOew3FLOH' );

} catch ( error ) {

	if ( isBonsaiError( error ) && error.code === 'NOT_ALLOWED' ) console.log( error.message );

}
```

***

### step()

```ts
function step<T>(
   context, 
   label, 
   fn
): Promise<T>;
```

Runs `fn` as one step: the way to edit IFC data. The step marks each live
file that `fn` changed as edited, so a save writes it and the panels read
it again. If `fn` throws, the IFC changes are reverted. With undo
attached, the step is one undo step. A step inside a step joins the outer
one.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `label` | `string` |
| `fn` | () => `T` \| `Promise`\<`T`\> |

#### Returns

`Promise`\<`T`\>

#### Example

```ts
import { attachUndo, createContext, createEngine, editPset, liveFile, loadModel, openLiveFile, step, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
await openLiveFile( context, modelId );

// each IFC edit goes in a step: one undo step, and the file is marked edited
const wall = liveFile( context, modelId )!.byType( 'IfcWall' )[ 0 ];
await step( context, 'Set fire rating', () => editPset( wall, 'Pset_WallCommon', { FireRating: 'REI60' } ) );
undo( context );   // the property is as before
```

***

### undo()

```ts
function undo(context): string | null;
```

Undoes the last step. Returns its label, or null when there is no step or
when a step is running.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`string` \| `null`

#### Example

```ts
import { attachUndo, createContext, createEngine, hideAll, loadModel, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

await hideAll( context );
console.log( undo( context ) );   // 'Hide All'; null when there is nothing to undo
```

***

### undoHistory()

```ts
function undoHistory(context): object;
```

The labels of the steps that undo and redo can take, oldest first.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`object`

| Name | Type |
| ------ | ------ |
| `redos` | `string`[] |
| `undos` | `string`[] |

#### Example

```ts
import { attachUndo, createContext, createEngine, hideAll, loadModel, undo, undoHistory } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

await hideAll( context );
undo( context );
console.log( undoHistory( context ) );   // { undos: [], redos: [ 'Hide All' ] }
```

## Interfaces

### UndoChange

A change to something that is not the context data or an IFC file, for
example the objects of a plugin. addUndo() records it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-redo"></a> `redo` | () => `void` | makes the change again |
| <a id="property-undo"></a> `undo` | () => `void` | puts the data back as it was before the change |
