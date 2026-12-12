<!-- This file was generated with the assistance of an AI coding tool. -->

# Changelog

Each release of `@aeco-dev/bonsaiweb`, newest first. The package is alpha: its version is the date of the release, `0.0.0-alpha.YYYYMMDD`. Each release can change exported names; this file then says what to change in your code.

## 0.0.0-alpha.20261212.3

### Structural

- The structural functions read the structural analysis model of an IFC file: `readStructural()` gives the nodes and their supports, the members, the load cases, the combinations, the loads and the results, as plain data. `addLoadCase()`, `editLoadCase()`, `removeLoadCase()`, `addLoad()`, `editLoad()`, `removeLoad()` and `setSupport()` edit it. They use `api/structural` and `util/structural` of IfcOpenShell, and work in Node too. See [Structural analysis model](docs/guides/structural.md).
- The new app **Structural** (`apps/structural`) draws the analysis model over the 3D view: members, nodes, supports, the loads of a load case or a combination, and a result along the members (moments, shear, axial force, deformed shape). It edits the supports, the loads and the load cases, one undo step each, and saves the IFC file.
- The app starts with a choice of three examples: an office building (building elements and their analysis model), a truss footbridge (an analysis model only), and the portal frame. The office building and the footbridge have six load cases and eight EN 1990 combinations, with results. `scripts/structural-examples.py` makes them, and `scripts/structural-results.mjs` adds the results of `analyse()`.
- `analyse()` is a linear static analysis of a 3D frame in the page or in Node: point, line, area and self-weight loads, moment hinges, springs. `envelope()` gives the largest and smallest values of some combinations. `writeResults()` puts results into the file. `addLoadCombination()`, `removeLoadCombination()` and `combinationsEN1990()` make the combinations of EN 1990.
- `checkMembers()` gives the preliminary utilisation of each member (cross-section, no buckling), the deflection of the beams and the drift of the columns. `reactionSchedule()`, `loadTakedown()` and `takeOff()` give the schedules, and `structuralReport()` a calculation report as one HTML document.
- The app analyses the model again after each edit, and tells when the results of the file are out of date. It has a toolbar over the view (load case, combination or envelope; My, Mz, Vz, Vy, N, T, deformed shape, reactions, utilisation; scale), a box with the largest and smallest values, a chart of the selected member, the tables Results, Reactions and Checks, an EN 1990 combination button and a report button.
- Frame3DD is a second solver: `analyseFrame3dd( model, runFrame3dd )` analyses a model with the new library `@aeco-dev/frame3dd-wasm` (Frame3DD as WebAssembly, GPL-3, built in the fork [myoualid/frame3dd](https://github.com/myoualid/frame3dd)). The package does not import the library: the page gives `runFrame3dd`. The library is an optional peer dependency. The site of Bonsai Web serves it, with its source, for the Structural app, which links to the source. The app loads it when the user picks it in the new **Solver** field. `analysisFrame()` gives the frame that a solver solves, and `combineResults()` adds the combinations to the results of the cases.
- A page that loads the structural functions needs these entries in its import map: `@aeco-dev/ifcopenshell/api/attribute`, `api/group`, `api/structural`, `util/element`, `util/structural` and `util/unit`.

## 0.0.0-alpha.20261212.2

### Review

- The new app **Review** (`apps/review`) is the project review of an IFC model, on a page of its own with no viewer: the programme (Gantt), the cost plan, the resources, the orders, the cash flow, and the business plan and sales tabs of a project that has one. It is the review of Construction Protocol, ported. The progress that the user enters is in the context (one undo step each); **Save to IFC** writes it into the model. See [its README](apps/review/README.md).
- `readContextData( file )` reads the data of a saved context (.zip or .ifcfed) and opens no model. The Review app uses it to put the data of the last visit on an IFC that it loads again.

### Bunny

- The app Rabbit is now **Bunny** (`apps/bunny`). A visit that starts with no model shows the bunny mascot, which the viewer has in it.
- `markSaved( context )` is exported: a page that opens a start model calls it, so that the start model alone is no unsaved work.
- The viewer has two models in it, `'sample'` and `'bunny'`. `viewer.sampleFile( name )` gives one as a File, which `loadModel` opens as any other model.
- An `.ifcview` of one mesh drew nothing when it was opened again (for example from the `.ifcview` cache): the viewer wrote no chunk for it. Now it does.

### Clash coordination

- The clash operations (`addClashRule`, `runClash`, `setClashStatus`, `showClash`, …) test clash sets (hard, touch or clearance) between the elements of the models, in the convert worker, with the clash tree of IfcOpenShell. Each clash keeps its status, assignee, comment and viewpoint from run to run, and knows the storey of its two elements. `editClashes()` changes many clashes in one undo step; `saveClashViewpoint()` keeps the camera for a clash, and `showClash()` goes back to it. `toIfcClashJson()` writes the IfcClash JSON.
- The new app **Coordinate** (`apps/coordinate`) is the clash review, on a page of its own with no shell: the 3D view fills the page, and panels that collapse float on it (models and clash sets, the numbers of the set, the clash, the review). The review is a spreadsheet: search, group by storey, location, element types, models, status or assignee, and check a row or a whole group to change many clashes at once. See [Clash coordination](docs/guides/clash.md).
- `@aeco-dev/bonsaiweb/gui` has `spreadsheet()`: rows in columns, a header that sorts, groups that close and open, check boxes for many rows, the arrow keys, cells that the user edits, and long lists drawn in pages.
- `@aeco-dev/bonsaiweb/gui.css` and `@aeco-dev/bonsaiweb/fonts.css`: the styles of the GUI, for a page with no shell.
- The assets folder has two more wasm files: the OpenCASCADE kernel and the clash tree.

### Unsaved sessions

- `recoveryCopies()` lists the context zips that `opfsStorage()` keeps, newest first, with their time, size and models.
- The apps give each visit its own recovery copy. At the start, a dialog shows the unsaved work of the earlier visits. The user opens a session, deletes it, or starts a new session. Before, the apps asked "Open it?" for one copy, and a "no" deleted it.

## 0.0.0-alpha.20261212

### The live model in the Federation panel

- The **Edit** switch of a row in the Federation panel shows that the IFC data of the model is open (its live file). A click on it opens or closes the IFC data. Before, a checkbox showed or hid the model.
- An eye button shows or hides a model. The row of a hidden model is dim.
- `createShell( container, { keepLive: true } )` keeps one model live: the first model with an .ifc opens its live file, and the panel does not close the last one. Bunny uses it.
- When the IFC data of the active object's model is closed, the Properties panel shows a note with an **Open IFC data** button.

## 0.0.0-alpha.20261211

### Three signals removed

- `Signals` has no `ready`, `destroyed` and `panelRequested`. The library never sent them. `createEngine()` resolves when the engine is ready, `destroyEngine()` is the call that ends it, and `requestPanel()` shows a panel.

### Shorter docs

- The docs are shorter. [Getting started](docs/getting-started.md) makes a Vite app step by step.
- Each code sample of the docs is a file in `docs/examples/`, and a test runs it. Together, the samples use each export. [Concepts](docs/concepts.md) has one sample for each group of functions.
- [Install](docs/guides/install.md) replaces `distribution.md`. [File formats](docs/formats.md) replaces `ifcfed.md` and `shared-zip.md`. [Concepts](docs/concepts.md) has the functions of `features.md`.
- The [reference](docs/reference/README.md) shows the functions first. Each function has a complete example, and each parameter has a name. The operations (`setColor`, `loadModel`, …) show as functions, not as variables. A test compiles each example.
- The summary of each function says what it does, in plain words.
- `createEngine( container, { assets: '/bonsai/' } )` takes a path from the page. Before, only a full URL worked.
- `exportModel( context, modelId, 'view' )` waits for the `.ifcview` that the viewer writes after it draws an `.ifc`. Before, an export directly after an open threw `NOT_FOUND`.

### IfcOpenShell from @aeco-dev/ifcopenshell

The peer dependency is `@aeco-dev/ifcopenshell`, not `ifcopenshell`. It is one package with the IfcOpenShell JS and its wasm, and it has the lazy open, the split schema and the triangulation id that the upstream `ifcopenshell` 0.9 does not have.

- Install `@aeco-dev/ifcopenshell` beside the package, in place of `ifcopenshell` and `@ifcopenshell/wasm`.
- Import `@aeco-dev/ifcopenshell`, `@aeco-dev/ifcopenshell/api/<module>` and `@aeco-dev/ifcopenshell/util/<module>`.
- In an import map, `@ifcopenshell/wasm` and `@ifcopenshell/wasm/api` become `@aeco-dev/ifcopenshell/wasm` (`wasm/browser.js`) and `@aeco-dev/ifcopenshell/wasm/api` (`wasm/wasm/ifcopenshell_api.mjs`).
- An import map also maps `temporal-polyfill`, which `@aeco-dev/ifcopenshell/api/pset` imports. [Install](docs/guides/install.md) shows the entry.

### A default ribbon, and two apps

- `createShell( container )` needs no options. With no ribbon, it is `defaultRibbon` (the work modes Federation, Navigate and View); with no layout, a small screen shows the properties first. An app filters `defaultRibbon.buttons` or appends its own groups.
- `apps/` replaces `app/`: Zero (a viewer) and Rabbit, now Bunny (the user opens the live files to work on). They are TypeScript, and import the package by its name. One browser test checks the rule of each app. The configuration files of `app/configuration/` are gone: the default ribbon is in the package.
- The convert worker starts with the first `.ifc`, not when the page is idle: a page that shows only `.ifcview` files loads no worker and no wasm.
- The Spatial panel loads the IFC layer only when a model has a live file.
- The docs have a table of the files that each use needs.
- `docs/learn/` holds lessons that run in the browser, cell by cell: show a model, select and colour, read the properties. A browser test runs each cell.

### A plain viewer at start

- The viewer starts empty: no sample model of its own, no grid, no fog, no corner axis and no origin axes. Before, it drew a slab, a wall and a beam that the context did not list (`listModels` gave no row for them), and the engine turned the origin axes on.
- The ribbon and `setOverlay` turn the grid and the axes on; `setBackground` turns the fog on. The context saves them as before.
- A model is the first thing that the viewer draws. Its geometry now draws when the GPU memory of the viewer is still empty; before, the sample of the viewer made that memory first.

### The kernels as an option

- `createEngine( container, { kernels } )` gives the kernels that make the geometry of an `.ifc`, in order. The default stays manifold, then OpenCASCADE. With one kernel, the iterator uses that kernel alone, not a hybrid.

### One GUI package, with functions

`@aeco-dev/gui` 0.3 replaces `@aeco-dev/gui` 0.2 and `@aeco-dev/layout`. Its widgets are functions that return DOM elements.

- The gui is built into the package, as the viewer is. Remove `@aeco-dev/gui` and `@aeco-dev/layout` from your `package.json` and from the import map of your page. A plugin panel imports the widgets from `@aeco-dev/bonsaiweb/gui`.
- A panel that uses the gui changes its widgets: `button( 'Save', onClick )` in place of `new Button( 'Save' )`, `column( a, b )` in place of `new StackPanel( … ).add( a, b )`, and `text.textContent = …` in place of `text.setValue( … )`. A panel of plain DOM code does not change.
- `createShell( container, { ribbon, layout, logo } )`: the `ui` option, with `WorldComponent`, is gone, and so are the types `UiConfig` and `WorldNode`. The page has no widget tree. `layout` is `{ left, right, bottom, compactPanel }`, and `logo` is the URL of an image for the footer.
- `shell.workspace` is the page. It replaces `shell.world`, `shell.layout` and `shell.footer` (`shell.workspace.footer`). `shell.workMode` is gone: read `shell.workspace.ribbon.selected`.
- `PanelSpec` has no `group`. A ribbon control has no `workMode` (its group has one) and no type `'Dropdown'`.
- The fonts load in their own `<style>`, so the styles of the widgets do not wait for the font host.
- The status bar hides after its last message. A click on a model row of the Federation panel changes its checkbox. A number field is a native field.

### Context, not project

IFC uses the word project (`IfcProject`). The record of the library is now a context. The sections below use the old names: read them with this table.

| Before | Now |
| --- | --- |
| `Project`, `createProject`, `openProject`, `clearProject`, `describeProject`, `showProject` | `Context`, `createContext`, `openContext`, `clearContext`, `describeContext`, `showContext` |
| `saveProject`, `saveProjectZip`, `writeProject`, `projectFiles` | `saveContext`, `saveContextZip`, `writeContext`, `contextFiles` |
| `readProjectFiles`, `writeProjectFiles` | `readContextFiles`, `writeContextFiles` |
| the signals `projectOpened`, `projectSaved` | `contextOpened`, `contextSaved` |
| `describeProject(…).project` | `describeContext(…).name` |
| `PanelContext`, `mount( context )` | `PanelTools`, `mount( tools )` |

The page shows "Federation": the ribbon tab, the panel (id `federation`), the default file name `federation.ifcfed`, and the actions New Federation and Open Federation. A new model is `Project.ifc`, after its `IfcProject`.

### One saved record

- `Context` has no `saved` and no `current`: read `context.selection`, not `context.current.selection`, and write `draft.render`, not `draft.saved.render`. `Saved` and `Current` are `ContextData`.
- A save writes the whole context, so an open gives the same session again: the selection, the active element, the viewer flags, the mouse preset, the snapshot settings and the measurement too. The schema stays `bonsaiweb/1`: a file of an earlier version opens, and the keys it does not have take their first value.
- Three keys are page facts (`PageFact`): `models`, `undo` and `lastSave`. This page computes them: a save does not write them, an open starts them again, and a change of them counts no revision.
- Each other change counts a revision, is an undo step and makes the context dirty, as in Blender: a click that selects an element is one undo step.
- `pluginSaved`, `setPluginSaved`, `pluginCurrent` and `setPluginCurrent` are `pluginData` and `setPluginData`. The field of `definePlugin` is `data: { version, initial }`, not `saved`.
- The internal undo history is `context.history`; `context.undo` is the count of steps.

### Dependencies by name

- `dist/` imports `ifcopenshell` and `@aeco-dev/gui` by their names, not by jsDelivr URLs. Install `ifcopenshell` beside the package: it is a peer dependency, so the app, Bonsai Web and each plugin use one copy. The package runs in Node.
- A page with no build tool needs an import map for the dependencies ([Install](docs/guides/install.md#with-no-build-tool)).
- The files that only this package has are in `dist/assets/`: the viewer, the convert worker with its own ifcopenshell code, and the wasm that the worker loads. `createEngine( container, { assets } )` gives their URL; the default is beside `index.js`. An app that bundles the package copies `dist/assets/` to its server.
- The shell adds the gui styles as text, as it adds its own: the page loads no stylesheet of the GUI package.
- `npm run build:local`, `npm run test:cdn` and `tests/browser/cdn/` are gone. `npm run serve` serves this package; `npm run test:ui` also opens `docs/examples/viewer.html`.

### One entry

- The package has one entry: import everything from `@aeco-dev/bonsaiweb`. The sub-paths `/undo`, `/storage`, `/operations`, `/ifc`, `/shell`, `/testing` and `/bonsai.css` are gone: change `from '@aeco-dev/bonsaiweb/undo'` to `from '@aeco-dev/bonsaiweb'`.
- The shell adds its own styles to the page. Remove the `<link>` to `bonsai.css`.
- `createShell` resolves a promise: write `await createShell( … )`. It loads the shell and the gui on first use.
- `BUILT_IN_PANELS` and the `panels` option of `showProject` are loaders, `() => import( … )`, as a plugin's panels are.
- The IFC helpers (`describeElement`, `psetValues`, `editPset`, `spatialTree`, …) are async: `await` them. They load ifcopenshell on first use.

### Operations

- An operation is its function: `setColor` is a function and an operation. `objectSetColor`, `viewFitAll` and the other wrappers are gone, and so are the group objects. The id of an operation is the name of its function: `setColor`, not `object.setColor`.
- `runOperation( project, operation, ...args )` takes the arguments of the function, not one object: `runOperation( project, setColor, '#d04040' )`. A ribbon control gives them as a list: `args: [ 'FRONT' ]`.
- `defineOperation( { id, label, run } )` gives `run` back with the fields on it. Call it as a function, or run it with `runOperation`.
- `setColor( project, color, ids )` takes the colour first. With no ids, `setHidden`, `isolate` and `setColor` take the selection: the default is in their signature.

### IFC edits

- Edit IFC data inside a `step`. The step marks each live file that it changed as edited, with or without undo. `markFileEdited` is gone.
- `editPset( entity, name, properties )` takes the entity: the file comes from `entity.file()`.
- `runOperation` is in the undo part, beside `step`.
- `describeObject`, `summarizeObject` and `ObjectSummary` are gone. Get the entity with `findEntity( project, guid )`, then call `describeElement( found.entity )` or `summarizeElement( found.entity )`.

### Elements by GlobalId

- The public API names elements by GlobalId only. `Ids` is a GlobalId or a list of them; `current.selection` holds GlobalIds; `Pick` has `guid`, `modelId`, `name` and `type`. The viewer's `objectId` and `sourceId` are internal.

### Loading

- `loadIfc`, `loadView`, `addModel` and `fetchFile` are public: open a file, then add it to a project.
- With a viewer, `loadModel` and `openContext` only draw an `.ifc`: the live file does not open. `openLiveFile( context, modelId )` opens it from the `.ifc` bytes that the engine keeps, and `closeLiveFile( context, modelId )` closes it; the model stays drawn and its edits stay. Code that reads `liveFile` or `findEntity` after a load calls `openLiveFile` first. A headless engine opens the live file at load, as before. A row of `listModels` has `ifc`: the model has an `.ifc`, so its live file can open. The Federation panel has a live file button in each such row.
- `selectByClass` reads the class of each element from the element table of the viewer and the IFC4 class tree, not from the live files: it selects in a model with no live file, and in an `.ifcview`. `matched` counts the GlobalIds of the class that the viewer draws.
- `createEngine( container, { workerCount: 4 } )` converts an `.ifc` of 16 MB or more on 4 workers. The iterator plans one task for each shape, with each element that has it, and each worker takes a part of the tasks: a shape that many elements share converts once. One file converts at a time. Each worker opens the whole file, so memory grows with the number. The default is 1.

### Types

- The engine's fields other than `alive` and `container`, and the project's `watchers`, `listeners` and `undo`, are internal: they are not in the declarations.

### Shell

- A panel's `mount()` returns `{ root }` as an `HTMLElement`, not a gui `Control`. Any DOM code makes it. With a gui widget, give its `dom`.
- A ribbon control has `pressed( context )` in place of `state` and `pointer`. `state: 'ortho'` is `pressed: ( context ) => Boolean( context.viewerFlags?.ortho )`. A pointer button is `{ operation: setPointer, pressed: ( context ) => pointerOf( context ) === mode, value: ( on ) => [ on ? mode : 'select' ] }`.
- `pointerOf( context )` gives what a click does now: `select`, `fly`, `measure.length` or `measure.volume`.
- `DialogSpec.ribbonButton` is gone. Each ribbon button with `panel: id` shows whether the dialog of that panel is open.

### Removed

- `off`, `once` and `SIGNALS` are gone. `on( project, name, fn )` returns the function that stops it: call that in place of `off`. The interface `Signals` says what each signal means.
- `errorData` and the type `ErrorData` are gone: read `code`, `message` and `operation` from the error.
- The error code `NO_TRANSACTION` is gone: nothing threw it.
- `whenDrawn` is gone. Nothing waits for the viewer to draw a model: the engine gives the viewer the assemblies of a model, and the home view of an opened project, when the viewer reports the model drawn. Follow the signal `modelLoaded` to act on a drawn model.
- `createTestProject` and `addTestModel` are gone. The package ships no test helpers. A test of a plugin can run an operation on `createProject()`, which has no engine.
- A recipe of `update` changes the draft only. It can no longer return a whole new `{ saved, current }`: what a recipe returns is ignored.

### Checks

- A function no longer checks at run time what its TypeScript type says. `select`, `setActive`, `setClipping`, `setShading`, `setPointer`, `setPreferences`, `exportModel`, `writeProject` and `bonsaiError` no longer throw for a value that the type forbids.
- `lookFrom` takes the name of a side only, not its number.
- `defineOperation`, `definePanel` and `definePlugin` no longer check the id and no longer freeze the record.
- An id is `crypto.randomUUID()`: the page must be a secure context (https or localhost), as the viewer needs.
- `npm run size` checks one budget, the entry at once. `scripts/size-budget.json` and the four sample pages are gone.
- `npm run serve` listens on `127.0.0.1` only.
- The geometry converts with two kernels, manifold then OpenCASCADE (`hybrid-manifold-opencascade`), not four: `dist/assets/` carries two kernel plugins less.
- The engine compares the parts of the context by reference: `reconcile` no longer writes `except` and colour lists as JSON to compare them.
- The engine finds the visible objects and the objects of GlobalIds through a `Set` and a `Map`, not through a list search for each row. On a federation of 18 507 elements, `isolate` of 4 465 walls takes 12 ms, not 2.5 s.

### Corrections

- A recipe that put in a value made from the draft, for example a filtered list, and then read that value again left a draft in the project. The project now holds plain data only.
- A recipe that put a record in front of a record with the same data, then changed one of the two, changed both. Each record now changes alone.
- An element was drawn twice when it streamed without the other elements of its mapped shape, for example after an edit of that element. It is now drawn once.
- The Properties panel read an element of a closed file when the context was cleared during its read: an unhandled error. It now finds the element after the read starts.
- An open with a saved selection made the context dirty: the viewer reported the selection back, and the engine made its first element active. A report of the selection that the context already has now changes nothing.

## Planned as 0.1.0 (not published)

These changes were planned as `0.1.0`, which was never published. The first alpha has them and the changes above. `0.0.1` was an early build with a session object (`Bonsai`, `bonsai.ops`, `bonsai.tool`): code written for it must be changed as below.

### Data and functions

- The library is TypeScript, and the package has its declarations, one `.d.ts` for each entry.
- There is no session object. `createProject( engine )` makes a project: one record with `saved` (what a project file holds) and `current` (what is true now). The functions of each domain take it first: `setColor( project, ids, color )`.
- `update( project, recipe )` is the only write, and copies only the parts that change. `subscribe( project, selector, fn )` follows a part.
- `createEngine( container )` makes the viewer, and rejects with `NOT_SUPPORTED` in a browser with no WebGPU. `createEngine( null )` is headless.
- Signals are `on( project, name, fn )`, `once` and `off`; `SIGNALS` says what each one means.

### Entries

- The main entry holds the project, the engine and the three domains: `model`, `object` and `view` (the camera, display, named views, scene settings, pointer mode, measurement and preferences). The package has no side effects, so a bundler keeps only what a page imports.
- `@aeco-dev/bonsaiweb/undo`: `attachUndo`, `step`, `undo`, `redo`, `addUndo`, `clearUndo`.
- `@aeco-dev/bonsaiweb/storage`: `fileSystemStorage`, `opfsStorage`, `downloadStorage`, `writeProject`, `saveProject`, `saveProjectZip`, `autosave`.
- `@aeco-dev/bonsaiweb/ifc`: the IFC helpers (`describeElement`, `psetValues`, `editPset`, `spatialTree`, …). `liveFile( project, modelId )` and `findLive( project, guid )` give the live files.
- `@aeco-dev/bonsaiweb/operations`: the operations in groups (`object.setColor`, `view.fitAll`, …), `defineOperation`, `runOperation`.
- `@aeco-dev/bonsaiweb/shell`: `createShell`, `showProject`, `definePanel`, `definePlugin`, and the plugin data functions.
- `@aeco-dev/bonsaiweb/testing`: `createTestProject`, `addTestModel`, `fakeViewer`.
- `@aeco-dev/bonsaiweb/full` and `dist/bonsai.js`, `dist/bonsai-full.js` are gone. Import the entries you use; `dist/index.js` is the main one.

### From 0.0.1

| 0.0.1 | 0.1.0 |
| --- | --- |
| `createBonsai( { container } )` | `createProject( await createEngine( container ) )` |
| `bonsai.ops.run( id, args )` | The domain function, or `runOperation( project, object.setColor, args )` from `/operations` |
| `bonsai.state.get()`, `bonsai.context.get()` | `project.saved`, `project.current` |
| `bonsai.state.subscribe( selector, fn )` | `subscribe( project, ( p ) => …, fn )` |
| `bonsai.signals.on( name, fn )` | `on( project, name, fn )` |
| `bonsai.ops.undo()` | `undo( project )` after `attachUndo( project )` |
| `bonsai.tool.Ifc.get( modelId )` | `liveFile( project, modelId )` |
| `bonsai.tool.Federation.open( file )`, `.save()` | `openProject( project, file )`, `saveProject( project )` |
| `class … extends Operation` with a JSDoc typedef | `defineOperation( { id, label, available, run } )` |
| `new Shell( bonsai, { ui, ribbon } )` | `createShell( container, { ui, ribbon } )`, then `showProject( shell, project, { plugins } )` |
| `class … extends Panel` | `definePanel( { id, spec, mount } )` |
| `definePlugin( { state, ui } )` | `definePlugin( { saved, panels, ribbon } )` |
| `plugins.state( id )`, `plugins.setState( id, … )` | `pluginSaved( project, plugin )`, `setPluginSaved( project, plugin, data )` |
| `fakeTools`, `testOperation( Class, args )` | `createTestProject()`, `runOperation( project, operation, args )` |

The `.ifcfed` and `.bonsaiweb.json` files are the same: a project saved by 0.0.1 opens in 0.1.0.
