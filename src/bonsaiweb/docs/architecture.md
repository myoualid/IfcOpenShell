<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture

Bonsai Web is a browser library. One `Bonsai` is one session: it loads IFC models, draws them in a WebGPU viewer, and changes them through commands. A shell (the GUI) is optional and is one consumer of the same API, like a script, a test or an agent.

The shape follows the desktop BonsaiViewer: one session object passed by reference, one project document, commands that change it, and a viewport that follows it. [review-architecture.md](review-architecture.md) explains why.

```text
src/
  index.js          the headless library: createBonsai, Command, definePlugin, persistence, storage
  full.js           index.js plus the Shell, Panel and the gui namespace
  session.js        Bonsai: owns everything below, start(), destroy()
  core/
    store.js        bonsai.state: { doc, session, revision }, updateDoc, subscribe
    document.js     the document: blankDoc and the helpers commands use on it
    commands.js     Command, the registry, describe / tools, undo of the document
    events.js       bonsai.on / emit, and the documented core events
    plugins.js      definePlugin, loadPlugins, the plugin host
  services/         classes the session constructs, one each
    viewer.js       the IfcViewer, viewer events, and document → viewer (reconcile)
    models.js       one record per loaded model: live file, bytes, revisions
    loader.js       files, URLs and project bags into the scene
    converter.js    .ifc → .ifcview in a worker
    ifc.js          reads from the live files; the element assembly tree the viewer selects by
    project.js      save, open, dirty
    drop.js         drag and drop
    terminal.js     terminal sessions
    measure.js      the measure tool (bonsai.measure)
  persistence/
    ifcfed.js       the .ifcfed format (BonsaiViewer's), pure functions
    project.js      readProject / writeProject: .ifcfed + .bonsaiweb.json + model bytes
    storage.js      where bytes go: download, file handle, browser storage, autosave
    remote.js       shared links (?src=): content URLs, fetchSharedFile
  modules/          built-in features: <id>/module.js, commands.js, ui.js, and what only
                    that module uses (properties/pset.js, spatial-hierarchy/tree.js)
  shell/            the GUI: layout, ribbon, panels, actions, keyboard, progress
  pipeline/         convert worker, zip, .ifcview writer
  script/           the terminal's command lines and code runner
addons/             the plugins: planning, costing, review, library, dropbox, profiler
app/                the example page: configuration, boot, sample plugins
```

## The session

```js
const bonsai = new Bonsai( { container, geometry, plugins, storage } );
new Shell( bonsai, { ui, ribbon } );   // optional
await bonsai.start();
```

The constructor builds the state, the command registry and the services, registers the built-in modules and installs the plugins. `start()` creates the viewer, subscribes the viewer to the document, enables drag and drop, and waits for ifcopenshell. `destroy()` releases all of it: listeners, workers, files, the viewer and its DOM.

Two sessions share nothing. No module of `src/` holds session state. The one exception is page state: the viewer's scripts are loaded once per page, and the wasm looks up `#viewer-canvas` by id, so one page draws one viewer.

The library does not act like an application. It binds no keyboard shortcut, reads no URL parameter, adds no global error handler, patches no global and opens no dialog. The shell or the page does those things.

## State

`bonsai.state.get()` returns `{ doc, session, revision }`.

| Part | What | Saved | Undo |
| --- | --- | --- | --- |
| `doc.project` | models, groups, transforms, unit, false origin, home view (the `.ifcfed`) | yes | yes |
| `doc.views` | named cameras | yes | yes |
| `doc.objects` | per model: `{ base: 'shown' \| 'hidden', except: [ GlobalId ], colors: { '#rrggbb': [ GlobalId ] } }` | yes | yes |
| `doc.render` | background, render mode, fog, shading, edges, ambient occlusion | yes | yes |
| `doc.sections` | section planes, read when the project is saved | yes | no |
| `doc.plugins` | what each plugin saves | yes | yes |
| `session` | selection, active object, tool flags, geometry options, revisions | no | no |
| IFC files (`bonsai.models`) | the live ifcopenshell files: Costing, Planning and other authoring | yes, written when edited | yes, by ifcopenshell transactions |

