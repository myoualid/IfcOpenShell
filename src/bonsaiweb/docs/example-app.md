# Example application

`app/` is a BIM viewer built on the Bonsai Web host. Build the local `ifcopenshell` package first (`npm run generate`, `npm run build` and `npm run build:browser:local` in `src/ts/ifcopenshell-js`), because the browser build of `ifcopenshell` is loaded from there. Then run `npm run build:local` (or `npm run dev`) in this package and open `app/index.html` from a server rooted at `src/`, so the page can see both `dist/` and `../ts/ifcopenshell-js/dist/browser/`. The page imports `../dist/bonsai-full.js` and nothing else: the bundle imports its dependencies by URL and the Shell adds the gui stylesheets. Files under `app/configuration/` load in the browser, so those edits do not need a rebuild.

```html
<script type="module">
  import { Bonsai, Shell } from "../dist/bonsai-full.js";
  import { BonsaiWebConfiguration } from "./configuration/config.js";
  window.bonsai = new Bonsai(document.body, BonsaiWebConfiguration);
  new Shell(window.bonsai, BonsaiWebConfiguration);
  window.bonsai.start();
</script>
```

A page that imports the headless flavour (`../dist/bonsai.js`) creates the `Bonsai` without a `Shell`, and loads no `@aeco-dev/gui` or `@aeco-dev/layout`. That page is the viewer and the operations, with no ribbon or panels. `window.bonsai.ops.run( 'view.fit' )` is how a host runs an operation. [getting-started.md](getting-started.md) has that page.

A parent frame can also talk to it with `postMessage( { channel: 'bim', id, op, ... } )`. `op: 'tools'` returns `bonsai.ops.agentTools()`, the operations as agent tools with a JSON Schema each. `op: 'call'` with `name` and `args` runs one (`bonsai.ops.run`) and returns its result as JSON of at most 700 characters. `context`, `element` (`guid`) and `select` (`class`) are short forms of `project.describe`, `object.summarize` and `object.selectByClass`.

A bundler imports the same names and does not need that map. The shell adds `gui.css` and `layout.css` to the page. The page links `dist/bonsai.css` (the shell, the viewer overlays and the built-in panels: `@aeco-dev/bonsaiweb/bonsai.css`) and its own `app/css/main.css`. See [distribution.md](distribution.md).

`window.bonsai` is the live session: `bonsai.ops`, `bonsai.state`, `bonsai.signals.on`, and `bonsai.tool` (`Federation`, `Models`, and `Viewer.api()`, the viewer). `bootBonsai()` returns `{ bonsai, shell }`: the page keeps the shell. The `ready` signal fires once the viewer and ifcopenshell are up. `app/boot-bonsai.js` is where the page chooses its plugins and storage, opens a `?src=` link, offers to recover an autosave, and turns on autosave.

## Configuration

`app/index.html` imports `app/configuration/config.js` and passes it to `Bonsai` and `Shell`. That file assembles the three pieces the host reads.

| File | Export | Effect |
|------|--------|--------|
| `config.ui.js` | `WorldComponent`, `layoutConfig` | The widget tree and the sizes of the four workspaces |
| `config.ribbon.js` | `workModes`, `ribbonButtons`, `defaultWorkMode` | Header tabs and the buttons on the ribbon |

`WorldComponent` is a gui2 tree. The ids are the contract with `Layout`:

```text
World
  RibbonMenu
    HeaderBar
      Logo
      WorkModeBar          tabs are inserted here at runtime
      HeaderMenu
        LayoutToggleBar
    RibbonBar              one node per ribbon button
  WorkspaceBottom          empty in the core; add-ons dock here
  WorkspaceLeft            project, spatial hierarchy
  WorkspaceRight           properties
  Viewport
    Windows                window manager; the viewer canvas is added later
  Footer                   progress and status
```

`layoutConfig` opens the left, right, and bottom regions and sets their starting sizes: top bar 86px, left 320px, right 340px, bottom 260px, minimum panel 160px.

The built-in panels are the `ui.js` files of `src/modules/`, and the shell mounts all of them. The page chooses its plugins in `options.plugins`.

## Ribbon

The header starts on the **Project** work mode. A button with a `workMode` is shown only in that mode. The Panels button has no mode, so it stays visible on every tab.

| Mode | Buttons |
|------|---------|
| Project | Load IFC, Load sample |
| Navigate | Front, back, left, right, top, bottom, view all, frame selection, and the four navigation presets (`blender`, `rhino`, `revit`, `web`) |
| Viewer | Hide and show selection, show all, hide all, isolate, x-ray, clear colours, selection outline, clear selection |

A button is data:

```js
button( "RB_ViewFront", "Front", "filter_center_focus", { operation: "view.look", args: { side: "FRONT" } } )
```

That is id, label, Material icon, and what it does: a `operation` with its named `args`, a shell `action` (`open`, `save`, `snapshot`, …) or a `panel` to show. The group gives the work mode. `bindRibbon` finds the element gui2 created for that id, listens for clicks, and hides it when another mode is selected.

Panels runs the `panels` action: a checkbox list of the docked panels. Checking a row mounts that panel in its default workspace.

