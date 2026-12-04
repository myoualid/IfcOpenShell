<!-- This file was generated with the assistance of an AI coding tool. -->

# Example application

`app/` is a BIM viewer built with the shell. It is also what the browser tests open.

To run it, build the local `ifcopenshell` package first (`npm run generate`, `npm run build` and `npm run build:browser:local` in `src/ts/ifcopenshell-js`). Then run `npm run build:local` (or `npm run dev`) in this package, `npm run serve`, and open `/ifcopenshell-fork/src/bonsaiweb/app/` on that server. The server serves the folder that holds every checkout a local build points to. Files under `app/` load in the browser, so an edit there needs no rebuild.

## The page

`app/index.html` links `../dist/bonsai.css` and `./css/main.css`, and calls `bootBonsai( document.body )` from `app/boot-bonsai.js`:

```js
const shell = createShell( container, configuration );
const engine = await createEngine( shell.canvas, { viewCache: opfsViewCache() } );
const project = createProject( engine );
attachUndo( project );
await showProject( shell, project, { plugins, storage: fileSystemStorage() } );
```

`createShell` draws the page before the viewer loads. The engine draws in `shell.canvas`. `showProject` connects the ribbon, the panels, drops, the keyboard and the unsaved-changes prompt to the project.

What a library leaves to its page is in `boot-bonsai.js` too:

- **Storage.** Save writes to a file on disk (`fileSystemStorage`); the first save asks where.
- **Recovery.** Unsaved work is copied to the browser's private storage a few seconds after each change (`autosave`), and dropped once the project is saved. On the next visit, the page offers to open it.
- **Shared links.** `?src=<url>` opens that file: a zip from a Dropbox link, for example ([shared-zip.md](shared-zip.md)).
- **`window.bonsai`.** `{ shell, engine, project, run, togglePanel, panelVisible, requestPanel, ready }`, for the console and the browser tests. `bonsai.run( 'view.fitAll' )` runs an operation.

`bootBonsai( container, { plugins } )` takes the plugins of the page: `tests/browser/ui/pages/plugin.html` loads the example plugin so.

## Configuration

`app/configuration/config.js` gives the shell `{ title, ui, ribbon }`:

| File | Export | Effect |
| --- | --- | --- |
| `config.ui.js` | `WorldComponent`, `layoutConfig` | The widget tree and the sizes of the four workspaces |
| `config.ribbon.js` | `workModes`, `ribbonButtons`, `defaultWorkMode` | The header tabs and the buttons of the ribbon |

`WorldComponent` is a widget tree. The ids are the contract with the layout:

```text
World
  RibbonMenu
    HeaderBar
      Logo
      WorkModeBar          the tabs go here
      HeaderMenu
        LayoutToggleBar
    RibbonBar              one node for each ribbon group
  WorkspaceBottom
  WorkspaceLeft            project, spatial tree
  WorkspaceRight           properties
  Viewport                 shell.canvas goes here
  Footer                   progress and status
```

`layoutConfig` opens the left, right and bottom regions and sets their starting sizes.

## The ribbon

The header starts on the **Project** work mode. A group with a `workMode` shows only in that mode.

| Mode | Groups |
| --- | --- |
| Project | Open, save, save as, new; new model, load sample; undo, redo; federation; settings; snapshot |
| Navigate | The six standard views; view all, focus, ortho, fly; saved views and home |
| View | Grid, axes, fog; section; measure; hide, show, isolate, select by GlobalId; the Panels dialog |

A button is data:

```js
button( 'RB_ViewFront', 'Front', 'filter_center_focus', { operation: 'view.look', args: { side: 'FRONT' } } )
```

That is the id, the label, a Material icon, and what it does: an `operation` with its named `args`, a `pointer` mode (what a click in the viewport does), a shell `action` (`open`, `save`, `saveAs`, `new`, `snapshot`, `exportModel`, `undo`, `redo`, `panels`) or a `panel` to show and hide. A checkbox passes its value to the operation and follows a viewer flag. A plugin adds its own group (see [plugins.md](plugins.md)).

The Dropbox, Profiler and Terminal buttons name the panels of add-ons that this package does not hold: with no such panel, the button does nothing.

## The panels

The built-in panels (`BUILT_IN_PANELS`, in `src/shell/panels/`):

| Panel | Where | What it does |
| --- | --- | --- |
| Project | Left | One row for each model, with its visibility (saved in the project), its placement, and the export of its `.ifc`, `.ifcview` or both |
| Spatial | Left | The spatial tree of the live IFC files: project, site, building, storey, and the elements in them. A row selects its objects; a selection in the viewport opens its row |
| Properties | Right | The active element: class, attributes, type, container, property sets and quantity sets. Before the live file is open, what the viewer knows |
| Federation | Dialog | The survey point and the false origin of the project |
| Settings | Dialog | The background, the snapshot size, and the mouse preset with its controls |
| Shading | Over the viewport | The shading mode and its settings |
| Viewer tools | Over the viewport | The hint line and the measure readout |

Each one is a `definePanel` record: it watches the project and changes it with operations.

## Loading a model

Open runs the `open` action: a file picker for `.ifc`, `.ifcview`, `.ifcfed` and `.zip`, then the operation `model.load`. A drop on the viewport does the same. A dropped folder opens as a project.

For an `.ifc`:

1. `modelLoadStarted` fires with the file name. The footer follows the progress.
2. On the first open of these bytes, the geometry is made in a worker. The viewer gets one mesh for each distinct representation and one instance for each placement. When it ends, `modelLoaded` fires, and the `.ifcview` goes into the browser's private file system, named by the SHA-256 of the IFC bytes. A project save writes it too.
3. On a later open of the same bytes, the viewer reads that `.ifcview` instead.
4. The main thread opens the same bytes with ifcopenshell. `liveIfcReady` fires, and the spatial tree and the properties panel fill in.

A second file is added; it does not replace the first. New starts an empty project, and asks first when the project has unsaved changes. A `.ifcview` alone has geometry and the basic fields of each element, with no property sets.

## A click, end to end

Pressing **Hide** on the View tab:

1. The ribbon calls `runOperation( project, object.setHidden, { hidden: true } )`: the button holds the operation itself.
2. `runOperation` asks `available`: the viewer must be ready.
3. `setHidden` writes the GlobalIds of the selection into `project.saved.objects`. Undo records the step.
4. The engine sees the change of `saved` and hides those objects. The Project panel and the title (`•` for unsaved) follow the project.
5. Ctrl+Z puts the earlier `saved` back, and the engine shows them again.

## Adding a button

1. Add a `button( … )` row to `config.ribbon.js`, in the group of the work mode where it shows.
2. Give it an `operation`, imported from `dist/operations.js`, and its `args`. If the operation exists ([reference/operations](reference/operations/README.md) lists them), that is all.
3. For a new operation, write it in a plugin ([plugins.md](plugins.md)), or add a `defineOperation` to its group in `src/operations/`.
4. Reload. A change in `src/` needs `npm run build:local` first, or `npm run dev`.

The button id must be unique: it is the DOM id of the button.
