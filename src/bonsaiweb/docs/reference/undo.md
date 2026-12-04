<!-- This file was generated with the assistance of an AI coding tool. -->

# `undo`

Undo and redo: attach it to a project, and each operation run is one step.

```js
import { … } from '@aeco-dev/bonsaiweb/undo';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addUndo`](#addundo) | Adds a change made outside the saved branch and the IFC files to the step that runs. |
| [`attachUndo`](#attachundo) | Records the steps of a project from now on. |
| [`clearUndo`](#clearundo) | Forgets every step. |
| [`redo`](#redo) |  |
| [`step`](#step) | Runs `fn` as one undo step. |
| [`undo`](#undo) | Undoes the last step. |

### `addUndo`

```ts
addUndo(project: Project, change: UndoChange): void
```

Adds a change made outside the saved branch and the IFC files to the step that runs. Outside a step it cannot be undone.

### `attachUndo`

```ts
attachUndo(project: Project, { limit }?: { limit?: number | undefined; }): () => void
```

Records the steps of a project from now on. Returns the function that stops; attaching again returns the same one.

### `clearUndo`

```ts
clearUndo(project: Project): void
```

Forgets every step.

### `redo`

```ts
redo(project: Project): string | null
```

### `step`

```ts
step<T>(project: Project, label: string, fn: () => T | Promise<T>): Promise<T>
```

Runs `fn` as one undo step. A step inside a step joins the outer one. Without undo attached, it runs `fn`.

### `undo`

```ts
undo(project: Project): string | null
```

Undoes the last step. Returns its label, or null when there is none or a step runs.

## Operations

Run one by name with `run( project, id, args )` from `@aeco-dev/bonsaiweb/catalog`. A ribbon button, a terminal and an agent call them so.

| Operation | |
| --- | --- |
| [`history.redo`](#historyredo) | Redo |
| [`history.undo`](#historyundo) | Undo |

### `history.redo`

Redo (action). Make the last undone step again. Returns { label } of the step.

```js
await run( project, 'history.redo' );
```

### `history.undo`

Undo (action). Undo the last step. Returns { label } of the step.

```js
await run( project, 'history.undo' );
```

## Types

`UndoChange`