`updateDoc( recipe )` runs the recipe on a copy and keeps the copy only when it changed, so a document reference is a snapshot. Subscribers run once per change: `subscribe( ( s ) => s.session.selection, fn )`.

Objects are GlobalIds in the document. A viewer `objectId` and a `sourceId` are handles of one session: they change when the project is opened again.

Resources stay out of the state. `bonsai.models` holds, per model, the ifcopenshell file, the bytes it came from, the `.ifcview`, the viewer `sourceId` and the stable `modelId` of the document.

## The viewer follows the document

A command changes the document. `services/viewer.js` compares the new document with the previous one and calls the viewer: unit, false origin, model transforms, model and object visibility, colours, render settings. A model that finishes loading gets its part of the document the same way. So open, undo and redo are one operation: set the document, reconcile.

Commands that change what the project saves wait for the viewer (`await bonsai.viewer.settled()`) before they resolve. Camera, selection and tool toggles act on the viewer directly and are not saved; the camera and the section planes are read into the document when the project is saved.

## Commands

```js
class ViewerSetColor extends Command {

	static id = 'viewer.setColor';            // domain.verb
	static label = 'Set Color';               // unique
	static description = 'Paint objects with one colour, and remember it in the project.';
	static undoable = true;
	static params = [ IDS, { name: 'color', type: 'color', description: '#rrggbb' } ];

	poll() { return this.bonsai.viewer.api ? true : 'the viewer is not ready'; }

	async execute() { … this.bonsai.state.updateDoc( … ); }

}
```

- Arguments are named: `bonsai.run( 'viewer.setColor', { ids, color } )`. The constructor sets `this[ name ]`, with `default` for a missing one. An unknown or a missing argument cancels with the reason.
- A run returns `{ status: 'FINISHED' | 'CANCELLED' | 'ERROR', result?, message? }`.
- `undoable` commands that changed the document are recorded with the document before and after. Undo puts the earlier document back; models loaded since stay. There is no `undo()` method.
- Each run is also an ifcopenshell transaction on every live IFC file of `bonsai.models` (`file.beginTransaction()`). A run that changed a file is an undo step, whether or not it is `undoable`, and undo and redo call `file.undo()` and `file.redo()` with the document. A run that fails or cancels calls `file.discardTransaction()`, so it leaves no half edit. A command run by another command joins the outer transaction. Undo waits while a command is recording, and emits `historyApplied` with the models it changed. IFC changes made outside a command are not recorded. Transactions need the local ifcopenshell-js build (`file:../ts/ifcopenshell-js`): the published package has none.
- `kind: 'query'` marks a command that only reads.
- Commands touch no DOM and no shell. A command that needs a file takes it as an argument; the shell action of the same name picks it.
- `bonsai.commands.describe()` is the catalog; `tools()` gives it as JSON Schema tools for an agent; `docs/reference.md` is written from it by `npm run docs`.

An IFC write goes through `bonsai.models.edit( key, fn )`, or the command calls `bonsai.models.touch( key )` after it. That counts the edit, so a save writes the live file instead of the bytes the model was loaded from.

## Events

