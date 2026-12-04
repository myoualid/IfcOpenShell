<!-- This file was generated with the assistance of an AI coding tool. -->

# Getting started

Bonsai Web opens IFC models in the browser, draws them with a WebGPU viewer, and changes them with IfcOpenShell. It comes in two bundles:

| Import | Contents | Use it for |
| --- | --- | --- |
| `@aeco-dev/bonsaiweb` | The session, operations, viewer, persistence | Your own UI, a script, an agent, a test |
| `@aeco-dev/bonsaiweb/full` | The same, plus the `Shell` (ribbon, panels) | A complete BIM application |

How it is built is in [architecture.md](architecture.md). Every operation is in [reference/](reference/README.md), and [the API explorer](explorer.html) searches the operations, tools, signals and state.

## Install

```sh
npm install @aeco-dev/bonsaiweb
```

Or import it from a CDN, with no build step:

```js
import { createBonsai } from 'https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/bonsai.js';
```

The viewer needs WebGPU: [distribution.md](distribution.md#browsers) has the browsers, and the files that the bundles load at runtime. Where there is none, `createBonsai` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`.

[examples/headless.html](examples/headless.html ':ignore') is a complete page: one file, no install. A test opens it on each release build.

## 1. Show a model

```html
<div id="app" style="width: 100vw; height: 100vh"></div>
<script type="module">

	import { createBonsai } from '@aeco-dev/bonsaiweb';

	const bonsai = await createBonsai( { container: document.getElementById( 'app' ) } );
	try {

		await bonsai.ops.run( 'model.load', { source: './house.ifc' } );

	} catch ( error ) {

		console.error( error.code, error.message );

	}

</script>
```

`createBonsai` makes a session and starts it. `model.load` takes a `File` or a URL: `.ifc`, `.ifcview`, a project `.ifcfed`, or a project `.zip`. It resolves when the model is drawn. `model.loadSample` opens a small house. A model is added to the scene; a project replaces it.

## 2. Change what is on screen

Every change is an operation. An operation takes named arguments. The run resolves with the result, or rejects with a `BonsaiError`.

```js
await bonsai.ops.run( 'object.selectByClass', { ifcClass: 'IfcWall' } );
await bonsai.ops.run( 'object.setColor', { color: '#d04040' } );      // no ids: the selection
await bonsai.ops.run( 'object.isolate' );
await bonsai.ops.run( 'view.look', { side: 'TOP' } );
await bonsai.ops.history.undo();                                      // the isolate goes back
```

`ids` can be GlobalIds or viewer objectIds. Visibility and colour are saved in the project and can be undone; the selection is not. Each domain of `bonsai.ops` gives the same operations as typed calls: `bonsai.ops.object.setColor( { color: '#d04040' } )`. The types of the package have the arguments and the result of each one, so an editor completes `const { matched } = await bonsai.ops.object.selectByClass( { ifcClass: 'IfcWall' } )`.

The camera:

```js
const camera = await bonsai.ops.run( 'view.getCamera' );                  // { target, distance, yaw, pitch, … }
await bonsai.ops.run( 'view.setCamera', { pitch: 30 } );                   // only the keys given change
await bonsai.ops.run( 'viewpoint.new', { name: 'Entrance' } );             // saved in the project
const blob = await bonsai.ops.run( 'view.snapshot', { options: { width: 1920, height: 1080 } } );
```

## 3. Read the IFC data

Reads need no operation. The live IFC file is an ifcopenshell file.

```js
import { tool } from '@aeco-dev/bonsaiweb';

const file = bonsai.tool.Ifc.get();                  // the last model that has a live file
for ( const door of file.byType( 'IfcDoor' ) ) console.log( door.GlobalId, door.Name );
bonsai.tool.Ifc.find( guid );                        // { entity, model } in any loaded model

const active = bonsai.tool.Ifc.entity();             // the element that the user clicked
if ( active ) console.log( tool.Element.describe( active ), tool.Pset.values( active ) );
```

For many models, loop over `bonsai.tool.Models.list()` and use `record.file`.

## 4. Follow the user

What is current is state. Subscribe to the part that you need:

```js
bonsai.context.subscribe( ( context ) => context.active, ( pick ) => console.log( 'clicked', bonsai.tool.Ifc.entity( pick )?.Name ) );
bonsai.context.subscribe( ( context ) => context.selection, ( ids ) => console.log( ids.length, 'selected' ) );
```

What happens once is a signal:

```js
bonsai.signals.on( 'modelLoaded', ( { modelId } ) => console.log( 'drawn', modelId ) );
```

## 5. Save and open

```js
const { file } = await bonsai.tool.Federation.saveZip();   // one zip: .ifcfed, .bonsaiweb.json, the models
await bonsai.tool.Federation.open( file );
```

With a storage, `project.save` writes back to the same file, and `autosave` keeps a copy while the user works:

```js
import { Bonsai, autosave, fileSystemStorage, opfsStorage } from '@aeco-dev/bonsaiweb';

const bonsai = new Bonsai( { container, storage: fileSystemStorage() } );
await bonsai.start();
await bonsai.ops.run( 'project.save' );

const recovery = opfsStorage();
const saved = await recovery.read();
if ( saved ) await bonsai.tool.Federation.open( saved );
autosave( bonsai, recovery );
bonsai.signals.on( 'projectSaved', () => recovery.clear() );
```

## 6. Edit IFC data, with undo

Write an operation. The run is an ifcopenshell transaction, so undo needs no more code.

```js
import { Operation, definePlugin, typed } from '@aeco-dev/bonsaiweb';

/**
 * @typedef {object} FireSetRatingArgs
 * @property {string} rating for example REI60
 */
class FireSetRating extends Operation {

	static id = 'fire.setRating';
	static label = 'Set Fire Rating';
	static description = 'Write Pset_WallCommon.FireRating on the active wall.';

	/** @param {FireSetRatingArgs} args */
	poll( args, { tool } ) {

		return tool.Ifc.entity()?.isA( 'IfcWall' ) ? true : 'select a wall';

	}

	/** @param {FireSetRatingArgs} args */
	execute( { rating }, { tool } ) {

		const { modelId } = tool.Ifc.activePick();
		tool.Pset.edit( tool.Ifc.get( modelId ), tool.Ifc.entity(), 'Pset_WallCommon', { FireRating: rating } );
		tool.Ifc.changed( modelId );

	}

}

const params = { 'fire.setRating': [ { name: 'rating', type: 'string', description: 'for example REI60' } ] };
export default definePlugin( { id: 'fire', operations: typed( [ FireSetRating ], params ) } );
```

In this repository, the build writes the `params` table from the typedef. [Write a plugin](plugins.md) goes on from here: a test, working state, saved state and a panel. The add-ons in `../bonsaiweb-addons/` are larger examples; `hello-world/` is the smallest.

## 7. Give the operations to an AI agent

```js
const tools = bonsai.ops.agentTools();                          // [ { name, description, inputSchema } ]
const answer = await bonsai.ops.callTool( call.name, call.input );  // { ok, result } or { ok: false, error }
```

`project.describe` gives a short summary of what is loaded: start an agent with it.

## 8. A complete application

```js
import { Bonsai, Shell, fileSystemStorage } from '@aeco-dev/bonsaiweb/full';
import { BonsaiWebConfiguration } from './configuration/config.js';   // copy app/configuration/

const bonsai = new Bonsai( { container: document.body, storage: fileSystemStorage() } );
const shell = new Shell( bonsai, BonsaiWebConfiguration );
await bonsai.start();
shell.panels.toggle( 'settings' );
```

`app/boot-bonsai.js` is the example page: storage, recovery, `?src=` links and `?debug`. See [example-app.md](example-app.md).

## 9. With no browser page

```js
const bonsai = await createBonsai( { viewport: false } );
```

A session with no viewer and no DOM, for Node, a worker or an agent server. IFC files open as live files only. An operation that needs the viewer cancels and gives the reason.

The tests run a whole session in Node with a fake page and viewer:

```js
import { fakeElement, fakeViewer, installDom } from './tests/helpers/fake.mjs';

installDom();
const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer() } );
await bonsai.start();
```
