<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture

This page is the one description of the structure, for a contributor. [philosophy.md](philosophy.md) has the principles and the tests that keep them; [getting-started.md](getting-started.md) shows the library in use; [the reference](reference/README.md) lists each export.

## The shape

A **project** is one record of plain data. The functions of the **domains** change it with `update()`. The **engine** follows the saved branch and draws it in the viewer; what the user does in the viewer comes back into the current branch. The **shell**, a script and a test are callers of the same functions.

```text
            callers: a script, a test, the shell, a plugin
                 │ functions and operations
                 ▼
   ┌──────── project ────────┐        update() is the only write
   │ saved      current      │        subscribe() and on() follow it
   └───┬──────────────▲──────┘
       │ each change  │ clicks, draws, loads
       ▼              │
            engine: the viewer, the live IFC files, the worker
```

## The layers

Each folder of `src/` imports only the folders above it in this table. A domain never imports another domain. A folder imports the modules of another folder, never its `index.ts`. `tests/package/guards.test.ts` checks both.

| Folder | Imports |
| --- | --- |
| `project/` | nothing |
| `ifc/` | project |
| `engine/` | project, ifc (by dynamic import only) |
| `undo/`, `storage/`, `testing/` | project, engine |
| `model/`, `object/`, `view/` | project, ifc, engine |
| `operations/` | project, engine, the domains |
| `shell/` | every folder |

## The package

`src/index.ts` is the one entry: it re-exports the `index.ts` of each folder. No module runs code on import, so a bundler keeps only what a page uses. What is heavy loads by dynamic import:

| What | Loads when | Through |
| --- | --- | --- |
| ifcopenshell and the IFC layer | A page first reads IFC data, or an `.ifc` opens | `ifc/helpers.ts`, `engine/access.ts` (`loadIfcLayer`) |
| The shell, the gui and the layout | The first `createShell()` | `shell/load.ts` |
| Each built-in panel | The shell mounts it | `shell/panels/index.ts` (`BUILT_IN_PANELS`) |
| Zip code | A zip opens, or a save writes one | `model/project.ts`, `storage/save.ts` |
| The viewer scripts and wasm | `createEngine()` with a container | `engine/load-viewer.ts` |

`scripts/size.mjs` builds four real pages (a viewer, an editor, the full app, a headless reader) and checks what each downloads at once and on use.

## The parts

Each part has the same sections: what it is for, its public API, what is internal, its lifecycle, what it matches in the desktop BonsaiViewer, what it depends on, and its tests.

### project

- **Purpose.** The data of a project and the ways to change and follow it: `createProject`, `update`, `subscribe`, signals, errors, and `files/`, which reads and writes the `.ifcfed`, the `.bonsaiweb.json` and zips.
- **Public API.** `Project`, `Saved`, `Current` and their parts; `createProject`, `update`, `subscribe`, `same`, `isDirty`; `on`, `once`, `off`, `SIGNALS`; `bonsaiError`, `isBonsaiError`, `errorData`, `ERROR_CODES`.
- **Internal.** `project.watchers`, `project.listeners`, `project.attached` (where a part keeps its own data for a project: undo keeps its history there).
- **Lifecycle.** `createProject( engine )` makes the record and attaches the engine. `update( project, recipe )` makes the next `saved` and `current` and copies only the parts that change, so a reference is a snapshot and a comparison ends at `===` for each part that did not change. Then the watchers run.
- **Desktop.** `saved.federation` is the `.ifcfed` that BonsaiViewer reads and writes, field for field ([ifcfed.md](ifcfed.md)).
- **Depends on.** Nothing.
- **Tests.** `tests/project/`.

### ifc

- **Purpose.** The only code that imports ifcopenshell: elements, property sets, the spatial tree, georeferencing, and the convert worker (`worker.ts`), which streams the geometry of an `.ifc`.
- **Public API.** The helpers of `helpers.ts`, each async: `describeElement`, `psetValues`, `editPset`, `spatialTree`, `georefOf`, `openIfc`…, and their result types.
- **Internal.** `layer.ts`, the module the helpers and the engine load; the sync implementations in `element.ts`, `file.ts`, `spatial.ts`, `georef.ts`, `stream.ts`.
- **Lifecycle.** Nothing loads until a helper is called; then `layer.ts` and ifcopenshell load once for the page.
- **Desktop.** The convert worker writes the geometry in the `.ifcview` format of the desktop viewer.
- **Depends on.** project; the `ifcopenshell` package.
- **Tests.** `tests/ifc/`, on the IFC files of `app/files/ifc/`.

### engine

- **Purpose.** What draws a project and opens its files: the viewer, the live IFC files and their bytes, the convert worker.
- **Public API.** `createEngine`, `destroyEngine`, `whenDrawn`, `whenSettled`; `liveFile`, `findEntity`, `markFileEdited`; `Engine` (`alive`, `container`), `EngineOptions`, `ViewCache`.
- **Internal.** Every other field of `Engine`, `EngineModel`, the viewer API (`viewer-api.ts`) and the viewer's numbers: `sourceId` for a model, `objectId` for an element. They do not leave the engine; the build strips them from the declarations.
- **Lifecycle.** `createEngine( container )` loads the viewer scripts, makes the viewer and starts the worker; it rejects with `NOT_SUPPORTED` with no WebGPU. `createEngine( null )` is headless. Each change of `project.saved` goes, in order, to `reconcile( previous, next )`, which draws the difference: unit, false origin, model placement, visible models and elements, colours, render settings. A click, a box selection or a finished draw changes `project.current` and may emit a signal.
- **Desktop.** The viewer is the C++ viewer core of BonsaiViewer compiled to WebAssembly (`@aeco-dev/viewer`). `SIDECAR_FORMAT_VERSION` matches `IFCVIEW_VERSION` of the core, so an `.ifcview` is the same file on both.
- **Depends on.** project; ifc by dynamic import; `@aeco-dev/viewer`.
- **Tests.** `tests/engine/`, on the fake viewer of `src/testing/`.

