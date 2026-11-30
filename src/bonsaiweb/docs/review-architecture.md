<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture review 2: Bonsai Web as a JavaScript library

> **Status, 2026-11-30: implemented.** The refactor below is done, with the old API removed (no compatibility layer). [architecture.md](architecture.md) describes the result; [Implementation](#implementation) at the end lists what changed from this plan and what is left. The review is kept as written.

Scope: `src/bonsaiweb` on branch `aeco`, working tree of 2026-11-30. Baseline: `npm test` passes (120 pass, 6 skipped, 0 fail).

[audit-architecture.md](audit-architecture.md) fixed the contract *inside* the Blender shape: typed operators, one result shape, layer rules, a generated reference. That work is good and most of it stays. This review asks a different question: **is the Blender shape the right one for a browser library?** For most of it, the answer is no.

## Verdict

Blender's architecture assumes one process, one global `bpy`, one open file, and a UI that can only call operators. A JavaScript library must assume the opposite: many instances on a page, an explicit lifetime, state that can be serialised, and a host that owns the page.

Bonsai Web copied the Blender assumptions, and four problems come from them:

1. **`new Bonsai()` is a facade over globals.** The class looks like an instance. The state is process-wide.
2. **State has no owner, so it cannot be saved.** One model lives in four places. Save scrapes the viewer.
3. **A save loses edits.** This is a bug, not a style issue. Fix it first ([P0](#p0-a-save-loses-ifc-edits)).
4. **The library acts like an application.** It reads the URL, binds keys on `document`, patches `fetch`, and writes a global.

The strong parts are the command catalog (`ops.describe`, `ops.tools`, `ops.call`), the worker pipeline, the `.ifcview` sidecar, the headless / full split, and the `.ifcfed` compatibility with the desktop app. Keep them. Build the rest around them.

## P0: a save loses IFC edits

`Project.Download` (`src/modules/project/operators.js:248`) and `Loader.liveIfc` (`src/tool/Loader.js:215`) prefer the **cached upload bytes** over the live file:

```js
let ifc = bundle?.ifc?.data ? { name: bundle.ifc.name, data: bundle.ifc.data } : null;
if ( ! ifc ) { /* only then: file.toString() */ }
```

`Loader._attachLive` caches those bytes for every `.ifc` that is opened (`Loader.js:721`). The Costing and Planning addons write to the live file through `ifcopenshell.api.cost` and `api.sequence`. Nothing clears the cache after a write. Result: open `house.ifc`, add a cost schedule, save the project, and the zip holds the original `house.ifc` without the schedule. `Project.DownloadModel` has the same path.

Fix, in this order:

1. Keep a revision per model. Every IFC write increments it. The simplest hook: one `models.edit( modelId, ( file ) => … )` call that addons use for writes. It runs the change, increments `revision`, and emits `modelEdited`.
2. On save, use the cached bytes only when `revision === savedRevision`. Otherwise write `file.toString()`.
3. A model with IFC edits that change geometry has a stale `.ifcview`. Leave the sidecar out of the zip for that model (the next open converts again), or regenerate it in the worker.
4. Add a test: open the fixture, write one entity, save, read the zip, find the entity.

## How a library of this kind is normally built

These rules are what three.js, MapLibre, CesiumJS, Excalidraw and tldraw have in common. None is specific to BIM.

| Rule | What it means here |
| --- | --- |
| **An instance owns everything** | `createBonsai( options )` returns an object. All state, listeners, workers and the viewer hang from it. Two instances on one page do not see each other. `destroy()` releases all of it. |
| **State is data, separate from resources** | The document (what is saved) is plain, versioned JSON. Resources (ifcopenshell file handles, GPU buffers, workers) are held by services and found by id. |
| **One way to change state, one way to observe it** | Commands change state. A store notifies subscribers. Events are only for things that are not state: progress, errors, picks. |
| **The renderer is a projection** | The viewer shows the state. Open, undo and redo set the state, and one reconciler pushes the difference to the viewer. |
| **The host owns the page** | The library does not read `location`, bind keys on `document`, patch globals, or show file pickers. The app or the shell does. |
| **Plugins receive the instance** | `definePlugin( { id, setup( bonsai ) } )`. No global API object, no duck typing of exports. |
| **Types are part of the API** | JSDoc on everything, `tsc --checkJs` in CI, `.d.ts` emitted, command names and arguments typed. |
| **Headless is the product** | The UI is one consumer of the public API, like a script, a test or an agent. It has no private door. |

## Findings

### 1. Globals behind a class

`Bonsai` assigns module singletons to itself (`src/index.js:42-49`): `context`, `store`, `ops` and `tool` are the same objects for every instance. Beyond those, about 30 module-level variables in 12 files hold session state: `Viewer.js` (6), `Converter.js` (5), `Federation.js` (4), `Addons.js` (3), `Terminal.js` (3), `events.js` (3), `context.js` (2), `Loader.js` (2), and the `measure` instance.

Consequences:

- Two `Bonsai` on one page share the viewer handle, the models, the undo stack and the operator registry. The README works around this ("use one or the other on a page").
- `destroy()` does not reset the state. The registry, the Federation document, the open IFC files, the addon list and every signal listener stay. A second `new Bonsai()` after `destroy()` starts with the old state.
- `globalThis.bonsaiweb` exists because an addon that imports the bundle gets "a second Bonsai with its own state". That is the singleton problem showing up as an API.
- Tests cannot make a fresh session. They share one.

The Python `bonsai.tool` layer exists so that `core` functions can receive tools by injection and tests can swap them for mocks. Static classes over module state give neither of these: there is nothing to inject and nothing to swap.

### 2. One model, four records

| Record | File | Holds |
| --- | --- | --- |
| `store.models[]` | `tool/Ifc.js:54` (`Ifc.set`) | `{ id, name, file }` |
| Federation document + `modelBySource` | `tool/Federation.js` | path, display name, transform, visible, group, the stable id |
| `sidecarCache` | `tool/Loader.js:18` | upload bytes, the `.ifcview` file |
| The viewer's source table | IfcViewer | geometry, object ids, hidden set, colours |

Each operator keeps two or three of them in step by hand (`Scene.setModelTransform` writes the viewer and the Federation document). The scene has the same split: `sceneRecord.background`, the Federation unit and origin, and the viewer's fog and grids. `store.scene` and `context` are two read-only facades that read these at access time.

So there is no object that *is* the project. Save works by asking each place for its part (`Federation.captureViewer`, `Loader.bundle`, `Ifc.get`), and anything without a part is not saved.

### 3. What a save keeps, and what it drops

| Kept in the `.ifcfed` zip | Dropped |
| --- | --- |
| Models and paths | Hidden objects (except whole models) |
| Groups and group visibility | Colour overrides |
| Model transforms | Section planes and boxes |
| Unit and false origin | Measurements |
| One camera (`home_view`) | Render mode, x-ray, edges, fog, background |
| IFC and `.ifcview` bytes | Named views |
| | Review moments: `localStorage`, keyed by model *name* (`addons/review/engine.js:666`) |
| | Planning panel state: `localStorage` (`addons/planning/ui.js:145`) |
| | IFC edits, when upload bytes are cached ([P0](#p0-a-save-loses-ifc-edits)) |

There is also no dirty flag, no "Save" as opposed to "Save as", no recovery after a crash, and no "reopen last project".

### 4. Blender patterns that do not fit

| Pattern | Why Blender has it | Why it does not fit here | Do instead |
| --- | --- | --- | --- |
| `bpy.context` + `bpy.data` (`context`, `store`) | C data owned by Blender, exposed read-only to Python | Two facades of getters over the viewer. Neither is the source of truth, neither can be subscribed to | One store: `bonsai.state` with `get()` and `subscribe( selector, fn )` |
| `bonsai.tool.*` static classes | Dependency injection into `core`, mocks in tests | Static methods over module globals. No injection, no mocks | Services created by the session: `bonsai.viewer`, `bonsai.models`, `bonsai.ifc` |
| Positional operator arguments, `ops.Category.Name( a, b )` | `bpy.ops` actually uses keyword arguments | Positional order is fragile. `ops.call` already converts named to positional. The dynamic namespace cannot be typed or auto-completed | Named arguments only: `bonsai.run( 'viewer.setVisible', { ids, on } )`. Keep `bonsai.commands.viewer.setVisible( {…} )` as sugar with generated types |
| Every button is an operator (`kind: 'ui'`, 16 of them) | Blender UI can only call operators | A button can call `shell.panels.toggle( 'settings' )`. Panel toggles in the command registry need `panelToggled`, `followPanelRequests` and the `kind` filter in `ops.tools()` | Move them to a shell registry. The command registry holds only things a headless caller can do |
| Per-operator `undo()` | Blender also has global memfile undo | 2 operators are undoable (`Viewer.SetVisible`, `Viewer.ShowAll`). IFC edits from Costing and Planning are not. The mechanism costs more than it gives | Undo by state patches (free once state is a store) plus IFC snapshots or transactions (below) |
| Runtime addon enable / disable with `unregister` | Addons are Python modules in a long-lived process | A reload costs one second. Live unregister makes every addon remove its panels, listeners and ribbon perfectly, and `Shell` hide tabs | Addons are chosen at boot. The Settings checkbox saves the choice and offers a reload. Remove `unregister`, `addonToggled`, the ribbon hide logic |
| `globalThis.bonsaiweb` "like `import bpy`" | Python has one interpreter | Needed only because of finding 1 | `definePlugin( { setup( bonsai ) } )`. Plugins may import pure helpers from the package |
| `collectExports` (sorts exports by shape) | Blender's `register_class` per class | Duck typing; silent when a shape is wrong | The plugin object lists what it gives |
| Work modes and ribbon `RB_*` format | Workspace tabs | Two formats, labels repeated from operators | One format. A button names a command; label and icon come from the command |
| Global signal bus with 26 names | Blender `msgbus` | 12 of the signals only say "some state changed" (`backgroundChanged`, `fogChanged`, `colorsChanged`, `renderModeChanged`, `viewerToolsChanged`, `cameraChanged`, `standardViewSet`, `navPresetChanged`, `visibilityChanged`, `measureChanged`, `geometryChanged`, `historyChanged`). Panels must know which signal follows which state | State subscriptions. Keep events for picks, load progress, errors, `ready`, `destroyed` |

### 5. The library acts like an application

| In the library | Line | Belongs to |
| --- | --- | --- |
| Ctrl+Z / Ctrl+Y on `document`, never removed | `ops.js:310`, `index.js:61` | The shell (and only when the viewport has focus) |
| `unhandledrejection` listener on `globalThis` | `index.js:66` | The app |
| `?src=` read from `location`, `sharedLink` on by default | `index.js:130` | The app |
| `?debug` read from `location` | `index.js:64` | The app passes `debug` |
| `globalThis.fetch` replaced to show progress | `shell/progress.js:95` | Nobody. Report progress from the loader |
| `showSaveFilePicker` and `<a download>` | `Loader.saveFile`, `tool/Files.js` | The app. The library returns a `Blob` |
| Dropbox client id in the core configuration | `app/configuration/config.js` | The Dropbox plugin |

### 6. What is already right

- **The command catalog.** `describe`, `tools`, `call`, typed `params`, `poll()` with a reason, one result shape, and a test that refuses an undescribed command. This is the API surface agents and scripts need. It should become *the* public API.
- **`parseIfcfed` and `serializeIfcfed` are pure functions.** They are the start of a persistence layer.
- **The `{ path, bytes }` bag.** Zip, dropped folder and URL already open through one function (`Loader.openProjectBag`). A storage adapter only has to produce or consume a bag.
- **One store entry per model, never per object.** Keep it. It also applies to the new document: object overrides are sets of GlobalIds, not records.
- **`tests/layers.test.mjs`.** The same idea will hold the new rules.

## Target architecture

### Packages and folders

```text
@aeco-dev/bonsaiweb            headless: createBonsai, commands, persistence, definePlugin
@aeco-dev/bonsaiweb/ui         createShell( bonsai, options ): layout, panels, ribbon, keyboard
app/                           the product page: configuration, ?src, debug, plugin list, Dropbox id

src/
  core/
    session.js       createBonsai(): owns state, events, commands, services, plugins, an AbortController
    state.js         the store: get, set( recipe ), subscribe( selector, fn ), patches for undo
    commands.js      defineCommand, run, describe, toTools, history
    events.js        a typed emitter: on( name, fn ) → off
  services/          classes constructed with the session
    viewer.js        the only code that calls IfcViewer; reconcile( prev, next )
    models.js        one record per model: bytes, live file, revision, sourceId
    converter.js     the worker pool
  commands/          plain definitions, one file per domain: viewer, scene, models, project
  persistence/
    project.js       serialize( state, models ) → bag, deserialize( bag ) → { state, files }
    ifcfed.js        parseIfcfed / serializeIfcfed (from tool/Federation.js, unchanged)
    migrate.js       one function per schema version
    adapters/        download, file-handle, opfs (autosave); dropbox is a plugin
  plugins/
    define.js        definePlugin
  pipeline/          unchanged
```

### The session

```js
import { createBonsai } from '@aeco-dev/bonsaiweb';

const bonsai = await createBonsai( { container, geometry, plugins: [ costing, planning ] } );

bonsai.state.get().document.models;               // data, never a handle
bonsai.state.subscribe( ( s ) => s.session.selection, render );
bonsai.on( 'pick', ( pick ) => … );               // returns off()
await bonsai.run( 'viewer.setVisible', { ids, on: false } );
bonsai.models.get( id ).file;                     // the ifcopenshell file, a resource
const bag = await bonsai.project.save();          // { path, bytes }[], no download
bonsai.destroy();                                 // viewer, workers, listeners, files: all released
```

Every service receives the session in its constructor. Nothing is imported as a singleton. A test makes a session with a fake viewer: `createBonsai( { viewer: fakeViewer } )`.

### Three kinds of state

| Kind | Examples | Saved | Undo | Where |
| --- | --- | --- | --- | --- |
| **Document** | models (id, name, path, transform, visible, group), groups, unit, origin, named views, home view, hidden GlobalIds, colour overrides, sections, measurements, render settings, `plugins[ id ]` | Yes | Yes | `state.document` |
| **Session** | selection, active object, load progress, viewer ready, camera (read when needed) | No | No | `state.session` |
| **Resources** | ifcopenshell file, upload bytes, `.ifcview`, viewer `sourceId`, object ids, GPU | Bytes yes, handles no | IFC: snapshot | services, by model id |

Two rules make this work:

- **Document state uses stable ids only.** Model ids are the `.ifcfed` ids. Objects are GlobalIds. A `sourceId` or `objectId` dies with the session (the same reason `.ifcfed` already keeps its own ids), so it never enters the document. The viewer service maps them.
- **The viewer follows the document.** A command changes the document. The viewer service compares the old and new document and calls the viewer: `setVisible`, `setColor`, `setModelTransform`. Open, undo and redo are then the same operation: set the document, reconcile. Today each operator does the viewer call *and* the record by hand.

The camera is the exception. It changes every frame, so it stays in the viewer and is read when a view is captured or a project is saved.

### Commands

```js
export const setVisible = defineCommand( {
	name: 'viewer.setVisible',
	description: 'Show or hide objects. Without ids it acts on the selection.',
	params: {
		ids: { type: 'guids', optional: true, description: 'GlobalIds' },
		on: { type: 'boolean', description: 'true shows, false hides' },
	},
	poll: ( bonsai ) => bonsai.viewer.ready || 'the viewer is not ready',
	run: ( bonsai, { ids, on } ) => bonsai.state.set( ( d ) => setHidden( d, ids ?? selectedGuids( bonsai ), ! on ) ),
} );
```

- An object, not a class. No constructor, no `this`, no `static`. It tree-shakes and types well.
- `params` is a JSON-Schema-shaped object. `toTools()` uses it as it is.
- `run` changes state through `state.set`. The store records the patch, so the command is undoable with no `undo()` method. A command that only reads sets `kind: 'query'`.
- An IFC write goes through `bonsai.models.edit( id, fn )`. For undo, `edit` keeps a snapshot (`file.toString()`) before the first write of each history step. ifcopenshell-js has no transaction API today (no `begin_transaction` in `src/ts`). Adding one to the JS port is the better long-term answer; the snapshot works now for models of normal size.

### Plugins

```js
export default definePlugin( {
	id: 'review',
	commands: [ addMoment, restoreMoment ],
	state: { version: 1, initial: { moments: [] }, migrate: { 0: ( old ) => … } },
	setup( bonsai ) { /* listeners; return a cleanup function */ },
	ui: () => import( './ui.js' ),   // only the shell calls this
} );
```

- `state` is saved in the project at `plugins.review`. Moments leave `localStorage`.
- `ui` is a lazy import. A headless page never loads it, so there is no need for separate `ops` and `ui` files, `manifest.json`, or `collectExports`.
- A plugin loaded by URL is `import( url ).then( ( m ) => m.default )`. It gets the instance in `setup`. There is no global.
- Dropbox, the profiler and the terminal become plugins. Together they are about 5,800 lines of the core (Dropbox 3,656, profiler 846, terminal 1,287).

## Save and open

### The file

Keep the `.ifcfed` zip. It opens in the desktop BonsaiViewer and that is worth keeping. Add one entry beside it that the desktop app does not read:

```text
Site.ifcfed               models, groups, transforms, unit, origin, home_view   (unchanged, ifcfed/1)
Site.bonsaiweb.json       everything else in state.document                    (bonsaiweb/1)
ARC.ifc
ARC.ifcview               left out when the IFC geometry changed since conversion
```

```json
{
  "schema": "bonsaiweb/1",
  "views": [ { "id": "v1", "name": "Entrance", "camera": { "target": [0,0,0], "distance": 30, "yaw": 20, "pitch": 15 } } ],
  "overrides": {
    "m1": { "hidden": [ "2O2Fr$t4X7Zf8NOew3FLOH" ], "colors": { "#e53e3e": [ "1hOSvn6df7F8_7GcBWlRGQ" ] } }
  },
  "sections": [ { "type": "box", "min": [0,0,0], "max": [10,10,3] } ],
  "measurements": [ { "mode": "length", "points": [[0,0,0],[5,0,0]] } ],
  "render": { "mode": "shadedEdges", "background": "#eeeeee", "fog": null },
  "plugins": { "review": { "version": 1, "moments": [] } }
}
```

- Keys are model ids from the `.ifcfed` and GlobalIds. No `sourceId`, no `objectId`.
- Open reads `.ifcfed` first. When `.bonsaiweb.json` is missing (a desktop file), the rest of the document is the default.
- Each plugin's part is versioned on its own and migrated by the plugin.
- An unknown schema version warns and loads what it can, as `parseIfcfed` already does.

### The API

```js
// headless: bytes in, bytes out
const bag = await bonsai.project.save();                  // [ { path, bytes } ]
const zip = await bonsai.project.saveZip();               // Blob
await bonsai.project.open( fileOrBagOrUrl );              // replaces the scene
bonsai.project.toJSON();                                  // state.document, no bytes
await bonsai.project.load( json, { files } );             // the reverse
bonsai.state.get().session.dirty;                         // document revision ≠ saved revision
```

The library never chooses where bytes go. Storage is an adapter with two methods:

```js
{ read(): Promise<Bag>, write( bag ): Promise<void> }
```

| Adapter | Where | Gives |
| --- | --- | --- |
| `download` | core | Save as zip. What exists today |
| `fileHandle` | core | File System Access API. Open keeps the handle, so **Save** overwrites and **Save as** asks. Chromium only; fall back to `download` |
| `opfs` | core | Autosave of `state.document` and edited IFCs, debounced. "Recover unsaved project" and "Reopen last project" |
| `url` | core | `?src=` and shared links. Read only |
| `dropbox` | plugin | The existing connector, behind the same two methods |

### Rules

1. **Dirty tracking.** The store counts document revisions. `models.edit` counts IFC revisions. `dirty` is true when either differs from the last save. The shell (not the library) asks before `beforeunload` and before an open that replaces a dirty project.
2. **IFC bytes.** Write the cached upload when the model revision is unchanged, otherwise `file.toString()` (the [P0](#p0-a-save-loses-ifc-edits) fix).
3. **Open is set-and-reconcile.** `project.open` clears, sets the document, queues the models, and lets the viewer service apply transforms, visibility and colours as each model arrives. The `homePending` counter, `Federation.beginOpen` / `endOpen` and `_applyProjectPlacement` reduce to one rule in the reconciler: apply the document to a source when it lands.
4. **What is not saved.** Selection, panel layout and the active work mode. Panel layout is a user preference: the shell keeps it in `localStorage`, not in the project.
5. **Autosave size.** Autosave writes JSON on every change and IFC bytes only for models with a new revision, at most once every few seconds. The `.ifcview` sidecars are not autosaved; they can be rebuilt.

## What to remove or simplify

| Remove | Replace with |
| --- | --- |
| `context` and `store` facades, `sceneRecord` | `bonsai.state` |
| Static tool classes, module-level state in 12 files | Services owned by the session |
| `globalThis.bonsaiweb`, `addonApi`, `collectExports`, `manifest.json` `ops`/`ui` keys | `definePlugin` with `setup( bonsai )` and lazy `ui` |
| Runtime addon `unregister`, `addonToggled`, ribbon hide logic | Choice at boot, reload on change |
| `kind: 'ui'` operators (16), `panelToggled`, `followPanelRequests` | `shell.panels.toggle( id )` |
| Per-operator `undo()` and `ops.undos` | State patches plus IFC snapshots |
| `operatorArgs` (still read in `ops.js`, `script/commands.js`, `hello-world`) | `params` |
| Positional arguments, `ops.Category.Name( a, b )` | Named arguments, generated types |
| 12 "state changed" signals | `state.subscribe` |
| `Federation.beginOpen`, `endOpen`, `expectModel`, `modelArrived`, `homePending` | The reconciler |
| `Loader.saveFile`, `Files.download` in the core | Adapters; the library returns a `Blob` |
| `bindKeyboard`, `unhandledrejection`, `?src`, `?debug`, fetch patch in the library | The app or the shell |
| Dropbox, profiler, terminal in `src/modules/` | Plugins |
| Hand-written `architecture.md` and `api-structure.md` tables | Generated from `describe()`; keep one short page of rules |

## Plan

Each step is one pull request with `npm test` green. Steps 0 and 1 change nothing a user can see.

**P0. Save keeps edits.** Model revision, `models.edit`, save writes the live file when edited, the test from [P0](#p0-a-save-loses-ifc-edits). Small; do it now.

**1. The session owns its state.** Add `createBonsai()` that builds a `Session` holding the command registry, the event bus and the services. Keep the current exports as the default session (`export const ops = defaultSession.commands`) so nothing breaks. Move tools to instance services one at a time, starting with the ones that hold state (`Viewer`, `Federation`, `Loader`, `Converter`). Add a test: two sessions do not share models; `destroy()` leaves no listener and no registry entry.

**2. Library, not application.** Move keyboard, `?src`, `?debug`, `unhandledrejection` and file pickers out of the headless bundle. Remove the fetch patch. The headless page and the full page do these things themselves.

**3. Document state and persistence.** Add `state.js`. Move the Federation document into `state.document` and keep `parseIfcfed` / `serializeIfcfed` as the persistence for that part. Add `.bonsaiweb.json` with views, overrides and render settings. Add `project.save`, `open`, `toJSON`, `load`, `dirty`. Add the `fileHandle` and `opfs` adapters.

**4. The viewer follows the state.** Write the reconciler for visibility, colours, transforms and render settings. Convert the viewer commands to change state instead of calling the viewer. Remove the state-changed signals as their last listener moves to `subscribe`.

**5. Commands as objects.** `defineCommand` beside the `Operator` class, then convert module by module. Named arguments. Undo from patches. Generate `.d.ts` for the command map. Move `kind: 'ui'` to the shell.

**6. Plugins.** `definePlugin`. Convert Review first, because it has state to save (moments). Then Costing, Planning, Library, then Dropbox, profiler and terminal out of the core. Remove the global, `collectExports` and runtime unregister.

**7. Types and docs.** `tsc --checkJs --noEmit` in `npm test`. Emit `.d.ts` in `npm run build`. Replace the hand-written architecture tables with this structure and the generated reference.

## Open decisions

1. **Store implementation.** A small hand-written store (`get`, `set( recipe )`, `subscribe`, patches) is about 150 lines and keeps the zero-dependency bundle. Immer gives patches for about 15 KB. Recommendation: hand-written, the document is small and flat.
2. **IFC undo.** Snapshots (`file.toString()`) per history step work now and cost memory on large models. Transactions in ifcopenshell-js are the better answer and need work in `src/ts`. Recommendation: snapshots now, limited to the last N steps, transactions later.
3. **Where non-IFCFED state goes.** Settled: a sibling `.bonsaiweb.json`. BonsaiViewer's `Federation::save` builds a new JSON object from its own fields (`ifcviewer/Federation.cpp:711`), so extra keys inside the `.ifcfed` would be lost the first time the desktop app saves the file.
4. **TypeScript or JSDoc.** The code follows the three.js style in plain JavaScript. JSDoc plus `checkJs` gives types without a compile step. Recommendation: JSDoc, unless the team already plans to move `src/ts` consumers to TypeScript.

## Comparison with BonsaiViewer

Source: `ifcopenshell-int/src/bonsaiviewer` and `src/ifcviewer/Federation.*` (2026-11-26, the newest copy; the copy in this fork is from 2026-10-14). BonsaiViewer is the Qt desktop app: about 12,250 lines of C++ in `bonsaiviewer/`, on top of the `ifcviewer` rendering library. Bonsai Web `src/` is about 19,800 lines of JavaScript, without the addons.

BonsaiViewer is **not** shaped like Blender. It is a conventional Qt application. On most points in this review, it is already where the target is.

### Side by side

| Concern | BonsaiViewer | Bonsai Web today | Target in this review |
| --- | --- | --- | --- |
| Session | `SessionState`: one `QObject`, created by `MainWindow`, passed by reference. Owns `Federation`, `SceneLoader`, `ElementRegistry`, `ConnectorRegistry` | Module singletons behind `Bonsai` | `createBonsai()` owns everything, as `SessionState` does |
| Globals | Two: `ViewerSettings::instance()` (theme, a user preference) and the "guess the false origin" flag in `models/Commands.cpp` | About 30 module variables, `globalThis.bonsaiweb`, document keys, fetch patch | User preferences only |
| Project document | `Federation`: one class, typed `Model` and `Group` structs, `isDirty()`, `filePath()`, `load`, `save`, `writeCopyTo` | The Federation document plus three other model records ([finding 2](#2-one-model-four-records)) | `state.document`, one owner |
| Model identity | Stable `.ifcfed` id ↔ `session_model_id`: one two-way map in `SessionState` | Same idea in `modelBySource`, but `store.models` and `sidecarCache` are keyed by `sourceId` | As BonsaiViewer: stable id in the document, session id in services |
| Commands | Free functions: `toggleVisibility( SessionState&, kind, id )`. Each emits one `notify*()` at the end | `Operator` classes with static metadata, a registry, a JSON catalog | Command objects with a catalog |
| Scripting / agents | None. Commands are only reachable from the UI | `describe`, `tools`, `call` reach every action | Keep |
| Commands and UI | Commands take `QWidget& host` and open their own dialogs (`QInputDialog` in `addGroup`, `QMessageBox` in `confirmDiscardIfDirty`) | Operators may not touch the DOM (layer test) | Keep Bonsai Web's rule |
| Change notification | Two levels. `Federation` emits granular signals (`modelVisibilityChanged`, `groupAdded` …). `SessionState` relays coarse ones (`federationChanged`, `visibilityChanged`, `projectOpened`) | 26 named signals; each panel picks the ones it needs | Store subscriptions; events only for non-state |
| Document → viewport | `ViewportView::refresh()` reads the `Federation` and re-applies false origin, transforms and visibility to every model. Connected to every coarse signal | Each operator calls the viewer and records the value by hand | The reconciler. `ViewportView::refresh()` is a working example |
| Panels | Panel / View split. The `Panel` is a widget. The `View` owns a Qt item model, listens to the session and pushes data in. `FederationItemModel` follows the granular signals, so tree expansion and selection survive edits | `Panel` base for toggling; most panels read tools and listen to signals themselves | Panels read state with selectors |
| Undo | None | 2 undoable operators | Patches + IFC snapshots |
| Save | `saveProject` writes to `filePath()`, or calls `saveProjectAs` when untitled. `Federation::save` uses `QSaveFile` and marks the document clean | Download a zip every time. No dirty flag | `fileHandle` adapter: Save and Save as; dirty from revisions |
| Unsaved changes | `confirmDiscardIfDirty` before New, Open, Open cloud and Sync | Nothing | The shell asks, from `session.dirty` |
| Recent projects | `RecentProjects` (QSettings) | Nothing | `opfs` adapter + a recent list |
| What is saved | Models, groups, transforms, unit, origin, home view. Models are paths, not bytes | The same, plus the IFC and `.ifcview` bytes in the zip | The same, plus `.bonsaiweb.json` |
| IFC edits | None. Nothing writes the IFC, so nothing can be lost | Addons write the live IFC, and save can drop the edits ([P0](#p0-a-save-loses-ifc-edits)) | Model revisions |
| Remote storage | Connectors: external processes found on disk, with a pull / push protocol (`pull_ifcfed`, `push_model`). `.ifcfed.manifest` remembers where a project came from | Dropbox code inside the core | Storage adapters with the same pull / push shape; Dropbox as a plugin |
| Extensibility | None for app features. Its plugins are ifcopenshell parse and geometry plugins | Addons loaded by URL | `definePlugin` |
| Headless | No. `MainWindow` builds everything | Yes | Yes |

### Take from BonsaiViewer

1. **One session object passed by reference.** `SessionState` is the "instance owns everything" rule. The Bonsai design does not need globals; the web port added them.
2. **The `Federation` class as the document.** One owner, typed records, a dirty flag, a file path, granular change signals, and `writeCopyTo` for a copy that must not change the document's state. `state.document` should give the same guarantees.
3. **`ViewportView::refresh()` as the reconciler.** The desktop viewport already follows the document. It re-applies everything for each model, which is cheap for transforms and visibility. Bonsai Web needs a diff only for per-object state (hidden GlobalIds, colours), which BonsaiViewer does not have.
4. **One notification per command.** "Each command emits exactly one `notify*()` at the end" stops panels from redrawing several times per action. A store that notifies once per `set()` gives the same result.
5. **Save, Save as, the dirty prompt, recent projects.** The basic project workflow. The web app has none of it. The File System Access API makes the same flow possible in Chromium.
6. **Connectors as a protocol.** Pull and push of named files, plus a manifest that remembers the source. That is the storage adapter interface, already proven on the desktop.

### Keep where Bonsai Web is ahead

1. **The command catalog.** BonsaiViewer has no way for a script, a test or an agent to run a command. Do not trade `describe` / `tools` / `call` for free functions.
2. **Commands without dialogs.** BonsaiViewer commands take a `QWidget&` and ask the user questions in the middle. In a library, the caller decides: a command returns `CANCELLED` with a reason, and the shell shows the dialog.
3. **Self-contained projects.** The zip holds the bytes, so a project can be sent as one file or one link. BonsaiViewer stores paths and needs the files on disk.
4. **Headless and plugins.** Neither exists on the desktop.

### Do not copy

- **Commands with UI inside them** (above).
- **A coarse `refresh()` for everything.** Fine for a few models. Per-object state over millions of objects needs a diff.
- **Module-level flags**, such as the false-origin "arm and consume" in `models/Commands.cpp`. In a library it is the same global-state problem. Put it on the session.
- **No undo.** The desktop app manages without it because it does not edit IFC. Bonsai Web does, through its addons.

### Result of the comparison

The target in this review is mostly **BonsaiViewer's architecture, plus Bonsai Web's command catalog, with commands kept free of UI**:

```text
BonsaiViewer                  Bonsai Web target
SessionState             →    createBonsai() session
Federation               →    state.document  (+ .bonsaiweb.json for per-object state)
commands::fn( session )  →    defineCommand( { run( bonsai, args ) } ) + catalog
ViewportView::refresh    →    viewer service reconcile()
Panel / View             →    panel + state selectors
connectors               →    storage adapters
```

The Blender patterns (`bpy.context`, `bpy.data`, static tools, an operator for every button, the addon global) came into the web port from Bonsai in Blender, not from BonsaiViewer. The desktop app shows that the same product works without them.

## Implementation

Done on 2026-11-30, in the working tree (nothing committed). `npm test`: 109 pass, 6 skipped (the same 6 as the baseline), 0 fail. `npm run test:addons`: 49 pass. `npm run lint` (now `src` and `addons`) is clean. Both builds pass. The app was run in a browser: boot, every panel and plugin ui, the terminal, and hide → colour → undo → redo → save → clear → open against the real WebGPU viewer.

### Done as planned

| Plan | Where | Held by |
| --- | --- | --- |
| P0: a save keeps IFC edits | `services/models.js` (revision, `edit`, `touch`, `ifcBytes`); the Costing and Planning `changed()` call `touch` | `tests/session.test.mjs` (a real IFC edited and saved) |
| 1. The session owns its state | `src/session.js`, `src/services/*`; every former singleton is an instance | `tests/layers.test.mjs`, `tests/session.test.mjs` (two sessions) |
| 2. Library, not application | keyboard, unload prompt, title in `shell/`; `?src`, `?debug`, autosave and recovery in `app/boot-bonsai.js`; the fetch patch and the global error handler removed | `tests/layers.test.mjs` |
| 3. Document state and persistence | `core/store.js`, `core/document.js`, `persistence/project.js` (`.bonsaiweb.json`), `persistence/storage.js` (download, file handle, OPFS, autosave), `services/project.js` | `tests/persistence.test.mjs`, `tests/session.test.mjs` |
| 4. The viewer follows the state | `services/viewer.js` `reconcile`: unit, origin, transforms, model and object visibility by GlobalId, colours, render settings; camera and sections captured on save | `tests/session.test.mjs` |
| 5. Named arguments, undo from the document, no `ui` commands | `core/commands.js`; panel toggles are `shell.panels`, file pickers are shell actions | `tests/commands.test.mjs` |
| 6. Plugins | `core/plugins.js`; Dropbox and the profiler are `src/plugins/`; the four add-ons are `addons/*/index.js`; review moments are in the project | `tests/plugins.test.mjs`, `addons/tests/*` |
| Docs | `docs/architecture.md`, `docs/api-structure.md` rewritten; `docs/reference.md` generated from the catalog (266 commands, events) | `tests/docs.test.mjs` |

### Changed from the plan

- **Commands stay classes.** 266 commands already used one class idiom. The defects were positional arguments and the global context; both are gone (`static id`, named arguments, `this.bonsai`). Plain objects would have been a second idiom for no gain.
- **No `bonsai.commands.viewer.setColor()` sugar.** `bonsai.run( id, args )` is the one way; the terminal keeps its domain shorthand (`viewer.setColor( $sel, '#f00' )`).
- **The store copies the document** (`structuredClone`) on each change instead of recording patches. Undo keeps document references. The document grows with what the user changes, not with the model, so the copy is small.
- **Undo keeps models loaded since the step** (`keepModels`): loads are outside history because the viewer cannot drop one model.
- **Event bus, not js-signals.** `core/events.js` replaces the dependency; state changes are `state.subscribe`.
- **A plugin's working state** (the active schedule, task or item) is `bonsai.plugins.runtime( id )`, a per-session object, rather than state in the store: the add-ons mutate it and emit their own events, as they did with `context.cost`.

### Not done

- ~~IFC undo.~~ Done after the refactor: the local ifcopenshell-js now has transactions (ported from Python's `ifcopenshell.file`), and each command run is one (`src/core/commands.js`). Undoing a whole Costing authoring session gives back the file byte for byte (`addons/tests/ifc-undo.test.mjs`). Library files, which are not in `bonsai.models`, keep their own undo.
- **Measurements are not saved.** The measure tool stays session state.
- **Types.** No `tsc --checkJs` and no `.d.ts` yet (plan step 7).
- **External plugins.** Site Logistics (ConstructionProtocol) still uses the removed `bonsaiweb` global and `manifest.json`; it fails to load until it is ported to `definePlugin`. Other pages that used `ops.*`, `context` or `tool.*` must move to `bonsai.run` and the services.

### Found on the way

- **A second getter/argument clash class.** `sequence.*Predecessor` and `cost.assignRate` had a getter with the name of their argument; assigning named arguments throws there. The getters are now `predecessorTask` and `rateItem`, and `tests/commands.test.mjs` builds every command with all its arguments so a new one cannot slip in.
- **IfcViewer's `clearScene` keeps the hidden ids.** The loader shows everything before it clears. Object visibility is stored by GlobalId, so a reopened project (whose objectIds differ) still hides the right objects.
- **Dropbox's project save had the same lost-edit bug as P0.** It now uses `bonsai.project.save()`.
