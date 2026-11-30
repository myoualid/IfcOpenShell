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

`app/headless.html` maps the headless flavour (`../dist/bonsai.js`) and creates the `Bonsai` without a `Shell`. Its map has no `@aeco-dev/gui` or `@aeco-dev/layout`. That page is the viewer and the commands, with no ribbon or panels. `window.bonsai.run( 'viewer.viewAll' )` is how a host runs a command.

A parent frame can also talk to it with `postMessage( { channel: 'bim', id, op, ... } )`. `op: 'tools'` returns `bonsai.commands.tools()`, the commands as agent tools with a JSON Schema each. `op: 'call'` with `name` and `args` runs one (`bonsai.run`) and returns its result as JSON of at most 700 characters. `context`, `element` (`guid`) and `select` (`class`) are short forms of `project.describe`, `element.summarize` and `viewer.selectByClass`.

A bundler imports the same names and does not need that map. Styles for the shell come from `gui.css`, `layout.css`, and `app/css/main.css`. See [distribution.md](distribution.md).

`window.bonsai` is the live session: `bonsai.run`, `bonsai.state`, `bonsai.on`, `bonsai.project`, `bonsai.models`, and `bonsai.viewer.api`, the viewer. `bonsai.shell` is the shell. The `ready` event fires once the viewer and ifcopenshell are up. `app/boot-bonsai.js` is where the page chooses its plugins and storage, opens a `?src=` link, offers to recover an autosave, and turns on autosave.

## Configuration

`app/index.html` imports `app/configuration/config.js` and passes it to `Bonsai` and `Shell`. That module assembles the four pieces the host reads.

| File | Export | Effect |
|------|--------|--------|
| `config.ui.js` | `WorldComponent`, `layoutConfig` | The widget tree and the sizes of the four workspaces |
| `config.modules.js` | `CoreModules` | Which modules activate, in order |
| `config.geometry.js` | `GeometryConfig` | IfcOpenShell kernel, and worker or main thread |
| `config.ribbon.js` | `workModes`, `ribbonButtons`, `defaultWorkMode` | Header tabs and the buttons on the ribbon |

`GeometryConfig` sets the startup defaults for converting `.ifc` to `.ifcview`:

```js
{ kernel: "manifold", thread: "auto" }
```

`kernel` is the IfcOpenShell geometry plugin (`opencascade`, `manifold`, `passthrough`, …). `thread` is `auto`, `worker`, or `main`. `auto` and `worker` convert in a worker at every file size; `main` is an explicit opt-in. `project.load` and `project.loadSample` take the same keys in their `options` argument to override them for one load, so a ribbon button can pin a kernel:

```js
button( "RB_SampleOcc", "Sample (OpenCascade)", "add", { command: "project.loadSample", args: { options: { kernel: "opencascade" } } } )
```

At runtime, `bonsai.run( 'settings.setGeometry', { options: { thread: "main" } } )` changes the defaults for later loads.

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
  WorkspaceBottom          terminal
  WorkspaceLeft            project, spatial hierarchy
  WorkspaceRight           properties
  Viewport
    Windows                window manager; the viewer canvas is added later
  Footer                   progress and status
