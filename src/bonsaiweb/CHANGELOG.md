<!-- This file was generated with the assistance of an AI coding tool. -->

# Changelog

Each release of `@aeco-dev/bonsaiweb`, newest first. While the version is `0.x`, a patch release (`0.1.x`) changes no exported name, and a minor release (`0.2.0`) can; this file then says what to change in your code.

## Unreleased

### One entry

- The package has one entry: import everything from `@aeco-dev/bonsaiweb`. The sub-paths `/undo`, `/storage`, `/operations`, `/ifc`, `/shell`, `/testing` and `/bonsai.css` are gone: change `from '@aeco-dev/bonsaiweb/undo'` to `from '@aeco-dev/bonsaiweb'`.
- The shell adds its own styles to the page. Remove the `<link>` to `bonsai.css`.
- `createShell` resolves a promise: write `await createShell( … )`. It loads the shell, the gui and the layout on first use.
- `BUILT_IN_PANELS` and the `panels` option of `showProject` are loaders, `() => import( … )`, as a plugin's panels are.
- The IFC helpers (`describeElement`, `psetValues`, `editPset`, `spatialTree`, …) are async: `await` them. They load ifcopenshell on first use.

### Operations

- Each operation is its own export, named after its id: `object.setColor` is `objectSetColor`, `view.fitAll` is `viewFitAll`. The group objects are gone.

### Elements by GlobalId

- The public API names elements by GlobalId only. `Ids` is a GlobalId or a list of them; `current.selection` holds GlobalIds; `Pick` has `guid`, `modelId`, `name` and `type`. The viewer's `objectId` and `sourceId` are internal.

### Loading

- `loadIfc`, `loadView`, `addModel` and `fetchFile` are public: open a file, then add it to a project.

### Types

- The engine's fields other than `alive` and `container`, and the project's `watchers`, `listeners` and `attached`, are internal: they are not in the declarations.

## 0.1.0

The first release for general use. `0.0.1` was an early build with a session object (`Bonsai`, `bonsai.ops`, `bonsai.tool`): code written for it must be changed as below.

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
