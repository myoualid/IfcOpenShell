<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture

This page is the one description of the structure, for a contributor. [philosophy.md](philosophy.md) has the principles and the tests that keep them; [getting-started.md](getting-started.md) shows the library in use; [the reference](reference/README.md) lists each export.

## The shape

A **context** is one record of plain data. The functions of the **domains** change it with `update()`. The **engine** follows the context and draws it in the viewer; what the user does in the viewer comes back into the context. The **shell**, a script and a test are callers of the same functions.

```text
            callers: a script, a test, the shell, a plugin
                 │ functions and operations
                 ▼
   ┌──────── context ────────┐        update() is the only write
   │ one record, all saved   │        subscribe() and on() follow it
   └───┬──────────────▲──────┘
       │ each change  │ clicks, draws, loads
       ▼              │
            engine: the viewer, the live IFC files, the worker
```

## The layers

Each folder of `src/` imports only the folders above it in this table. A domain never imports another domain. A folder imports the modules of another folder, never its `index.ts`. `tests/package/layers.test.ts` checks each import of the built code (a type import is not in it).

| Folder | Imports |
| --- | --- |
| `context/` | nothing |
| `ifc/` | context |
| `engine/` | context, ifc (by dynamic import only) |
| `undo/`, `storage/` | context, engine |
| `model/`, `object/`, `view/` | context, ifc, engine |
| `shell/` | every folder |

## The package

`src/index.ts` is the one entry: it re-exports the `index.ts` of each folder. No module runs code on import, so a bundler keeps only what a page uses. What is heavy loads by dynamic import:

| What | Loads when | Through |
| --- | --- | --- |
| ifcopenshell and the IFC layer | A page first reads IFC data, or an `.ifc` opens | `ifc/helpers.ts`, `engine/access.ts` (`loadIfcLayer`) |
| The shell, the gui and the layout | The first `createShell()` | `shell/load.ts` |
| Each built-in panel | The shell mounts it | `shell/panels/index.ts` (`BUILT_IN_PANELS`) |
| Zip code | A zip opens, or a save writes one | `model/open.ts`, `storage/save.ts` |
| The viewer scripts and wasm | `createEngine()` with a container | `engine/load-viewer.ts` |

`scripts/size.mjs` builds the package and checks the entry: what a page downloads at once stays within one budget, and holds no dependency, no IFC layer, no shell and no panel.

## The parts

Each part has the same sections: what it is for, its public API, what is internal, its lifecycle, what it matches in the desktop BonsaiViewer, what it depends on, and its tests.

### context

- **Purpose.** The data of a context and the ways to change and follow it: `createContext`, `update`, `subscribe`, signals, errors, and `files/`, which reads and writes the `.ifcfed`, the `.bonsaiweb.json` and zips.
- **Public API.** `Context`, `ContextData`, `PageFact` and their parts; `createContext`, `update`, `subscribe`, `same`, `isDirty`; `on`; `bonsaiError`, `isBonsaiError`, `ERROR_CODES`; `defineOperation`, `Operation`. An operation is a function of a domain with an id, a label, `available` and `undoable` on it. `runOperation` (undo) asks `available` and makes an undoable run one step named by the label.
- **Internal.** `context.watchers`, `context.listeners`, `context.history` (the history that `attachUndo` made, or null). `data.ts`: the blank record, the functions that read it (the engine draws with them), and `keepModels` for undo. A domain keeps the functions that change its part of the record.
- **Lifecycle.** `createContext( engine )` makes the record and attaches the engine. `update( context, recipe )` makes the next value of each key that changes and copies only the parts that change, so a reference is a snapshot and a comparison ends at `===` for each part that did not change. Then the watchers run. Each change of a key that is not a page fact (`models`, `undo`, `lastSave`) counts a revision. A save writes every key but the page facts; an open puts them back.
- **Desktop.** `context.federation` is the `.ifcfed` that BonsaiViewer reads and writes, field for field ([ifcfed.md](ifcfed.md)).
- **Depends on.** Nothing.
- **Tests.** `tests/context/`.

