# `history`

Undo and redo the steps of the session.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`history.redo`](#historyredo) | Redo |
| [`history.undo`](#historyundo) | Undo |

## `history.redo`

Redo (action). Make the last undone step again. Returns the id of the operation done again.

Returns `string | null`: the id of the operation made again.

```js
await bonsai.ops.run( 'history.redo' );
```

## `history.undo`

Undo (action). Undo the last step: a change of the project, of an IFC file or of a plugin. Returns the id of the operation undone.

Returns `string | null`: the id of the operation undone.

```js
await bonsai.ops.run( 'history.undo' );
```