### model, object, view: the domains

- **Purpose.** Plain functions over the project. `model`: load, create, place, hide, group and export models; open and clear a project. `object`: select, hide, colour and describe elements. `view`: the camera, overlays, shading, sections, snapshots, saved views, units and false origin, the pointer mode, the measurement, the preferences.
- **Public API.** The functions of each `index.ts`; [features.md](features.md) maps them to features.
- **Internal.** Nothing: a domain module exports what its `index.ts` gives, and helpers it keeps private.
- **Lifecycle.** A function checks its arguments, then calls `update()`. With no ids, a function acts on the selection. A function that reads IFC data awaits the IFC layer.
- **Desktop.** The changes land in `saved`: what the `.ifcfed` holds opens in BonsaiViewer.
- **Depends on.** project, ifc, engine.
- **Tests.** `tests/model/`, `tests/object/`, `tests/view/`.

### undo

- **Purpose.** Steps, undo and redo, for a page that wants them.
- **Public API.** `attachUndo`, `step`, `undo`, `redo`, `addUndo`, `clearUndo`, `UndoChange`.
- **Internal.** The history in `project.attached`; `UndoHooks`, which `runOperation` and the shell call.
- **Lifecycle.** After `attachUndo( project )`, each change of `saved` is a step. `step( project, label, fn )` makes the changes of `fn` one step and records the edits of the live IFC files in an ifcopenshell transaction: undo reverts them, and a step that throws puts the files back. Loading a model is outside the history; opening a project clears it. `current.undo` counts the steps.
- **Desktop.** None.
- **Depends on.** project, engine.
- **Tests.** `tests/undo/`.

### storage

- **Purpose.** Where a project is written and read: a file on disk, the browser's private storage, a download; autosave; the `.ifcview` cache.
- **Public API.** `writeProject`, `saveProjectZip`, `fileSystemStorage`, `downloadStorage`, `opfsStorage`, `autosave`, `opfsViewCache`, `download`, `pickFile`, `Storage`.
- **Internal.** `copyProjectZip`, `saveProject`: what the public functions call.
- **Lifecycle.** A save captures what only the viewer holds (the section planes), writes the files, and marks the project saved: `isDirty` compares with that mark.
- **Desktop.** The zip holds the files of a project folder with relative paths: unzipped, BonsaiViewer opens it.
- **Depends on.** project, engine.
- **Tests.** `tests/storage/`.

### operations

- **Purpose.** The domain functions as a user does them: an id, a label, when each can run, and one undo step. The ribbon, the panels and the plugins run them.
- **Public API.** One export for each operation, named after its id (`object.setColor` is `objectSetColor`); `defineOperation`, `runOperation`, `Operation`.
- **Internal.** Nothing.
- **Lifecycle.** `runOperation` asks `available`; when it cannot run, it rejects with `NOT_ALLOWED` and the reason. With undo attached, an undoable run is one step named by the label.
- **Desktop.** None.
- **Depends on.** project, engine, the domains.
- **Tests.** `tests/operations/`.

### testing

- **Purpose.** A project on a fake viewer, for the tests of a plugin or a page.
- **Public API.** `createTestProject`, `addTestModel`.
- **Internal.** The fake viewer (`fake-viewer.ts`) and the scene helpers the library's own tests use.
- **Lifecycle.** `createTestProject( guids )` makes an engine on the fake viewer and one drawn model.
- **Depends on.** project, engine.
- **Tests.** `tests/testing/`.

### shell

- **Purpose.** The GUI: layout, ribbon, panels, plugins, drops, keyboard, the unsaved-changes prompt.
- **Public API.** `createShell`, `showProject`, `destroyShell`, `togglePanel`, `requestPanel`, `panelVisible`, `setWorkMode`, `runAction`, `BUILT_IN_PANELS`; `definePanel`, `definePlugin` and the plugin data functions; the types of a configuration, a panel and a plugin.
- **Internal.** `shell.ts` and what it imports (`gui.ts`, `ribbon.ts`, `panels/host.ts`, `progress.ts`, `drop.ts`), which load with the first `createShell()`; `Shell.panels`, `Shell.actions`, `Shell.cleanups`.
- **Lifecycle.** `createShell` adds the styles, draws the layout and the progress bar. `showProject` binds the ribbon to operations and to `current`, mounts the panels and the plugins' panels, and starts drops, the keyboard and the prompt. A panel's `watch` and `onCleanup` end with it. `destroyShell` undoes it all; the project and the engine stay.
- **Desktop.** None: the shell is the web's own GUI.
- **Depends on.** Every folder; `@aeco-dev/gui`, `@aeco-dev/layout`.
- **Tests.** `tests/shell/`, and the browser tests (`tests/browser/ui/`) on the example app.

## Errors and signals

The library throws one error type: a `BonsaiError`, an `Error` with a `code` (`ERROR_CODES`) and the `operation` that failed. Where there is no caller (a click in the viewer, a background load), a failure becomes the `error` signal.

A signal says that something happened: `modelLoaded`, `projectSaved`, `error`… `Signals` gives each payload and `SIGNALS` what each one means. A value is never a signal: it goes in `current`, where `subscribe` follows it.

## Versions

While the version is `0.x`, a patch release changes no exported name, and a minor release can: [CHANGELOG.md](../CHANGELOG.md) then says what to change.