### ifc

- **Purpose.** The only code that imports ifcopenshell: elements, property sets, the spatial tree, georeferencing, and the convert worker (`worker.ts`), which streams the geometry of an `.ifc`.
- **Public API.** The helpers of `helpers.ts`, each async: `describeElement`, `psetValues`, `editPset`, `spatialTree`, `georefOf`, `openIfc`…, and their result types.
- **Internal.** `layer.ts`, the module the helpers and the engine load; the sync implementations in `element.ts`, `file.ts`, `spatial.ts`, `georef.ts`, `stream.ts`.
- **Lifecycle.** Nothing loads until a helper is called; then `layer.ts` and ifcopenshell load once for the page.
- **Desktop.** The convert worker writes the geometry in the `.ifcview` format of the desktop viewer.
- **Depends on.** context; the `@aeco-dev/ifcopenshell` package.
- **Tests.** `tests/ifc/`, on the IFC files of `apps/files/ifc/`.

### engine

- **Purpose.** What draws a context and opens its files: the viewer, the live IFC files and their bytes, the convert worker.
- **Public API.** `createEngine`, `destroyEngine`, `whenSettled`; `liveFile`, `findEntity` (`live.ts`); `Engine` (`alive`, `container`), `EngineOptions`, `Ids`, `ViewCache`.
- **Internal.** `access.ts`, what the domains share: the viewer of a context, ids to GlobalIds by model, the IFC layer (`loadIfcLayer`), the bytes and the edits of a model. Every other field of `Engine`, `EngineModel`, the viewer API (`viewer-api.ts`) and the viewer's numbers: `sourceId` for a model, `objectId` for an element. They do not leave the engine; the build strips them from the declarations.
- **Lifecycle.** `createEngine( container, { assets } )` loads the viewer scripts from the assets folder (`dist/assets/`), makes the viewer and starts the worker from the same folder; it rejects with `NOT_SUPPORTED` with no WebGPU. `createEngine( null )` is headless. With `workerCount` above 1, an `.ifc` of 16 MB or more converts on that number of workers: each worker takes a part of the shapes, the elements that share a shape stay on one worker, and the workers that the file started end with it. Each change of the federation, the objects or the render goes, in order, to `reconcile( previous, next )`, which draws the difference: unit, false origin, model placement, visible models and elements, colours, render settings. A change of the selection, the tool flags or the mouse preset goes to the viewer at once (`applyPage`), so undo and open give the viewer what the context holds. A click, a box selection or a finished draw changes the context and may emit a signal. When the viewer reports the selection that the context gave it (an open, an undo), the context does not change.
- **Desktop.** The viewer is the C++ viewer core of BonsaiViewer compiled to WebAssembly (`@aeco-dev/viewer`). `SIDECAR_FORMAT_VERSION` matches `IFCVIEW_VERSION` of the core, so an `.ifcview` is the same file on both.
- **Depends on.** context; ifc by dynamic import; `@aeco-dev/viewer`.
- **Tests.** `tests/engine/`, on the fake viewer of `tests/helpers/`.

### model, object, view: the domains

- **Purpose.** Plain functions over the context. `model`: load, create, place, hide, group and export models; open and close the live file of a model; open and clear a context. `object`: select, hide and colour elements. `view`: the camera, overlays, shading, sections, snapshots, saved views, units and false origin, the pointer mode, the measurement, the preferences.
- **Public API.** The functions of each `index.ts`; [features.md](features.md) maps them to features.
- **Internal.** What the `index.ts` does not give: `object/state.ts` changes `context.objects`; `model/load.ts` adds a model entry (`addLocalModel`) and loads the bytes (`addModel`, `loadIfc`).
- **Lifecycle.** A function checks its arguments, then calls `update()`. With no ids, a function acts on the selection. A function that reads IFC data awaits the IFC layer. With a viewer, `loadModel` and `openContext` only draw each model: `openLiveFile` opens the live file of a model from the `.ifc` bytes that the engine keeps, and `closeLiveFile` writes the edits into those bytes, then disposes the file. With no viewer, the load opens the live file.
- **Desktop.** The changes land in the context: what the `.ifcfed` holds opens in BonsaiViewer.
- **Depends on.** context, ifc, engine.
- **Tests.** `tests/model/`, `tests/object/`, `tests/view/`.

