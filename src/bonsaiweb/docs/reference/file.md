# `file`

Open, save and clear the project.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`file.clear`](#fileclear) | New Project |
| [`file.describe`](#filedescribe) | Describe Project |
| [`file.open`](#fileopen) | Open Project Files |
| [`file.save`](#filesave) | Save Project |

## `file.clear`

New Project (action). Remove every model and start an empty, untitled project. Forgets the undo history, unless keepHistory: a view that reloads its own model (the library preview) keeps it.

| Argument | Type | |
| --- | --- | --- |
| `keepHistory` (optional) | boolean | keep the undo history |

```js
await bonsai.ops.run( 'file.clear' );
```

## `file.describe`

Describe Project (query). What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.

```js
await bonsai.ops.run( 'file.describe' );
```

## `file.open`

Open Project Files (action). Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene.

| Argument | Type | |
| --- | --- | --- |
| `entries` | array of object | the files, as [ { path, bytes } ] |
| `label` (optional) | string | the project name |

```js
await bonsai.ops.run( 'file.open', { entries: [] } );
```

## `file.save`

Save Project (action). Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }.

```js
await bonsai.ops.run( 'file.save' );
```
