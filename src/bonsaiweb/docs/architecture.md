<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture

Bonsai Web is a browser library. One `Bonsai` is one session: it loads IFC models, draws them in a WebGPU viewer, and changes them through operations. A shell (the GUI) is optional and is one consumer of the same API, like a script, a test or an agent.

This page is the one description of the structure. [getting-started.md](getting-started.md) shows it in use, and [reference/](reference/README.md) lists each operation.

## Rules

1. **Six parts, no service.** `state`, `context`, `ops`, `tool`, `plugins` and `signals`. Each is an object of the session, and the session has no method that does the work of one. The work of the session (open, save, draw, measure) is in the tools.
2. **Each change is an operation.** A write goes through `bonsai.ops.run( id, args )`, so it can be undone, recorded and called by an agent.
3. **Two stores, one copy.** `bonsai.state` is what a project saves, and nothing else. `bonsai.context` is what is current and is never saved. Every value that a panel shows is in one of them. No class keeps a private copy.
4. **Tools are the only code that touches the outside.** Code reaches the viewer, ifcopenshell, the worker and the storage only through `bonsai.tool`. Panels and operations use the same tools.
5. **One name for each thing.** One id for an operation: the agent tool name (`object_setColor`) is for `callTool` only. One key for a model: its `modelId`. The viewer's `sourceId` and `objectId` stay inside the `Viewer` and `Federation` tools. An element is its GlobalId.
6. **Return the result. Throw on failure.** Each run resolves with its result or rejects with a `BonsaiError`. No `{ status, result }` objects. A load and the viewer fail in the same way. See [Errors](#errors).
7. **The UI follows the state.** A panel watches the part of the state that it shows. A signal is for what happens and is not state.
8. **Plugins add operations, tools and panels.** Operations go in the plugin's domain (`ops.<pluginId>`). Tools go under `tool.<Name>`. Saved data goes under `state.plugins[ id ]`.

## Folders

```text
src/
  index.js          the headless library: createBonsai, Operation, definePlugin, the tools, persistence, storage
  full.js           index.js plus the Shell, Panel and the gui namespace
  convert-worker.js the worker that turns an IFC into shapes: it calls tool.Ifc, off the page's thread
  session.js        Bonsai: owns everything below, start(), destroy()
  core/
    state.js        bonsai.state: what a project saves. State (get, update, replace, subscribe),
                    blankState, the recipes that change a draft, and watch()
    draft.js        the draft that a recipe changes: it copies only what the recipe touches
    context.js      bonsai.context: what is current and never saved. Context (get, set,
                    subscribe) and blankContext, with every key
    storage.js      the browser side of files: download, file handle, browser storage, autosave,
                    and the .ifcview of each IFC, kept in the browser
    operations.js   bonsai.ops: Operation, the registry, a run, the catalog
    history.js      the undo steps that bonsai.ops holds, with the IFC transactions: undo, redo, addUndo
    agent.js        the catalog as tools for an agent, with a JSON Schema each
    signals.js      bonsai.signals.on / emit, and the documented core signals
    plugins.js      definePlugin, loadPlugins, the plugin host
    paths.js        model ids and the relative paths of a project
    tool.js         Tool, bindTools, addTool: a tool, and its binding to one session
    viewer-operation.js ViewerOperation and the helpers that operations share
  tools/            bonsai.tool: everything the session does, as classes of static methods
    federation.js   Federation: open, save, copy, dirty
    models.js       Models: one record per model in context.models
    ifc.js          Ifc: the live files, by modelId; describe( pick ) for the properties panel.
                    Also the ifcopenshell runtime, and IFC to shapes with no session: open,
                    stream, georef, the kernel and the thread count
    viewer.js       Viewer: the IfcViewer, its events, and state → viewer
    geometry.js     Geometry: starts the convert worker and gives its shapes to the viewer
    measure.js      Measure: the viewer picks the points and makes the readout
    element.js pset.js spatial.js aggregate.js project.js   IFC entities and files
    index.js        the list of the tools: bonsai.tool, and the `tool` of the package
  modules/          one folder for each domain: ops.js (its operations), ui.js (its panel), ui.css (its styles)
    project/ history/ measure/ object/ scene/ viewpoint/   ops.js only
    model/ preferences/ view/ pointer/                  ops.js and ui.js (pointer/ui.js: the tools over the viewport)
    georeferencing/ properties/ spatial/                ui.js only (spatial/tree.js: the tree nodes, pure)
    index.js        the list of the built-in operations; params.js: generated from their JSDoc
    panels.js       the list of the built-in panels, for the full flavour
  viewer/           what the Viewer tool calls: load.js (scripts, the adapter),
                    reconcile.js (state → viewer), objects.js (viewer object ids ↔ GlobalIds);
                    viewer.css: the overlays
  formats/          bytes in, objects out: no session, no browser
    ifcfed.js       the .ifcfed format (BonsaiViewer's)
    project.js      pack / unpack: the state ↔ .ifcfed + .bonsaiweb.json + model bytes
    zip.js          zip entries
  shell/            the GUI: layout, ribbon, docking, actions, keyboard, progress, drag and drop;
                    panel.js: the Panel class; form.js: the form helpers of the panels; shell.css
  bonsai.css        imports every stylesheet; the build writes dist/bonsai.css, which a page links
app/                the example app: configuration and boot
../bonsaiweb-addons/  the add-ons (sequence, cost, review, library, dropbox, profiler,
                    terminal, hello-world): not in the package; each imports
                    @aeco-dev/bonsaiweb like any user. shared/schedule-panel.js: the base of
                    the sequence and cost sheets
```

## The session

```js
const bonsai = new Bonsai( { container, geometry, plugins, storage } );
new Shell( bonsai, { ui, ribbon } );   // optional
await bonsai.start();
```

The constructor builds the state, the operation registry and the tools, registers the built-in operations and installs the plugins. The session has no other parts: `state`, `context`, `ops`, `tool`, `plugins` and `signals`. `start()` creates the viewer, subscribes the viewer to the state, and waits for ifcopenshell. `destroy()` releases all of it: listeners, workers, files, the viewer and its DOM.

Two sessions share nothing. No module of `src/` holds session state. The viewer's scripts are loaded once per page, but each session's viewer draws into its own canvas (`.bonsai-viewer-canvas`, a class, not an id), so a page can hold several sessions.

The library does not act like an application. It binds no keyboard shortcut, reads no URL parameter, adds no global error handler, patches no global and opens no dialog. The shell or the page does those things.

## State and context

`bonsai.state.get()` is what a project saves. `bonsai.context.get()` is what is current in this session and is never saved. So the question "is this stored?" has one answer: it is stored when it is in the state.

```js
bonsai.state.get().render.background;
bonsai.state.update( ( draft ) => { draft.render.background = '#fff'; } );
bonsai.context.get().selection;
bonsai.context.set( { selection: ids } );
```

| Part | What | Saved | Undo |
| --- | --- | --- | --- |
| `state.project` | models, groups, transforms, unit, false origin, home view (the `.ifcfed`) | yes | yes |
| `state.views` | named cameras | yes | yes |
| `state.objects` | per model: `{ base: 'shown' \| 'hidden', except: [ GlobalId ], colors: { '#rrggbb': [ GlobalId ] } }` | yes | yes |
| `state.render` | background, render mode, fog, shading, edges, ambient occlusion | yes | yes |
| `state.sections` | section planes, read when the project is saved | yes | no |
| `state.plugins` | what each plugin saves | yes | yes |
| `context` | selection, active object, the model records, undo counts, tool flags, measurement, geometry options, what the last save wrote | no | no |
| `context.plugins` | each plugin's working state: the active schedule, the review, the library being edited | no | no |
| IFC files (`context.models[].file`) | the live ifcopenshell files: Costing, Planning and other authoring | yes, written when edited | yes, by ifcopenshell transactions |
| a plugin's working copy | e.g. the library being edited | by the plugin | yes, by the `{ undo, redo }` its operations add with `ops.addUndo()` |

Each has one definition. `blankState()` (`src/core/state.js`) is the state of a new project. `blankContext()` (`src/core/context.js`) lists each key of the context with its default, so no reader needs a fallback (`tests/layers.test.mjs`). `State` and `Context` are small classes: `get`, a way to change (`update` and `replace`, or `set`) and `subscribe`. No tool wraps them. A function that works on the state takes it as an argument: the recipes of `src/core/state.js`, such as `setObjectsVisible( draft, guids, on )`, run inside `state.update()`.

`pack( state, models )` and `unpack( entries )` (`src/formats/project.js`) turn the state into the files of a project and back. Nothing else is saved.

"The session" is always the `Bonsai` instance. No part of the state or the context has that name.

`state.update( recipe )` runs the recipe on a draft (`src/core/draft.js`). The draft copies an object or an array only when the recipe changes it, so the next state shares each part that did not change with the previous one: `next.objects === previous.objects` when the recipe changed only `render`. Thus a change costs what it touches, not the size of the state, and a project with 100,000 hidden elements changes as fast as an empty one (`tests/state.test.mjs`). The state is never changed in place, so a reference to it is a snapshot, and an undo step that keeps the state before and after keeps only the difference. A recipe that changes nothing leaves the state as it is. `state.revision` counts the changes. Subscribers run once per change: `bonsai.context.subscribe( ( context ) => context.selection, fn )`.

Objects are GlobalIds in the state. A model has one key, its `modelId` (`state.project.models[].id`), which stays across saves. A viewer `objectId` and a `sourceId` are handles of one session. Only the `Viewer` and `Federation` tools read the `sourceId`.

`context.models` holds one record per model: the ifcopenshell file, the bytes it came from, the `.ifcview`, the `sourceId` and the `modelId`. A change writes a new record. Thus the list changes when a model opens, is drawn or is edited, undo and redo included. The `revision` of a record counts the edits of its live file. A heavy object that changes in place (an IFC file, a library file) works the same way: a revision in the context says it changed.

What neither can hold stays on the bound tool class: the viewer adapter, the geometry worker, the `.ifcview` cache. No panel shows them.

## The UI follows the state

One rule: a panel shows the state and the context, and redraws when the part it shows changes. Its selector gets both: `{ state, context, revision }`.

```js
this.watch( ( { context } ) => [ context.active, context.models ], ( [ active ] ) => this.show( active ), { immediate: true } );
this.watch( ( { state } ) => state.render.background, ( color ) => this.paint( color ) );
```

- A selector may return an array; it compares item by item, so a panel lists what it depends on.
- `immediate: true` draws the current state, so a panel created late is right from the start.
- An operation changes the state. It never tells a panel to refresh. Undo restores the state, so every panel follows it with no extra code.
- A plugin's working state is `bonsai.plugins.context( id )`, changed with `setContext( id, patch )`, and its panels watch `context.plugins[ id ]`.
- Each change of the state runs every selector once (a few dozen comparisons), and only the panels whose part changed redraw.

Panels do not listen to signals, and no signal announces a change of state: `tests/layers.test.mjs` checks both.

## The viewer follows the state

An operation changes the state. The `Viewer` tool (`src/viewer/reconcile.js`) compares the new state with the previous one. Then it calls the viewer for the difference: unit, false origin, model transforms, visibility, colours, render settings. A model that finishes loading gets its part of the state the same way. So open, undo and redo are one operation: set the state, reconcile.

Operations that change what the project saves wait for the viewer (`await tool.Viewer.settled()`) before they resolve. The camera, the selection, the overlays and the active tool act on the viewer directly. The project does not save them. A save reads the camera and the section planes into the state.

## Operations

```js
/**
 * @typedef {object} ObjectSetColorArgs
 * @property {Ids} [ids] objectIds, or GlobalIds. Without them, the selection.
 * @property {Color} color #rrggbb
 */
class ObjectSetColor extends Operation {

	static id = 'object.setColor';            // domain.verb
	static label = 'Set Color';               // unique
	static description = 'Paint objects with one colour, and remember it in the project.';
	static undoable = true;

	/** @param {ObjectSetColorArgs} args */
	poll( args, { tool } ) { return tool.Viewer.api() ? true : 'the viewer is not ready'; }

	/** @param {ObjectSetColorArgs} args */
	async execute( { ids, color }, { tool, state } ) { … state.update( … ); }

}
```

- Arguments are named: `bonsai.ops.run( 'object.setColor', { ids, color } )`. They are the JSDoc typedef `<ClassName>Args`. The build and the tests write them to `params.js` (`scripts/params.mjs`), so no one does it by hand, and `typed( operations, params )` gives them to the classes. `poll` and `execute` destructure them from their first argument, with the default for a missing one. `poll` and `execute` get the session as their second argument. An operation takes the parts that it needs: `execute( args, { tool, state, context, ops, plugins, signals } )`. The names are the same as on a page: `state.get()`, `context.get()`, `ops.run( id, args )`, `plugins.context( id )`, `signals.emit( name, payload )`. An unknown or a missing argument rejects with `INVALID_ARGUMENT` and the reason.
- What an operation returns is the `@returns` type of its `execute`, in TypeScript: `/** @returns {Promise<{ modelId: string, name: string }>} the new model */`. `npm run docs` writes it into the types of the package and into the reference, so `const { modelIds } = await bonsai.ops.model.load( { source } )` is typed. An operation with no `@returns` resolves with nothing.
- An id is `domain.verb`. The built-in domains are `project`, `model`, `viewpoint`, `object`, `view`, `scene`, `pointer`, `measure`, `preferences` and `history`, one folder of `src/modules/` each. A plugin's domain is its id in camel case. `run` takes the id only. The tool name of an agent (`object_setColor`) is for `callTool`. There are no toggles: each group of settings has one `set` operation that changes only the keys it gets.
- An operation keeps nothing on `this`, and it reads IFC data and the viewer only through `tool`. Its file imports only `Operation`, `BonsaiError`, `src/core/viewer-operation.js` and the recipes of `src/core/state.js`, and a module imports no other module (`tests/layers.test.mjs`). Thus `testOperation` and `fakeTools` (`@aeco-dev/bonsaiweb/testing`) run it without a session. `tests/operations.test.mjs` runs every operation in this way.
- A run resolves with what `execute` returns, or rejects with a `BonsaiError` (`code`, `message`, `operation`). Only the GUI, terminal and agent edges catch: `src/shell/report.js` and `bonsai.ops.callTool`.
- `undoable` operations that changed the state are recorded with the state before and after. `bonsai.ops.undo()` and `bonsai.ops.redo()` move along the steps, and the operations `history.undo` and `history.redo` call them for a ribbon, a shortcut or an agent. Undo puts the earlier state back. Models loaded since stay. The size of each stack is `context.history`.
- Each run is also an ifcopenshell transaction on every live IFC file (`file.beginTransaction()`). A run that changed a file is an undo step, also when it is not `undoable`. Undo and redo call `file.undo()` and `file.redo()` with the state. A run that fails or cancels calls `file.discardTransaction()`, so it leaves no half edit. An operation run by another operation joins the outer transaction. Undo waits while an operation is recording. Undoing an IFC change raises that model's revision in `context.models`, so the panels showing it read it again. IFC changes made outside an operation are not recorded. An operation that changes a plugin's working copy adds `ops.addUndo( { undo, redo } )` to its step. Thus the session has one history: Ctrl+Z undoes the edits of the Library editor. Transactions need the local ifcopenshell-js build (`file:../ts/ifcopenshell-js`): the published package has none.
- `kind: 'query'` marks an operation that only reads.
- Changes go through `run`. Reads do not have to. A panel reads with the tools (`bonsai.tool.Ifc.describe( pick )`, `Spatial.tree( file )`), and changes things with `this.run( id, args )`. `bonsai.ops.object.setColor( { ids, color } )` is the same run as `bonsai.ops.run( 'object.setColor', … )`, written as a call and typed.
- Operations touch no DOM and no shell. An operation that needs a file takes it as an argument. The shell action of the same name picks the file.
- `bonsai.ops.describe()` is the catalog. `bonsai.ops.agentTools()` gives it as JSON Schema tools for an agent. `npm run docs` writes `docs/reference/` and the data of [the API explorer](explorer.html) from it.

## Errors

Each run returns a promise. It resolves with the result of the operation, and rejects with a `BonsaiError` when the operation fails. A caller uses `await`, `try` and `catch`, as with `fetch`.

```js
import { BonsaiError } from '@aeco-dev/bonsaiweb';

try {

	const { modelIds } = await bonsai.ops.run( 'model.load', { source: url } );

} catch ( error ) {

	if ( error.name === 'AbortError' ) console.log( 'closed' );   // the user closed the dialog
	else if ( error instanceof BonsaiError && error.code === 'INVALID_ARGUMENT' ) showToast( error.message );
	else throw error;

}
```

### `BonsaiError`

`BonsaiError` extends `Error`. It has `message`, `code`, `operation` (the operation id) and `cause` (the original error, for example from ifcopenshell).

| `code` | When |
| --- | --- |
| `ABORTED` | The user cancelled. `error.name` is `'AbortError'`, as for `fetch` and `showOpenFilePicker` |
| `INVALID_ARGUMENT` | An argument does not agree with the operation's typedef, or a file is not a supported type |
| `NOT_FOUND` | No element, model, viewpoint or plugin has that id |
| `NOT_ALLOWED` | The operation cannot run in this state: no viewer, no model open |
| `NO_TRANSACTION` | An IFC write outside an operation |
| `NOT_SUPPORTED` | The browser cannot do it: `bonsai.start()` where there is no WebGPU. A session with `viewport: false` needs none |
| `UNKNOWN_OPERATION` | `ops.run( id )` with an id that does not exist, or with an agent tool name |
| `FAILED` | Any other error. `cause` has the original error |

- **A failure leaves nothing behind.** When an operation throws, the runner rolls back its IFC transaction and its state changes. No undo step stays.
- **An operation throws to fail.** `execute( args, session )` returns its result, or throws a `BonsaiError`. The runner wraps any other error in `FAILED`, with the original as `cause` (`BonsaiError.from( error )`).
- **"Nothing to do" is not a failure.** An operation that has nothing to change (hide an element that is hidden) resolves. It does not throw.
- **A failure with no caller is a signal.** The viewer that cannot show the state, a live file that does not open, a drop that fails: each sends the `error` signal.

### Where errors become data

Only three callers need a failure as data and not as a throw. Each one catches at its edge:

| Caller | It does |
| --- | --- |
| The GUI (ribbon, panels) | catches, shows `error.message` in a toast, and logs `cause` |
| The terminal | catches and prints `code: message` |
| An agent | `ops.callTool( name, args )` catches and returns JSON: `{ ok: true, result }` or `{ ok: false, error: { code, message } }`. An agent that invents a tool name gets `UNKNOWN_OPERATION` as JSON, not a crash |

The `{ ok }` shape exists only in the agent adapter, because a model reads JSON and cannot catch. The JavaScript API does not use it.

## Tools

`bonsai.tool` is what an operation gets, and it is where the session does its work. A tool is a class of static methods. There is one kind, and `src/tools/index.js` is the list:

- `Element`: display, attributes, storey, `describe`, `summary`. `has`, `get` and `scalars` read an attribute that the class may not have: `get` gives `undefined` and does not throw. No add-on catches the error of an attribute read (a rule test)
- `Pset`: read and write property sets
- `Spatial`: the spatial tree
- `Aggregate`: the aggregation tree that the viewer selects by
- `Project`: a blank file, a summary
- `Federation`: open, save, dirty
- `Models` (`ids()`: the loaded models), `Ifc`, `Viewer`, `Geometry`, `Measure`

Each session binds its own subclass of every tool (`src/core/tool.js`), so `this.bonsai` is that session. A method that takes all that it works on does not read it. The package exports the same classes as `tool`, so `tool.Element.describe( entity )` and `tool.Ifc.open( bytes )` run with no session.

`Ifc` holds the live files by `modelId`. Some of its methods need no session: `Ifc.open( bytes )`, `Ifc.stream( file, { onShape } )`, `Ifc.georef( file )`, `Ifc.KERNEL` and `Ifc.threads()` turn an IFC into shapes. The convert worker calls them, because the geometry iterator must not block the page. `Geometry` starts that worker and gives each shape to the viewer, which builds the scene and the `.ifcview`.

A tool keeps no state of its own: what a panel shows is in `bonsai.state` or `bonsai.context`. It reads ifcopenshell directly and lets its errors throw. Thus the operation that called it reports them. A plugin gives its own tools in `tools` (Planning's `Sequence`, Costing's `Cost`), and other plugins use them as `tool.Sequence`.

ifcopenshell is a dependency like any other: imported at the top where it is used. `tool.Ifc.runtime()` starts its wasm runtime once for the page, and `bonsai.start()` calls it.

After an IFC write, the operation calls `tool.Ifc.changed( modelId )`. That counts the edit. Thus a save writes the live file, not the bytes as loaded, and the panels that show the model read it again.

## Signals

A signal is what happens and is not state. It is for a progress line, a log or a toast. The core signals are `viewerReady`, `ready`, `destroyed`, `modelLoadStarted`, `modelLoaded`, `liveIfcReady`, `projectOpened`, `projectSaved`, `error` and `panelRequested`. With `panelRequested`, an operation asks the shell to show a panel, when there is a shell.

`bonsai.signals.on( name, fn )` returns the function that unsubscribes. Each signal has a TypeScript payload type: `[ type, meaning ]` in `src/core/signals.js`, or in the `signals` of a plugin. `npm run docs` writes the types into the package. The full list is in [reference/signals.md](reference/signals.md).

## Save and open

```text
Site.ifcfed           models, groups, transforms, unit, origin, home view   (ifcfed/1, BonsaiViewer's format)
Site.bonsaiweb.json   views, object visibility and colours, render, sections, plugin state   (bonsaiweb/1)
ARC.ifc, ARC.ifcview  the models
```

BonsaiViewer opens the `.ifcfed` and ignores the `.json`; it writes a new `.ifcfed` from its own fields, so nothing of ours goes inside it. A project without the `.json` opens with the defaults.

`bonsai.tool.Federation.save()` returns the files and writes nothing. `write()` gives a zip to `options.storage`. `copy()` returns the same zip as a `Blob` and does not mark the project as saved: autosave uses it. The storages in `src/core/storage.js`:

| Storage | Gives |
| --- | --- |
| `downloadStorage()` | every save is a download |
| `fileSystemStorage()` | File System Access API: open keeps the handle, so Save writes back and Save As asks. A download where the API is missing |
| `opfsStorage()` | the browser's private file system, no dialog: autosave and recovery |
| `autosave( bonsai, storage )` | saves a copy a few seconds after each change, while the project is dirty |

`bonsai.tool.Federation.dirty()` is true when the state or a live file changed since the last save or open. There is one rule. `context.saved` holds the state revision and the revision of each model at the last save or open. `dirty()` compares the state with it.

## Plugins

The built-in operations and panels are in `src/modules/<domain>/`: `ops.js` and `ui.js`. Only the full flavour imports the panels (`src/modules/panels.js`). A plugin adds operations, tools and panels from outside the core:

```js
export default definePlugin( {
	id, name, description, version,
	operations: [ … ],
	signals: { name: [ 'payload type', 'what it means' ] },
	state: { version, initial },        // saved at state.plugins[ id ]
	setup( bonsai ) { …; return cleanup; },
	drop: { types, handle },              // read by the shell's drag and drop
	ui: () => import( './ui.js' ),        // panels; only a shell loads it
	ribbon: { tab, groups: [ { name, tab?, buttons: [ { operation | panel | action, label, icon } ] } ] },
} );
```

The page passes plugins in `options.plugins`. `loadPlugins( urls )` imports them by URL. A plugin gets the session in `setup`, and its operations get the tools. It can import classes and helpers from the bundle or the source: none of them holds state.

`bonsai.plugins.context( id )` is the working state of a plugin for the session. It is not saved, and `setContext( id, patch )` changes it. `state( id )` and `setState( id, recipe )` are what the plugin saves. Its panels watch both.

The page chooses its plugins before it creates the session: `bootBonsai( container, { plugins } )`.

## The shell

`new Shell( bonsai, { ui, ribbon, keyboard, confirmUnload, title } )` builds the layout in `bonsai.container` and moves `bonsai.viewport` into it. It mounts the built-in panels and each plugin's `ui`, binds the ribbon, and accepts drops on the viewport (`shell/drop.js`).

- A panel extends `Panel`, is built with `{ bonsai, shell }`, follows the state with `watch( selector, fn, { immediate } )`, which `destroy()` undoes, and changes it with `this.run( id, args )`.
- `shell.panels.toggle( id, show? )` and `request( id, data )` open a panel by its `id` or its `spec.id`.
- `shell.actions` are what is not an operation: `open`, `save`, `saveAs`, `new`, `snapshot`, `exportModel`, `undo`, `redo`, `panels`, and those a plugin adds.
- A ribbon control names a `operation` (with named `args`), an `action`, or a `panel`.
- Ctrl+Z / Ctrl+Y / Ctrl+S / Ctrl+Shift+S / Ctrl+O, the unsaved-changes prompt, and a • in the title while the project is dirty.

## Bundles

| Output | Entry | Contents |
| --- | --- | --- |
| `dist/bonsai.js` | `src/index.js` | headless: the session, the operations, the files. No gui |
| `dist/bonsai-full.js` | `src/full.js` | the same plus the shell and every built-in panel |
| `dist/convert-worker.js` | `src/convert-worker.js` | the worker that turns an IFC into shapes. A separate file, because a worker loads its own script and must not load the gui |
| `dist/bonsai.css` | `src/bonsai.css` | the styles of the shell, the viewer overlays and the built-in panels |

Package dependencies are imported by URL (see [distribution.md](distribution.md)).

## The package

`src/index.js` exports what a page, a plugin or a test needs, and nothing that only the library uses: `Bonsai`, `createBonsai`, `Operation`, `typed`, `BonsaiError`, `ERROR_CODES`, `definePlugin`, `loadPlugins`, the storages, the path helpers, `parseIfcfed`, `textOf` and `tool`. The full entry adds `Shell`, `Panel`, `reportFailure`, `runFromUi` and `gui`. The testing entry is `testOperation`, `fakeTools` and `anything`. `tests/exports.test.mjs` holds the three lists.

The steps of a run that need no session are on the classes: `OperationClass.argumentsOf( args )`, `OperationClass.refusal( ready )` and `BonsaiError.from( error )`. `testOperation` calls them.

The types (`types/`) are written by hand, except `types/operations.d.ts`, which `npm run docs` writes. `tests/types.test.mjs` compares each name of the types with the code.

While the version is `0.x`:

- These stay as they are in a patch release (`0.1.x`): the exports above, the six parts of the session, the ids and the arguments of the built-in operations, and the error codes. A minor release (`0.2.0`) can change them, and `CHANGELOG.md` says how.
- A project that a release wrote opens in each later release. `.ifcfed` is `ifcfed/1` and `.bonsaiweb.json` is `bonsaiweb/1`; a change that an earlier release cannot read gets a new number.
- A name that starts with `_` is a step of its class. It can change in any release.

## Tests that keep this

| Test | Keeps |
| --- | --- |
| `tests/layers.test.mjs` | entries reach no gui; operations touch no DOM; the core imports no panel; no module-level session state; the library leaves the page alone; panels follow the state and no signal announces a change of state; no `services/`, `ops/`, `panels/`, `geometry/` or `storage/` folder and no service on the session; each key of the context is in `blankContext()`, and no code uses an old name of the state, the context or the undo steps; the folder of an operation file is its domain; a module imports no other module and no tool imports a module; no stylesheet overrides the gui, and each module keeps its styles in its ui.css |
| `tests/state.test.mjs` | a change shares what it did not touch with the previous state; a recipe that changes nothing is no change; a change costs the same when 100,000 elements are hidden |
| `tests/exports.test.mjs` | the names of the package, and no other; `NOT_SUPPORTED` where there is no WebGPU |
| `tests/types.test.mjs` | the package types have each export, each part of the session, each method of each tool, each key of the state and of the context, and each error code |
| `tests/samples.test.mjs` | each code sample of the docs parses, and each operation, tool method and export it names exists |
| `tests/cdn/` (`npm run test:cdn`) | the release build runs in a browser with this package alone: each dependency loads from the CDN |
| `tests/operations.test.mjs` | the operation contract, undo, and that every operation describes itself and builds with all its arguments |
| `tests/session.test.mjs` | two sessions share nothing; hiding by GlobalId; undo; save, open, and a save that keeps IFC edits |
| `tests/persistence.test.mjs` | `.ifcfed` and `.bonsaiweb.json` read and write |
| `tests/plugins.test.mjs` | what a plugin gives, saves and cleans up |
| `../bonsaiweb-addons/tests/ifc-undo.test.mjs` | IFC undo: an operation is one transaction; undo, redo, a failed operation rolls back; a whole authoring session undone gives back the file as loaded |
| `tests/docs.test.mjs` | `docs/reference/` is current, with one page for each domain |
| `tests/element.test.mjs` | `Element.has`, `get` and `scalars` on attributes that a class has and does not have |
| `tests/spatial-tree.test.mjs`, `tests/viewer-objects.test.mjs` | the spatial tree nodes, and viewer object ids ↔ GlobalIds |
| `../bonsaiweb-addons/tests/rules.test.mjs` | the add-on rules, among them: no add-on catches the error of an IFC attribute read |

`tests/helpers/fake.mjs` is a fake page and a fake viewer: `new Bonsai( { viewerApi: fakeViewer() } )` runs a whole session in Node.
