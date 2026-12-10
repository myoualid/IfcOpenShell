<!-- This file was generated with the assistance of an AI coding tool. -->

# The example application

`app/` is a BIM viewer built with the shell of Bonsai Web. The browser tests open it too. [docs/guides/shell.md](../docs/guides/shell.md) explains the shell; this page is about the files of the app.

## Run it

1. Build the local `ifcopenshell` package: `npm run generate` and `npm run build` in `src/ts/ifcopenshell-js`.
2. In `src/bonsaiweb`: `npm run build` (or `npm run dev`, which rebuilds on each change), then `npm run serve`.
3. Open `/app/` on that server. It serves this package; the import map of `index.html` gives the dependencies from `node_modules`.

Files under `app/` load in the browser as they are, so an edit there needs no rebuild; an edit in `src/` needs `npm run build`.

## The files

| File | What it does |
| --- | --- |
| `index.html` | Links `css/main.css`, maps the dependencies by name, and calls `bootBonsai( document.body )` |
| `boot-bonsai.js` | Makes the shell, the engine and the context, and what a library leaves to its page (below) |
| `configuration/config.js` | Gives the shell `{ title, ui, ribbon }` |
| `configuration/config.ui.js` | The widget tree of the page and the sizes of its regions |
| `configuration/config.ribbon.js` | The work modes and the buttons of the ribbon; each button holds an operation from `dist/index.js` |
| `remote.js` | Fetches a shared file for `?src=` |
| `files/ifc/` | Sample models, which the tests use too |

## What the page adds

`boot-bonsai.js` does what a library leaves to its page:

- **Storage.** Save writes to a file on disk (`fileSystemStorage`); the first save asks where.
- **Recovery.** Unsaved work is copied to the browser's private storage a few seconds after each change (`autosave`), and dropped once the context is saved. On the next visit, the page offers to open it.
- **The geometry cache.** `opfsViewCache()` keeps the `.ifcview` of each IFC, so the next open draws at once.
- **Shared links.** `?src=<url>` opens that file: a zip from a Dropbox link, for example ([docs/shared-zip.md](../docs/shared-zip.md)).
- **`window.bonsai`.** `{ shell, engine, context, lib, measureReadout, togglePanel, panelVisible, requestPanel, ready }`, for the console and the browser tests. `bonsai.lib` is the package: `bonsai.lib.fitAll( bonsai.context )`.

`bootBonsai( container, { plugins } )` takes the plugins of the page: `tests/browser/ui/pages/plugin.html` loads the example plugin so.

## Loading a model

Open runs the `open` action: a file picker for `.ifc`, `.ifcview`, `.ifcfed` and `.zip`, then the operation `loadModel`. A drop on the viewport does the same; a dropped folder opens as a context.

For an `.ifc`:

1. `modelLoadStarted` fires with the file name. The footer follows the progress.
2. On the first open of these bytes, the geometry is made in a worker. The viewer gets one mesh for each distinct representation and one instance for each placement. When it ends, `modelLoaded` fires, and the `.ifcview` goes into the cache.
3. On a later open of the same bytes, the viewer reads that `.ifcview` instead.
4. The model is drawn, with no live file. The live file button of its row in the Federation panel opens the same bytes with ifcopenshell (`openLiveFile`). `liveIfcReady` fires, and the spatial tree and the properties panel fill in. The same button closes it (`closeLiveFile`).

A second file is added; it does not replace the first. New starts an empty context, and asks first when the context has unsaved changes. An `.ifcview` alone has geometry and the basic fields of each element, with no property sets.

## Adding a button

1. Add a `button( … )` row to `config.ribbon.js`, in the group of the work mode where it shows.
2. Give it an `operation`, imported from `../../dist/index.js`, and its `args`: the list of arguments after the context.
3. For a new operation, write it in a plugin ([docs/guides/plugins.md](../docs/guides/plugins.md)).
4. Reload.

The button id must be unique: it is the DOM id of the button. The Dropbox, Profiler and Terminal buttons name the panels of add-ons that this package does not hold: with no such panel, the button does nothing.
