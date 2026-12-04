# `project`

Open, save and clear the project.

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` or the JSDoc typedef of an operation and run it again.

| Operation | |
| --- | --- |
| [`project.clear`](#projectclear) | New Project |
| [`project.describe`](#projectdescribe) | Describe Project |
| [`project.open`](#projectopen) | Open Project Files |
| [`project.save`](#projectsave) | Save Project |

## `project.clear`

New Project (action). Remove every model and start an empty, untitled project. Forgets the undo history, unless keepHistory: a view that reloads its own model (the library preview) keeps it.

| Argument | Type | |
| --- | --- | --- |
| `keepHistory` (optional) | boolean | keep the undo history |

```js
await bonsai.ops.run( 'project.clear' );
```

## `project.describe`

Describe Project (query). What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.

Returns `{ project: string, dirty: boolean, models: ModelSummary[], views: Array<{ id: string, name: string }>, selected: number, active: { guid: string, type: string | null, name: string | null } | null }`: the project in names and counts.

```js
await bonsai.ops.run( 'project.describe' );
```

## `project.open`

Open Project Files (action). Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene.

| Argument | Type | |
| --- | --- | --- |
| `entries` | array of object | the files, as [ { path, bytes } ] |
| `label` (optional) | string | the project name |

Returns `{ name: string, warnings: string[] }`: the name of the project, and what could not be read.

```js
await bonsai.ops.run( 'project.open', { entries: [] } );
```

## `project.save`

Save Project (action). Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }.

Returns `{ filename: string, warnings: string[] }`: the file written.

```js
await bonsai.ops.run( 'project.save' );
```
