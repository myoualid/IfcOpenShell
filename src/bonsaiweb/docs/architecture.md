<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture

This page is for contributors. It gives the parts of the code and how they connect.

## The shape

```text
   callers: your code, a test, the shell, a plugin
        │  call functions
        ▼
   context: one record of plain data      update() is the only write
        │  each change                    subscribe() and on() watch it
        ▼
   engine: the viewer, the live IFC files, the worker
        │  clicks and loads
        └──────────► back into the context
```

- The functions change the context with `update()`. Nothing else writes it.
- The engine watches the context and draws the difference in the viewer.
- A click in the viewer changes the context, for example `context.active`.
- The shell is one more caller. It uses the same functions as your code.

## The folders

Each folder of `src/` imports only the folders above it in the table. `tests/package/layers.test.ts` checks this.

| Folder | Job | Imports |
| --- | --- | --- |
| `context/` | The record: `createContext`, `update`, `subscribe`, signals, errors, operations. `files/` reads and writes the `.ifcfed`, the `.bonsaiweb.json` and zips | nothing |
| `ifc/` | The only code that imports IfcOpenShell: elements, property sets, the spatial tree, georeference. `worker.ts` makes the geometry of an `.ifc` | context |
| `engine/` | The viewer, the live files, the worker. `reconcile.ts` draws each change of the context | context, ifc and geo (dynamic import) |
| `undo/` | `step`, `attachUndo`, `undo`, `redo`, `runOperation` | context, engine |
| `storage/` | Save, the storages, autosave, the `.ifcview` cache | context, engine |
| `model/`, `object/`, `view/` | The functions on models, elements and the view. A domain never imports another domain | context, ifc, engine |
| `geo/` | The globe: tilesets of `.ifcview` tiles, the camera over the earth, pins, places on the WGS84 ellipsoid | context, engine |
| `shell/` | The GUI: ribbon, panels, plugins, drops, keyboard | all folders |
| `clash/` | Clash coordination: the clash sets, the runs, the review. The test itself is `ifc/clash.ts`, in the worker | context, engine, object, view, shell |
| `structural/` | The structural analysis model: read it, edit its load cases, combinations, loads and supports, analyse it, check the members and make a report. The IFC code is `ifc/structural.ts`; the analysis, the checks and the report load on use | ifc (dynamic import) |
| `author/` | Types, materials and elements as Bonsai makes them: walls, slabs, columns, beams, doors, windows. The IFC code is `ifc/author.ts`. `authorStep` puts an edit in an undo step and draws it again | context, engine, undo; ifc (dynamic import) |
| `drawing/` | Drawings, comments and sheets as Bonsai stores them, and their SVG: cameras, the sheet layout and the stylesheet. The IFC code is `ifc/drawing.ts` (entities) and `ifc/drawing-svg.ts` (the SVG serializer, joins with Clipper2) | ifc (dynamic import) |

`src/index.ts` is the one entry. It exports the `index.ts` of each folder. Inside `src/`, a folder imports the modules of another folder, not its `index.ts`.

## What loads when

No module runs code when it loads. A bundler keeps only what a page imports. The heavy parts load by dynamic import:

| Part | Loads when | Code |
| --- | --- | --- |
| IfcOpenShell and the IFC layer | A page first reads IFC data, or an `.ifc` opens | `engine/access.ts` (`loadIfcLayer`), `ifc/helpers.ts` |
| The viewer scripts and wasm | `createEngine()` with a container | `engine/load-viewer.ts` |
| The shell and the GUI | The first `createShell()` | `shell/load.ts` |
| The globe | A context first has `context.geo` | `engine/engine.ts` (`followGeo`), `geo/runtime.ts` |
| Each built-in panel | The shell shows it | `shell/panels/index.ts` |
| Zip code | A zip opens, or a save writes one | `model/open.ts`, `storage/save.ts` |

`npm run size` checks that the entry stays small and loads none of these at once.

## The main rules of each part

- **context.** `update( context, recipe )` copies only the parts that change. So `===` tells if a part changed. Each change counts a revision, except a change of a page fact (`models`, `undo`, `lastSave`). A save writes all keys except the page facts.
- **engine.** `createEngine( container )` loads the viewer from the assets folder and starts the worker. `createEngine( null )` is headless. The numbers of the viewer (`sourceId`, `objectId`) stay in the engine. The build removes the engine fields from the declarations (`@internal`).
- **model, object, view.** A function checks its arguments, then calls `update()`. With no ids, it acts on the selection. With a viewer, a load draws the model and opens no live file. `openLiveFile` opens it from the bytes that the engine keeps.
- **undo.** `step( context, label, fn )` marks each live file that `fn` changed. After `attachUndo`, each change of the context is a step, and each step records the IFC edits in an IfcOpenShell transaction.
- **storage.** A save reads from the viewer what only the viewer has (the section planes), writes the files, and marks the context saved. `isDirty` compares with that mark.
- **shell.** `createShell` draws the page. `showContext` connects the ribbon, the panels and the plugins to the context. `destroyShell` removes it all; the context and the engine stay.

## Errors and signals

Each function throws one error type: `BonsaiError`, with a `code` from `ERROR_CODES`. When there is no caller (a click, a load in the background), the failure goes to the `error` signal.

A signal tells that something occurred: `modelLoaded`, `contextSaved`, `error`. A value is never a signal. A value is in the context, and `subscribe` watches it.

## The desktop app

| Bonsai Web | BonsaiViewer |
| --- | --- |
| `context.federation` | The `.ifcfed` file, field for field ([File formats](formats.md)) |
| The viewer (`@aeco-dev/viewer`) | The same C++ viewer core, compiled to WebAssembly |
| `.ifcview` from the worker | The same format: `SIDECAR_FORMAT_VERSION` is `IFCVIEW_VERSION` of the core |

## Tests

| Folder | What it tests |
| --- | --- |
| `tests/<folder>/` | Each folder of `src/`, in Node. The engine tests use the fake viewer of `tests/helpers/` |
| `tests/package/` | The build: layers, declarations, Node, the doc samples |
| `tests/browser/ui/` | The apps and the docs pages in Edge (`npm run test:ui`) |

## Versions

While the version is `0.x`, a patch release changes no exported name. A minor release can change them. Then [CHANGELOG.md](../CHANGELOG.md) tells what to change.
