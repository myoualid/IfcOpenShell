# operations

The operations: the functions of the library as a user does them, with a
label, when each can run, and whether it is one undo step. The ribbon,
the panels and the plugins run them; a page can call the functions
directly instead.

```ts
import { object, runOperation, view } from '@aeco-dev/bonsaiweb/operations';

await runOperation( project, object.setColor, { color: '#d04040' } );
await runOperation( project, view.fitAll );
```

Import it from `@aeco-dev/bonsaiweb/operations`.

## Namespaces

- [measure](namespaces/measure.md)
- [model](namespaces/model.md)
- [object](namespaces/object.md)
- [pointer](namespaces/pointer.md)
- [preferences](namespaces/preferences.md)
- [project](namespaces/project.md)
- [scene](namespaces/scene.md)
- [view](namespaces/view.md)
- [viewpoint](namespaces/viewpoint.md)

## Interfaces

### Operation

A function of the library as a user does it.

#### Type Parameters

| Type Parameter | Default type | Description |
| ------ | ------ | ------ |
| <a id="type-parameter-a"></a> `A` | `void` | what `run` takes after the project; `void` when nothing |
| <a id="type-parameter-r"></a> `R` | `unknown` | what `run` gives back |

#### Properties

| Property | Modifier | Type | Description |
| ------ | ------ | ------ | ------ |
| <a id="property-id"></a> `id` | `readonly` | `string` | `domain.verb` in camelCase: it names the operation in an error |
| <a id="property-label"></a> `label` | `readonly` | `string` | the text of its button, and the name of its undo step |
| <a id="property-undoable"></a> `undoable` | `readonly` | `boolean` | a run is one undo step, when undo is attached |

#### Methods

##### available()

```ts
available(project): string | true;
```

true when it can run now, or the reason it cannot

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](../project.md#project) |

###### Returns

`string` \| `true`

##### run()

```ts
run(project, args): R | Promise<R>;
```

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](../project.md#project) |
| `args` | `A` |

###### Returns

`R` \| `Promise`\<`R`\>

## Type Aliases

### OperationSpec

```ts
type OperationSpec<A, R> = Pick<Operation<A, R>, "id" | "label" | "run"> & Partial<Pick<Operation<A, R>, "undoable" | "available">>;
```

What [defineOperation](#defineoperation) takes: `undoable` and `available` are optional.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a-1"></a> `A` |
| <a id="type-parameter-r-1"></a> `R` |

***

### RunArgs

```ts
type RunArgs<A> = undefined extends A ? [args?: A] : [args: A];
```

The arguments of a run: none when the operation takes none, or when they are all optional.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a-2"></a> `A` |

## Functions

### defineOperation()

```ts
function defineOperation<A, R>(spec): Operation<A, R>;
```

Makes an operation.

```ts
export const setRating = defineOperation( {
    id: 'fire.setRating',
    label: 'Set Fire Rating',
    undoable: true,
    available: ( project ) => ( project.current.active ? true : 'select a wall' ),
    run: ( project, { rating }: { rating: string } ) => writeRating( project, rating ),
} );
await runOperation( project, setRating, { rating: 'REI60' } );
```

#### Type Parameters

| Type Parameter | Default type |
| ------ | ------ |
| <a id="type-parameter-a-3"></a> `A` | `void` |
| <a id="type-parameter-r-2"></a> `R` | `unknown` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `spec` | [`OperationSpec`](#operationspec)\<`A`, `R`\> |

#### Returns

[`Operation`](#operation)\<`A`, `R`\>

***

### needsEngine()

```ts
function needsEngine(project): string | true;
```

`available` for an operation that needs an engine, with or without a viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](../project.md#project) |

#### Returns

`string` \| `true`

***

### needsViewer()

```ts
function needsViewer(project): string | true;
```

`available` for an operation that needs the viewer.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](../project.md#project) |

#### Returns

`string` \| `true`

***

### runOperation()

```ts
function runOperation<A, R>(
   project, 
   operation, 
   ...__namedParameters
): Promise<R>;
```

Runs an operation: asks whether it can run, and runs it. An undoable one
is one undo step when undo is attached.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a-4"></a> `A` |
| <a id="type-parameter-r-3"></a> `R` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](../project.md#project) |
| `operation` | [`Operation`](#operation)\<`A`, `R`\> |
| ...`__namedParameters` | [`RunArgs`](#runargs)\<`A`\> |

#### Returns

`Promise`\<`R`\>

#### Throws

a `BonsaiError`: `NOT_ALLOWED` with the reason when it cannot run
now, or what the operation threw, with the operation's id