### undo

- **Purpose.** The step: the one way to edit IFC data. Undo and redo, for a page that wants them.
- **Public API.** `step`, `runOperation`, `attachUndo`, `undo`, `redo`, `addUndo`, `clearUndo`, `UndoChange`.
- **Internal.** The history in `context.history`. Only `src/undo/` reads it.
- **Lifecycle.** `step( context, label, fn )` marks each live file that `fn` changed as edited, and a step that throws puts the files back. `runOperation` runs an undoable operation as one step. After `attachUndo( context )`, each change of the context that counts a revision is a step too (the selection also, as in Blender), and a step records the edits of the live IFC files in an ifcopenshell transaction: undo reverts them. Loading a model is outside the history; opening a context clears it. `context.undo` counts the steps.
- **Desktop.** None.
- **Depends on.** context, engine.
- **Tests.** `tests/undo/`.

### storage

- **Purpose.** Where a context is written and read: a file on disk, the browser's private storage, a download; autosave; the `.ifcview` cache.
- **Public API.** `writeContext`, `saveContextZip`, `fileSystemStorage`, `downloadStorage`, `opfsStorage`, `autosave`, `opfsViewCache`, `download`, `pickFile`, `Storage`.
- **Internal.** `copyContextZip`, `saveContext`: what the public functions call.
- **Lifecycle.** A save captures what only the viewer holds (the section planes), writes the files, and marks the context saved: `isDirty` compares with that mark.
- **Desktop.** The zip holds the files of a context folder with relative paths: unzipped, BonsaiViewer opens it.
- **Depends on.** context, engine.
- **Tests.** `tests/storage/`.

### shell

- **Purpose.** The GUI: layout, ribbon, panels, plugins, drops, keyboard, the unsaved-changes prompt.
- **Public API.** `createShell`, `showContext`, `destroyShell`, `togglePanel`, `requestPanel`, `panelVisible`, `setWorkMode`, `runAction`, `BUILT_IN_PANELS`; `definePanel`, `definePlugin` and the plugin data functions; the types of a configuration, a panel and a plugin.
- **Internal.** `shell.ts` and what it imports (`gui.ts`, `ribbon.ts`, `panels/host.ts`, `progress.ts`, `drop.ts`), which load with the first `createShell()`; `Shell.panels`, `Shell.actions`, `Shell.cleanups`.
- **Lifecycle.** `createShell` adds the styles, draws the layout and the progress bar. `showContext` binds the ribbon to operations and to the context, mounts the panels and the plugins' panels, and starts drops, the keyboard and the prompt. A panel's `watch` and `onCleanup` end with it. `destroyShell` undoes it all; the context and the engine stay.
- **Desktop.** None: the shell is the web's own GUI.
- **Depends on.** Every folder; `@aeco-dev/gui` through `shell/gui.ts`. The build puts the gui into the package (`dist/gui.js`).
- **Tests.** `tests/shell/`, and the browser tests (`tests/browser/ui/`) on the three apps.

## Errors and signals

The library throws one error type: a `BonsaiError`, an `Error` with a `code` (`ERROR_CODES`) and the `operation` that failed. Where there is no caller (a click in the viewer, a background load), a failure becomes the `error` signal.

A signal says that something happened: `modelLoaded`, `contextSaved`, `error`… `Signals` gives each payload and says what each one means. A value is never a signal: it goes in the context, where `subscribe` follows it.

## Versions

While the version is `0.x`, a patch release changes no exported name, and a minor release can: [CHANGELOG.md](../CHANGELOG.md) then says what to change.