`bonsai.on( name, fn )` returns the function that unsubscribes. Events are what is not state: `modelLoadStarted`, `modelLoaded`, `modelCleared`, `liveIfcReady`, `modelEdited`, `objectPicked`, `measureChanged`, `projectOpened`, `projectSaved`, `historyChanged`, `error`, `ready`, `destroyed`. A plugin documents its own in `events`. The full list is in [reference.md](reference.md#events).

## Save and open

```text
Site.ifcfed           models, groups, transforms, unit, origin, home view   (ifcfed/1, BonsaiViewer's format)
Site.bonsaiweb.json   views, object visibility and colours, render, sections, plugin state   (bonsaiweb/1)
ARC.ifc, ARC.ifcview  the models
```

BonsaiViewer opens the `.ifcfed` and ignores the `.json`; it writes a new `.ifcfed` from its own fields, so nothing of ours goes inside it. A project without the `.json` opens with the defaults.

`bonsai.project.save()` returns the files and writes nothing. `write()` gives a zip to `options.storage`. The storages in `persistence/storage.js`:

| Storage | Gives |
| --- | --- |
| `downloadStorage()` | every save is a download |
| `fileSystemStorage()` | File System Access API: open keeps the handle, so Save writes back and Save As asks. A download where the API is missing |
| `opfsStorage()` | the browser's private file system, no dialog: autosave and recovery |
| `autosave( bonsai, storage )` | saves a copy a few seconds after each change, while the project is dirty |

`bonsai.project.dirty` is true when the document or a live file changed since the last save or open.

## Modules and plugins

A built-in module is `modules/<id>/module.js` (`{ id, name, description, commands, setup? }`), `commands.js` and, for the shell, `ui.js`. `modules/index.js` lists them; `modules/ui.js` lists their panels, and only the full flavour imports it.

A plugin is the same idea, outside the core:

```js
export default definePlugin( {
	id, name, description, version,
	commands: [ … ],
	events: { name: 'payload' },
	state: { version, initial },          // saved at doc.plugins[ id ]
	setup( bonsai ) { …; return cleanup; },
	drop: { types, handle },
	ui: () => import( './ui.js' ),        // panels; only a shell loads it
	ribbon: { tab, groups: [ { name, tab?, buttons: [ { command | panel | action, label, icon } ] } ] },
} );
```

The page passes plugins in `options.plugins`; `loadPlugins( urls )` imports them by URL. A plugin gets the session in `setup` and in its commands. It may import classes and helpers from the bundle or the source: none of them holds state. `bonsai.plugins.runtime( id )` is a plugin's working state for the session (not saved); `state( id )` and `setState( id, recipe )` are what it saves.

The page chooses its plugins before it creates the session. Settings lists them; turning one off is kept in the browser (`shell/plugin-prefs.js`) and applies on the next load.

## The shell

`new Shell( bonsai, { ui, ribbon, keyboard, confirmUnload, title } )` builds the layout in `bonsai.container`, moves `bonsai.viewport` into it, mounts the module panels and each plugin's `ui`, and binds the ribbon.

- A panel extends `Panel`, is built with `{ bonsai, shell }`, and uses `listen( event, fn )` and `watch( selector, fn )`, which `destroy()` undoes.
- `shell.panels.toggle( id, show? )` and `request( id, data )` open a panel by its `id` or its `spec.id`.
- `shell.actions` are what is not a command: `open`, `save`, `saveAs`, `new`, `snapshot`, `exportModel`, `undo`, `redo`, `panels`, and those a plugin adds.
- A ribbon control names a `command` (with named `args`), an `action`, or a `panel`.
- Ctrl+Z / Ctrl+Y / Ctrl+S / Ctrl+Shift+S / Ctrl+O, the unsaved-changes prompt, and a • in the title while the project is dirty.

## Bundles

| Output | Entry | Contents |
| --- | --- | --- |
| `dist/bonsai.js` | `src/index.js` | headless: the session, the modules' commands, persistence. No gui |
| `dist/bonsai-full.js` | `src/full.js` | the same plus the shell and every module panel |
| `dist/convert-worker.js` | `src/pipeline/worker.js` | the conversion worker |
| `addons/dist/<addon>/index.js` | `addons/<addon>/index.js` | the plugins, built by `npm run build:addons`; each one's ui is a chunk a shell loads |

Package dependencies are imported by URL (see [distribution.md](distribution.md)).

## Tests that keep this

| Test | Keeps |
| --- | --- |
| `tests/layers.test.mjs` | entries reach no gui; commands touch no DOM; the core imports no panel; no module-level session state; the library leaves the page alone |
| `tests/commands.test.mjs` | the command contract, undo, and that every command describes itself and builds with all its arguments |
| `tests/session.test.mjs` | two sessions share nothing; hiding by GlobalId; undo; save, open, and a save that keeps IFC edits |
| `tests/persistence.test.mjs` | `.ifcfed` and `.bonsaiweb.json` read and write |
| `tests/plugins.test.mjs` | what a plugin gives, saves and cleans up |
| `addons/tests/ifc-undo.test.mjs` | IFC undo: a command is one transaction; undo, redo, a failed command rolls back; a whole authoring session undone gives back the file as loaded |
| `tests/docs.test.mjs` | `docs/reference.md` is current |

`tests/helpers/fake.mjs` is a fake page and a fake viewer: `new Bonsai( { viewerApi: fakeViewer() } )` runs a whole session in Node.