```

`layoutConfig` opens the left, right, and bottom regions and sets their starting sizes: top bar 86px, left 320px, right 340px, bottom 260px, minimum panel 160px.

`CoreModules` turns on every built-in module:

```js
{ id: "project", active: true },
{ id: "spatial-hierarchy", active: true },
{ id: "properties", active: true },
{ id: "viewer", active: true },
{ id: "code.terminal", active: true },
```

Set `active: false` to skip a module on the GUI page. Its operators stay unregistered and its panel is not created. The headless page does not read this list; it registers every operator.

## Ribbon

The header starts on the **Project** work mode. A button with a `workMode` is shown only in that mode. The Panels button has no mode, so it stays visible on every tab.

| Mode | Buttons |
|------|---------|
| Project | Load IFC, Load sample |
| Navigate | Front, back, left, right, top, bottom, view all, frame selection, and the Blender, Rhino, Revit, and web navigation presets |
| Viewer | Hide and show selection, show all, hide all, isolate, x-ray, clear colours, selection outline, clear selection |

A button is data:

```js
button( "RB_ViewFront", "Front", "filter_center_focus", { command: "viewer.setStandardView", args: { view: "FRONT" } } )
```

That is id, label, Material icon, and what it does: a `command` with its named `args`, a shell `action` (`open`, `save`, `snapshot`, …) or a `panel` to show. The group gives the work mode. `bindRibbon` finds the element gui2 created for that id, listens for clicks, and hides it when another mode is selected.

Panels runs the `panels` action: a checkbox list of the docked panels. Checking a row mounts that panel in its default workspace.

## What you see

**Left, Project.** One row per loaded model, with a visibility checkbox (saved in the project), placement, and the download dialog for its `.ifc`, `.ifcview` or both. The save button runs the shell's `save` action.

**Left, Spatial.** A tree of the live IFC: project, site, building, storey, and the products contained in them. Choosing a row selects the matching viewer object by GlobalId. Choosing in the viewport highlights the matching row. Visibility actions on a node call the scene tools. The tree is built when the live file is open, so it fills in on `liveIfcReady` rather than at the first geometry frame.

**Right, Properties.** Follows the current pick.

- In edit mode it lists the entity class, predefined type, scalar attributes, type and container, property sets, and quantity sets.
- In view mode, or while conversion is still opening the live file, it shows the type, name, and GlobalId stored on the sidecar pick.

**Bottom, Terminal.** A JavaScript prompt (`bonsai >`) with sessions, history, and completions. The header holds the session tabs and icons to create, clear, and close a session. A side column holds snippets in two tabs: `bonsai.ifc` queries the model and selection, and Commands runs commands (`viewer.viewAll()`). Open or close the panel from the ribbon's Terminal button.

**Command bar.** Typing `c` then `d` over the viewport opens an empty command line there, like AutoCAD's. The menu lists matching commands (`grid` finds `viewer.toggleGrid`), then the values of the argument under the cursor. A line runs as JavaScript (`viewer.setStandardView('TOP')`, or `viewer.setStandardView({ view: 'TOP' })`) or as `command arg arg` (`setStandardView TOP`, `toggleGrid off`, `setColor $sel #f40`). `$sel`, `$entity`, `$model` and `$last` are built in, and `name = …` keeps a variable in the session. Enter on an empty line repeats the last command; Esc closes. It shares the terminal panel's session and history. Commands describe their arguments for the menu with `static params`.

**Viewport.** `bonsai.viewport` fills the Viewport region, and `#viewer-canvas` fills it. Orbit uses the Blender preset until a Navigate button changes it. Dropping a file on the viewport loads it. Drops anywhere else on the window are cancelled so the browser does not navigate away.

**Footer.** A status bar. It shows dependency loading, then conversion progress, then settles to a short "ready" message.

## Loading a model

Open runs the shell's `open` action: the page's storage picks a file (`.ifc`, `.ifcview`, `.ifcfed`, `.glb`, `.zip`) and `project.load` opens it. Drag-and-drop uses the same command.

Load sample runs `project.loadSample`, which fetches the sample IFC copied from `app/files/ifc/window_wall.ifc` into `dist/` and loads it like a file.

For a `.ifc` that is not already in the scene, the sequence is:

1. `modelLoadStarted` fires with the filename. The footer and the boot log follow the convert phases.
2. The bytes are tessellated into a `.ifcview` with the kernel and thread from `GeometryConfig` (by default manifold in a worker), unless the command was given overrides. The sidecar stays in memory; a project save writes it.
3. The viewer loads the sidecar. `modelLoaded` fires. The Project panel gains a row, in view mode.
4. The main thread opens the same bytes with IfcOpenShell, after loading the schema plugin named in the file header. `liveIfcReady` fires. The model switches to edit mode, and the spatial tree and properties panel fill in.

Loading a second file adds it. It does not replace the first. New, on the ribbon, starts an empty project (and asks first when the project has unsaved changes).

A `.ifcview` alone stays in view mode: geometry and the sidecar's basic fields, with no property sets. A zip that contains both files takes the fast path and skips conversion.

## A click, end to end

Pressing **Front**:

1. The Navigate tab has left `#RB_ViewFront` visible.
2. The click handler calls `bonsai.run( 'viewer.setStandardView', { view: 'FRONT' } )`.
3. The viewer module registered that command at boot. `poll()` requires a live viewer.
4. The command maps `"FRONT"` to the viewer's view id and calls `viewer.setStandardView`. The camera is not part of the document, so nothing is recorded for undo.

Pressing **Hide** is the path that records history. `viewer.setVisible` writes the GlobalIds of the selection into the document, the viewer follows, and Ctrl+Z puts the earlier document back. The next save keeps it.

## Adding a button

1. Add a `button(...)` row in `config.ribbon.js`, in the work mode where it should appear.
2. Give it a `command` and its `args`. If the command exists (`viewer.hideAll`, `viewer.setColor`, and the rest of [reference.md](reference.md)), that is enough.
3. For a new command, add a `Command` subclass to the module that owns the behaviour (`src/modules/<id>/commands.js`), or to a plugin.
4. Rebuild (`npm run build` or `npm run dev`) and reload.

The button id must be unique. gui2 uses it as the DOM id, and `bindRibbon` looks the element up with `getElementById`.
