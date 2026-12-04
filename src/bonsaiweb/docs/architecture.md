<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture

Bonsai Web is a browser library of plain data and functions. A **project** is one record of data. An **engine** draws it in a WebGPU viewer and opens its IFC files. The functions of each domain change the project. A shell (the GUI) is optional: it is one more caller of the same functions, as a script, a test or an agent is.

This page is the one description of the structure. [getting-started.md](getting-started.md) shows it in use. [reference/](reference/README.md) lists each function and operation.

## Rules

1. **Data and functions.** There are no classes and no `this`. A function takes the project first: `setColor( project, ids, color )`. A module keeps no state of its own: what a project needs is in the project.
2. **One record, two branches.** `project.saved` is what a project writes to its files, and nothing else. `project.current` is what is true now and is never written. Every value a panel shows is in one of them.
3. **The UI follows the data.** A panel shows `saved` and `current` with `subscribe`, and changes them with functions or operations. It keeps no copy of its own.
4. **The viewer follows `project.saved`.** No function tells the viewer to hide or to paint. It changes `saved`, and the engine draws the difference.
5. **Signals are for occurrences.** A signal says that something happened and is not data: a model finished loading, a save was written, a failure had no caller. Never use a signal for a value: put it in `current`.
6. **One name for each thing.** A model is its `modelId`. An element is its GlobalId. The viewer's own numbers (`sourceId`, `objectId`) stay in the engine.
7. **Pay for what you use.** The package has no side effects, so a bundler keeps only the functions a page imports. The heavy parts load only when used: ifcopenshell the first time an IFC file opens, zip code with a zip, the GUI with the shell. Undo, storage and the catalog are their own entries.

## Folders

Each folder of `src/` imports only the folders above it in this list. `tests/package/guards.test.ts` checks it.

| Folder | What it holds | Imports |
| --- | --- | --- |
| `project/` | The project record, `update`, `subscribe`, signals, errors, paths; `files/`: the `.ifcfed`, the files of a project, zips | nothing |
| `ifc/` | The only code that imports ifcopenshell: elements, spatial tree, georeferencing, the convert worker | project |
| `engine/` | The viewer, the open IFC files, the worker; `reconcile` draws the saved branch | project, ifc |
| `undo/` | Steps, undo and redo | project, engine |
| `storage/` | Where a project is written: a folder on disk, the origin private file system, a download | project, engine |
| `catalog/` | Operations: functions with a name, a label and checked arguments | project, engine |
| `model/`, `object/`, `view/` | The domains: plain functions over the project, and each domain's `operations.ts` | project, ifc, engine |
| `testing/` | A fake viewer and a test project, for the tests of a plugin | project, engine, catalog |
| `shell/` | The GUI: layout, ribbon, panels, plugins, drops, keyboard | every folder |

A domain never imports another domain. The catalog reaches the domains by dynamic import only, so `run( project, 'object.setColor' )` loads the object domain the first time it runs.

## The project

```ts
interface Project {
	saved: Saved;        // .ifcfed and .bonsaiweb.json: models, groups, views, object states, render, plugins
	current: Current;    // never written: loaded models, selection, active element, camera, measure, undo counts
	revision: number;    // counts the changes of saved
	engine: Engine | null;
	watchers; listeners; attached;    // for subscribe, on and attach; do not touch
}
```

`createProject( engine )` makes one. With an engine, the engine attaches to it and draws it. With no engine (`createProject()`), the project is data only: a test, a worker or a server can use it.

**Changes.** `update( project, ( draft ) => { draft.saved.render.background = '#fff'; } )` is the only write. The recipe changes a draft; `update` makes the next value and copies only the parts that changed. The value of `saved` and `current` is never changed in place, so a reference is a snapshot: undo keeps references, and a comparison of two values ends at `===` for each part that did not change.

**Following.** `subscribe( project, selector, fn, { immediate } )` calls `fn( next, previous )` when the part that `selector` picks changes. It returns the function that stops. A selector may return an array: it compares item by item, so `( p ) => [ p.current.selection, p.saved.objects ]` is one subscription.

