<!-- This file was generated with the assistance of an AI coding tool. -->

# Using the API

A session is one object. Everything it knows and does hangs from it.

```js
import { createBonsai } from '@aeco-dev/bonsaiweb';

const bonsai = await createBonsai( { container: document.body } );
await bonsai.run( 'project.load', { source: file } );
```

| Part | What it is |
| --- | --- |
| `bonsai.run( id, args )` | runs a command; `bonsai.commands` is the registry and the catalog |
| `bonsai.state` | the document (saved) and the session state (not saved); `subscribe` to follow them |
| `bonsai.on( event, fn )` | events: model loads, picks, saves, errors |
| `bonsai.project` | save, open, dirty |
| `bonsai.models` | the loaded models: live IFC files, bytes, edits |
| `bonsai.viewer` | the IfcViewer (`.api`), and `settled()` |
| `bonsai.ifc` | reads from the live files: entities, GlobalIds, summaries |
| `bonsai.plugins` | the installed plugins, their saved state and working state |
| `bonsai.undo()`, `bonsai.redo()` | undo the last command that changed the document or an IFC file |

## Commands

```js
bonsai.run( 'viewer.setVisible', { on: false } );                 // hide the selection
bonsai.run( 'viewer.setVisible', { ids: [ '2O2Fr$t4X7Zf8NOew3FLOH' ], on: false } );
bonsai.run( 'viewer.setStandardView', { view: 'TOP' } );
await bonsai.run( 'project.load', { source: 'https://example.com/house.ifc' } );
bonsai.undo();
```

A run returns `{ status, result?, message? }`, or a promise of it. `status` is `FINISHED`, `CANCELLED` (it could not run, or an argument is wrong; `message` says why) or `ERROR` (it threw). `bonsai.commands.poll( id, args )` says whether it would run now.

`bonsai.commands.describe()` lists every command with its label, description, kind, undoable and params. `bonsai.commands.tools()` gives them as tools for an agent, with a JSON Schema each; `bonsai.run( 'viewer_setColor', … )` accepts the tool name. Every command is in [reference.md](reference.md).

### Writing one

```js
import { Command } from '@aeco-dev/bonsaiweb';

class CountWalls extends Command {

	static id = 'myPlugin.countWalls';
	static label = 'Count Walls';
	static description = 'The number of walls in the active model.';
	static kind = 'query';

	poll() {

		return this.bonsai.ifc.get() ? true : 'no model is open for editing';

	}

	execute() {

		return this.bonsai.ifc.get().byType( 'IfcWall' ).length;

	}

}
```

A command that changes what the project saves changes `this.bonsai.state` with `updateDoc` and sets `static undoable = true`. A command that writes the IFC file wraps the write in `this.bonsai.models.edit( sourceId, ( file ) => … )`. The run is an ifcopenshell transaction, so the write is undoable with no more code, and a run that throws leaves the file as it was.

## State

```js
const { doc, session } = bonsai.state.get();
doc.project.models;      // [ { id, displayName, path, transform, visible, groupId, … } ]
doc.objects;             // { modelId: { base, except: [ GlobalId ], colors } }
doc.render;              // { background, mode, fog, shading, edges, ambientOcclusion }
doc.views;               // [ { id, name, camera } ]
session.selection;       // objectIds, ascending
session.active;          // the last pick { objectId, guid, sourceId, name?, type? }, or null

const off = bonsai.state.subscribe( ( s ) => s.session.selection, ( ids ) => console.log( ids ) );
```

The document is plain JSON and a reference is a snapshot. Change it through commands. Read the camera with `bonsai.run( 'viewer.getCamera' )`.

## Events

```js
const off = bonsai.on( 'objectPicked', ( pick ) => console.log( pick?.guid ) );
bonsai.on( 'modelLoaded', ( { sourceId } ) => … );
bonsai.on( 'projectSaved', ( { name, warnings } ) => … );
```

The list, with what each one carries, is in [reference.md](reference.md#events).

## Save and open

```js
const { files, warnings } = await bonsai.project.save();   // [ { name, data } ], nothing written
const { file } = await bonsai.project.saveZip();          // one zip File
await bonsai.project.open( fileOrUrlOrEntries );          // a project replaces the scene; a model is added
bonsai.project.dirty;                                     // changed since the last save or open
bonsai.project.toJSON();                                  // the document
```

Where a save goes is the page's choice:

```js
import { Bonsai, fileSystemStorage, opfsStorage, autosave } from '@aeco-dev/bonsaiweb';

const bonsai = new Bonsai( { container, storage: fileSystemStorage() } );
await bonsai.start();
await bonsai.project.write();          // Save: to the file it came from, or asks once
autosave( bonsai, opfsStorage() );     // a copy in the browser while the project is dirty
```

## Plugins

```js
import { definePlugin } from '@aeco-dev/bonsaiweb';

export default definePlugin( {
	id: 'my-plugin',
	name: 'My Plugin',
	description: 'What it does.',
	commands: [ CountWalls ],
	setup( bonsai ) {

		return bonsai.on( 'modelLoaded', () => console.log( 'loaded' ) );   // the cleanup

	},
	ui: () => import( './ui.js' ),
	ribbon: { tab: 'Addons', group: 'Mine', buttons: [ { command: 'myPlugin.countWalls', icon: 'calculate' } ] },
} );
```

```js
const plugins = await loadPlugins( [ './plugins/my-plugin.js', '../addons/dist/planning/' ] );
const bonsai = new Bonsai( { container, plugins } );
```

A URL that ends in `/` loads its `index.js`. A plugin that fails to load is logged and left out.

The `ui` module exports its panels as the default (an array), and optionally `windows` and `setup( shell )`:

```js
import { gui, Panel } from '@aeco-dev/bonsaiweb/full';

class MyPanel extends Panel {

	static id = 'my-plugin';
	static spec = { position: 'right', id: 'my-panel', label: 'Mine', icon: 'calculate' };

	constructor( options ) {

		super( options );
		const button = new gui.Button( 'Count' );
		button.dom.addEventListener( 'click', () => this.run( 'myPlugin.countWalls' ) );
		this.root = new gui.StackPanel( { isVertical: true } ).add( button );
		this.listen( 'modelLoaded', () => … );

	}

}

export default [ MyPanel ];
```

`app/addons/hello-world.js` and `app/addons/selection-log.js` are complete examples.

## The shell

```js
import { Bonsai, Shell, fileSystemStorage } from '@aeco-dev/bonsaiweb/full';

const bonsai = new Bonsai( { container: document.body, storage: fileSystemStorage(), plugins } );
const shell = new Shell( bonsai, { ui, ribbon, title: 'Bonsai Web' } );
await bonsai.start();

shell.panels.toggle( 'settings' );
shell.actions.run( 'save' );
```

`app/configuration/` is the example configuration, and `app/boot-bonsai.js` the example page: plugins, storage, recovery, `?src=` links and `?debug`.

## Large models

The document grows with what the user changes, not with the model: object visibility is a base plus a list of exceptions. Signals carry ids, never object records, and the viewer keeps the element table.
