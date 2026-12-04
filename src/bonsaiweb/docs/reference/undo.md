# undo

Undo, for a page that wants it.

```ts
attachUndo( project );
await step( project, 'Paint walls', async () => {
    await setColor( project, walls, '#ff0000' );
    await isolate( project, walls );
} );
undo( project );                 // both changes go back as one step
```

Once attached, each change of project.saved is a step, and a step()
makes the changes made in it one step. A step also records the edits of
the live IFC files in an ifcopenshell transaction: undo reverts them, and
a step that throws puts the files back as they were. An IFC edit outside
a step cannot be undone.

Models load and close outside the history: a change that adds or removes
a model is no step, and undo keeps the models that are there now. Opening
a project forgets every step. project.current.undo counts the steps.

Import it from `@aeco-dev/bonsaiweb/undo`.

## Interfaces

### UndoChange

A change outside the saved branch and the IFC files: a plugin's own data.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-redo"></a> `redo` | () => `void` | makes the change again |
| <a id="property-undo"></a> `undo` | () => `void` | puts the data back as it was before the change |

## Functions

### addUndo()

```ts
function addUndo(project, change): void;
```

Adds a change made outside the saved branch and the IFC files to the step
that runs. Outside a step it cannot be undone.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `change` | [`UndoChange`](#undochange) |

#### Returns

`void`

***

### attachUndo()

```ts
function attachUndo(project, __namedParameters?): () => void;
```

Records the steps of a project from now on. Returns the function that
stops; attaching again returns the same one.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `__namedParameters?` | \{ `limit?`: `number`; \} |
| `__namedParameters.limit?` | `number` |

#### Returns

() => `void`

***

### clearUndo()

```ts
function clearUndo(project): void;
```

Forgets every step.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`void`

***

### redo()

```ts
function redo(project): string | null;
```

Redoes the last undone step. Returns its label, or null when there is none or
a step runs.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`string` \| `null`

***

### step()

```ts
function step<T>(
   project, 
   label, 
   fn
): Promise<T>;
```

Runs `fn` as one undo step. A step inside a step joins the outer one.
Without undo attached, it runs `fn`.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `label` | `string` |
| `fn` | () => `T` \| `Promise`\<`T`\> |

#### Returns

`Promise`\<`T`\>

***

### undo()

```ts
function undo(project): string | null;
```

Undoes the last step. Returns its label, or null when there is none or a
step runs.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`string` \| `null`