**Attachments.** A feature that needs its own data per project keeps it in `project.attached`, by key: undo keeps its history there, the catalog the operations a plugin added. A module keeps nothing at the top level.

## The engine

`createEngine( container, options )` loads the viewer scripts, makes the viewer in `container`, and starts the convert worker. It rejects with `NOT_SUPPORTED` in a browser with no WebGPU. `createEngine( null )` is headless: IFC files open as live files, and nothing is drawn.

The engine follows `project.saved`. Each change goes to `reconcile( previous, next )`, in order, which applies the difference: the unit, the false origin, model transforms, visible models and objects, colours and render settings. `drawn( project, modelId )` resolves once a model is drawn; `settled( engine )` once every change so far is on screen.

From the viewer to the project: a click, a box selection or a finished draw changes `project.current` (the selection, the active element, a model's `drawn` flag) and may emit a signal.

## Domains

A domain is a folder of functions that take the project first. There are three:

| Domain | What it holds |
| --- | --- |
| `model` | Load, create, place, hide and group models; open and clear a project |
| `object` | Select, hide, colour and describe elements |
| `view` | The camera, overlays, shading, sections, snapshots, named views, the unit and the false origin, the pointer mode, the measurement, the preferences |

All three are in the main entry:

```js
import { isolate, selectByClass, setColor } from '@aeco-dev/bonsaiweb';

await selectByClass( project, 'IfcWall' );
await setColor( project, undefined, '#d04040' );    // no ids: the selection
await isolate( project );
```

An id list (`Ids`) holds GlobalIds or the viewer's object ids, mixed. With no ids, a function acts on the selection. A function that reads IFC data loads the IFC layer by itself.

## Operations

An operation is a domain function with a name, a label and checked arguments. Only callers that work by name need one: the ribbon, a terminal, an agent.

```js
export const objectSetColor = defineOperation( {
	id: 'object.setColor',
	label: 'Set Color',
	description: 'Paint objects with one colour.',
	undoable: true,
	params: { ids: p.ids().optional(), color: p.color() },
	available: needsViewer,
	run: ( project, { ids, color } ) => setColor( project, ids, color ),
} );
```

- The `params` are written once. The run-time check, the TypeScript type of the arguments and the JSON Schema an agent reads all come from them.
- `run( project, id, args )` finds the operation, checks the arguments, asks `available`, and runs it. With undo attached, an `undoable` run is one step.
- `agentTools( project )` gives the operations as tools with a JSON Schema; `callTool( project, name, args )` runs one and never throws.
- A plugin adds its own with `addOperations( project, operations )`, which returns the function that takes them out.

## Undo

Undo is its own entry, for a page that wants it: `attachUndo( project )`. From then on, each change of `project.saved` is a step. `step( project, label, fn )` makes the changes in `fn` one step, and records the edits of the live IFC files in an ifcopenshell transaction: undo reverts them, and a step that throws puts the files back. An IFC edit outside a step cannot be undone.

Models load and close outside the history. Opening a project forgets every step. `project.current.undo` counts the steps, so a button follows it with `subscribe`.

## Errors

The library throws one kind of error: a `BonsaiError`, an `Error` with a `code` and the `operation` that failed.

| Code | When |
| --- | --- |
| `ABORTED` | The user cancelled, or the signal aborted |
| `INVALID_ARGUMENT` | An argument is wrong |
| `NOT_FOUND` | No element, model, view or plugin has that id |
| `NOT_ALLOWED` | It cannot run in this state |
| `NO_TRANSACTION` | An IFC write outside a step |
| `NOT_SUPPORTED` | The browser cannot do it: no WebGPU for the viewer |
| `UNKNOWN_OPERATION` | No operation has that id |
| `FAILED` | Any other error: `cause` has it |

A caller catches it. Where there is no caller (a click in the viewer, a background load), the failure becomes the `error` signal. `errorData( error )` gives it as plain data for a log or an agent.

## Signals

`on( project, name, fn )` returns the function that stops; `once` and `off` are there too. The signals, with their payloads, are in [reference/signals.md](reference/signals.md). `SIGNALS` says what each one means.

## Save and open

A project is files: the `.ifcfed` (the federation, read by the desktop app too), `<name>.bonsaiweb.json` (views, object states, render settings, sections, plugin data) and the models. [ifcfed.md](ifcfed.md) describes them.

- `openProject( project, source )` opens `{ path, bytes }` entries: a dropped folder, the files of a zip, or a connector's files. `loadModel( project, source )` takes a File or a URL and picks the opener: `.ifc`, `.ifcview`, `.ifcfed` or `.zip`.
- `saveProjectZip( project )` gives the project as one zip; `writeProject( project, storage )` writes the project to a storage: `fileSystemStorage()`, `opfsStorage()` or `downloadStorage()`.
- `isDirty( project )` compares with the last save or open. `autosave( project, storage )` copies unsaved work a few seconds after each change.

## Plugins

A plugin is data: `definePlugin( { id, name, saved, operations, panels, ribbon, drop, setup } )`. Its operations and panels are dynamic imports, so a plugin costs nothing until the shell shows it.

- Its saved data is `project.saved.plugins[ id ] = { version, data }`. `pluginSaved( project, plugin )` reads it, and gives `saved.initial` when the file was written by another version. `setPluginSaved` writes it: it is part of the project file, and undo covers it.
- Its working data is `project.current.plugins[ id ]`: `pluginCurrent` and `setPluginCurrent`.
- Its ribbon group names operations and panels; the labels come from the operations.

[plugins.md](plugins.md) writes one, step by step.

## The shell

```js
const shell = createShell( document.body, { ui, ribbon } );
const engine = await createEngine( shell.canvas );
const project = createProject( engine );
attachUndo( project );
await showProject( shell, project, { plugins, storage: fileSystemStorage() } );
```

`createShell` draws the page before the viewer loads, so the page shows at once. `showProject` connects it to the project: the ribbon runs operations and follows `current`, the panels mount, a drop opens files into the project, and the keyboard shortcuts and the unsaved-changes prompt start.

A panel is `definePanel( { id, spec, mount } )`. `mount( { project, shell, run, watch, onCleanup } )` returns `{ root, destroy }`. `watch` is `subscribe` that stops with the panel. A panel shows docked (`spec`), in a dialog (`dialog`), or draws itself (no root). [example-app.md](example-app.md) shows the example application.

## The package

Each entry is one module of `dist/`, with its declarations in `types/`:

| Import | Holds |
| --- | --- |
| `@aeco-dev/bonsaiweb` | The project, the engine and the three domains |
| `@aeco-dev/bonsaiweb/undo` | Steps, undo and redo |
| `@aeco-dev/bonsaiweb/storage` | Storages, save, autosave |
| `@aeco-dev/bonsaiweb/ifc` | The IFC helpers |
| `@aeco-dev/bonsaiweb/catalog` | Operations, `run`, agent tools |
| `@aeco-dev/bonsaiweb/shell` | The GUI |
| `@aeco-dev/bonsaiweb/testing` | A fake viewer and a test project |
| `@aeco-dev/bonsaiweb/bonsai.css` | The styles of the shell |

The code the entries share is in `chunk-*.js`. Each dependency is imported by URL, so a page needs no import map. [distribution.md](distribution.md) has the details.

While the version is `0.x`, a patch release changes no exported name, and a minor release can: [CHANGELOG.md](../CHANGELOG.md) then says what to change.

## Tests that keep this

| Test | What it keeps |
| --- | --- |
| `tests/package/guards.test.ts` | No class, no `this`, no `any`, no module-level mutable state; the folder layers; the main entry reaches no IFC library, zip, undo, catalog, storage or GUI |
| `tests/package/package.test.ts` | Each export of `package.json` has its build entry and its declarations |
| `npm run size` | Each entry within its gzip budget (`scripts/size-budget.json`) |
| `npm run docs:check` | The reference is what the code says |
| `npm run test:ui` | The example app in a browser: boot, ribbon, panels, settings, measure, a plugin |
| `npm run test:cdn` | `docs/examples/headless.html` on a release build, with its dependencies from the CDN |
