<!-- This file was generated with the assistance of an AI coding tool. -->

# The apps

Three apps use the package as an app does: they import `@aeco-dev/bonsaiweb` by its name, and the import map of each page gives it. Each app has a rule, and one browser test checks it (`tests/browser/ui/apps.spec.mjs`).

| App | Folder | Rule |
| --- | --- | --- |
| Zero | `zero/` | A viewer. It opens an `.ifcview` or an `.ifcfed`, and the page asks for no file of ifcopenshell. For an `.ifc`, the worker makes the geometry, and no live file opens. Its ribbon is the small ribbon of a viewer |
| Rabbit | `rabbit/` | Each model draws with no live file. The user opens the live file of the models to work on (the button of each row in the Federation panel), and closes it after. The app edits IFC data with `@aeco-dev/ifcopenshell/api` in a step: the Review group writes the description of the selected elements |
| Exchange | `exchange/` | Zero inside a CDE: each file comes from the server of the CDE. The uploader sends the `.ifc` and the `.ifcview` that its browser makes. A user who opens the file gets that `.ifcview`; for an `.ifc` with none, the browser of the user makes it and keeps it for that user only |

`docs/examples/viewer.html` is a page with no shell: the engine and a script only.

## Run them

1. Make the local `@aeco-dev/ifcopenshell` package: `npm run generate` and `npm run build` in `src/ts/ifcopenshell-js`, then `npm run assemble` in `src/ts/aeco-ifcopenshell`.
2. In `src/bonsaiweb`: `npm run build` (or `npm run dev`, which rebuilds on each change), then `npm run serve`.
3. Open `/apps/zero/`, `/apps/rabbit/` or `/apps/exchange/` on that server.

Each app is TypeScript. `npm run build` compiles each `.ts` file of `apps/` into the `.js` file beside it, with its imports as they are; the `.js` files are not in the repository. `npm run typecheck` checks the apps against the sources of the package.

## The files

| File | What it does |
| --- | --- |
| `*/index.html` | Links `css/main.css`, maps `@aeco-dev/bonsaiweb` and `@aeco-dev/ifcopenshell` by name, and loads `main.js` |
| `*/main.ts` | The app: its title, its ribbon, where it keeps files |
| `shared/boot.ts` | `bootApp( container, options )`: the shell, the engine and the context, and what a library leaves to its page (below). The small ribbon of a viewer, and the Load sample button |
| `shared/remote.ts` | Fetches a shared file for `?src=` |
| `exchange/cde.ts` | The storage and the view cache that call the CDE |
| `files/` | The sample model and the images, which the tests use too |

## What the page adds

`bootApp` does what a library leaves to its page:

- **Storage.** Save writes to a file on disk (`fileSystemStorage`); the first save asks where. Exchange writes to the CDE.
- **Recovery.** Unsaved work is copied to the private storage of the browser a few seconds after each change (`autosave`), and dropped once the context is saved. On the next visit, the page offers to open it. Exchange has no recovery: its files are in the CDE.
- **The geometry cache.** `opfsViewCache()` keeps the `.ifcview` of each IFC, so the next open draws at once.
- **Shared links.** `?src=<url>` opens that file: a zip from a Dropbox link, for example ([docs/shared-zip.md](../docs/shared-zip.md)).
- **`window.bonsai`.** `{ shell, engine, context, lib, measureReadout, togglePanel, panelVisible, requestPanel, ready }`, for the console and the browser tests. `bonsai.lib` is the package: `bonsai.lib.fitAll( bonsai.context )`.

`bootApp( container, { title, plugins } )` takes the plugins of the page: `tests/browser/ui/pages/plugin.html` loads the example plugin so.

## The CDE of Exchange

`exchange/cde.ts` calls a server that keeps files by path: GET reads a file, PUT writes one. `files/<name>` holds the uploaded files, and `views/<sha-256 of the .ifc>.ifcview` the geometry. The address is the `cde` parameter of the page, or `../cde/`. A real CDE puts its own calls in `cdeStorage` and `cdeViewCache`; the browser test answers those calls itself.

| Page | Who |
| --- | --- |
| `exchange/index.html` | The uploader. Open sends the file to the CDE, and the `.ifcview` that this browser makes goes there too |
| `exchange/index.html?file=<name>` | A user who opens `files/<name>` of the CDE |

## Loading a model

Open runs the `open` action: a file picker for `.ifc`, `.ifcview`, `.ifcfed` and `.zip`, then the operation `loadModel`. A drop on the viewport does the same; a dropped folder opens as a context.

For an `.ifc`:

1. `modelLoadStarted` fires with the file name. The footer follows the progress.
2. On the first open of these bytes, the worker starts and makes the geometry. The viewer gets one mesh for each distinct representation and one instance for each placement. When it ends, `modelLoaded` fires, and the `.ifcview` goes into the cache.
3. On a later open of the same bytes, the viewer reads that `.ifcview` instead, and no worker starts.
4. The model is drawn, with no live file. The live file button of its row in the Federation panel opens the same bytes with ifcopenshell (`openLiveFile`). `liveIfcReady` fires, and the spatial tree and the properties panel fill in. The same button closes it (`closeLiveFile`).

A second file is added; it does not replace the first. New starts an empty context, and asks first when the context has unsaved changes. An `.ifcview` alone has geometry and the basic fields of each element, with no property sets.

## Adding a button

1. Add a group to the ribbon of the app in its `main.ts`: `{ ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, group ] }`.
2. Give each button an `operation` from `@aeco-dev/bonsaiweb`, or one of the app (as `markReviewed` of Rabbit), and its `args`: the list of arguments after the context.
3. `npm run build`, then reload.

The button id must be unique: it is the DOM id of the button.