## What you see

**Left, Project.** One row per loaded model, with a visibility checkbox (saved in the project), placement, and the download dialog for its `.ifc`, `.ifcview` or both. The save button runs the shell's `save` action.

**Left, Spatial.** A tree of the live IFC: project, site, building, storey, and the products contained in them. Choosing a row selects the matching viewer object by GlobalId. Choosing in the viewport highlights the matching row. Visibility actions on a node call the scene tools. The tree is built when the live file is open, so it fills in on `liveIfcReady` rather than at the first geometry frame.

**Right, Properties.** Follows the current pick.

- In edit mode it lists the entity class, predefined type, scalar attributes, type and container, property sets, and quantity sets.
- In view mode, or while conversion is still opening the live file, it shows the type, name, and GlobalId stored on the sidecar pick.

**Bottom, Terminal.** The Terminal add-on (`../bonsaiweb-addons/terminal/`, not in the core) gives this panel and the command bar. A JavaScript prompt (`bonsai >`) with sessions, history, and completions. The header holds the session tabs and icons to create, clear, and close a session. A side column holds snippets in two tabs: `bonsai.tool.Ifc` queries the model and selection, and Operations runs operations (`await view.fit()`). Open or close the panel from the ribbon's Terminal button.

**Command bar.** Typing `c` then `d` over the viewport opens an empty command line there. The menu lists matching operations (`overlay` finds `view.setOverlay`), then the values of the argument under the cursor. A line runs as JavaScript (`view.look('TOP')`, or `view.look({ side: 'TOP' })`) or as `operation arg arg` (`look TOP`, `setOverlay off`, `setColor $sel #f40`). `$sel`, `$entity`, `$model` and `$last` are built in, and `name = …` keeps a variable in the session. Enter on an empty line repeats the last line; Esc closes. It shares the terminal panel's session and history. The menu reads the arguments of each operation from its JSDoc typedef, through `params.js`.

**Viewport.** `bonsai.viewport` fills the Viewport region, and `#viewer-canvas` fills it. Orbit uses the `blender` preset until a Navigate button changes it. Dropping a file on the viewport loads it. Drops anywhere else on the window are cancelled so the browser does not navigate away.

**Footer.** A status bar. It shows dependency loading, then conversion progress, then settles to a short "ready" message.

## Loading a model

Open runs the shell's `open` action: the page's storage picks a file (`.ifc`, `.ifcview`, `.ifcfed`, `.zip`) and `model.load` opens it. Drag-and-drop uses the same operation.

Load sample runs `model.loadSample`, which fetches the sample IFC copied from `app/files/ifc/window_wall.ifc` into `dist/` and loads it like a file.

For a `.ifc` that is not already in the scene, the sequence is the desktop viewer's:

1. `modelLoadStarted` fires with the filename. The footer and the boot log follow the stream progress.
2. On the first open of these bytes, the geometry iterator runs in a worker, with the kernel of `tool.Ifc.KERNEL`. The viewer gets one mesh for each distinct representation and one instance for each placement, and keeps a copy for the `.ifcview`. When the stream ends, the model is drawn, `modelLoaded` fires, and the `.ifcview` goes into the browser's private file system, named by the SHA-256 of the IFC bytes. A project save writes it too.
3. On a later open of the same bytes, the viewer reads that `.ifcview` instead: metadata first, and each chunk of geometry from the file when the camera needs it.
4. The main thread opens the same bytes with IfcOpenShell, after loading the schema plugin named in the file header. `liveIfcReady` fires. The model switches to edit mode, and the spatial tree and properties panel fill in.

Loading a second file adds it. It does not replace the first. New, on the ribbon, starts an empty project (and asks first when the project has unsaved changes).

A `.ifcview` alone stays in view mode: geometry and the sidecar's basic fields, with no property sets. A zip that contains both files takes the fast path and skips conversion.

## A click, end to end

Pressing **Front**:

1. The Navigate tab has left `#RB_ViewFront` visible.
2. The click handler calls `bonsai.ops.run( 'view.look', { side: 'FRONT' } )`.
3. The session registers that operation (`src/modules/view/ops.js`) when it starts. `poll()` refuses the run when there is no viewer.
4. The operation maps `"FRONT"` to the viewer's view id and calls `setStandardView` on the viewer. The camera is not part of the state, so nothing is recorded for undo.

Pressing **Hide** is the path that records history. `object.setHidden` writes the GlobalIds of the selection into the state, the viewer follows, and Ctrl+Z puts the earlier state back. The next save keeps it.

## Adding a button

1. Add a `button(...)` row in `config.ribbon.js`, in the work mode where it should appear.
2. Give it a `operation` and its `args`. If the operation exists (`object.hideAll`, `object.setColor`, and the rest of [reference/](reference/README.md)), that is enough.
3. For a new operation, add a `Operation` subclass to the file of its domain (`src/modules/<domain>/ops.js`), or to a plugin.
4. Rebuild (`npm run build` or `npm run dev`) and reload.

The button id must be unique. gui2 uses it as the DOM id, and `bindRibbon` looks the element up with `getElementById`.
