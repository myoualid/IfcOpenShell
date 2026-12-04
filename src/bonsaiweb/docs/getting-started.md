<!-- This file was generated with the assistance of an AI coding tool. -->

# Getting started

Bonsai Web opens IFC models in the browser, draws them with a WebGPU viewer, and changes them with IfcOpenShell. It is plain data and functions: a **project** record, an **engine** that draws it, and the functions of each domain. Import only what the page uses.

| Import | Use it for |
| --- | --- |
| `@aeco-dev/bonsaiweb` | The project, the engine, and the domains: models (`model`), elements (`object`), the camera and the display (`view`) |
| `@aeco-dev/bonsaiweb/undo` | Undo and redo |
| `@aeco-dev/bonsaiweb/storage` | Save to disk, autosave |
| `@aeco-dev/bonsaiweb/ifc` | Read and write IFC data |
| `@aeco-dev/bonsaiweb/operations` | The functions as a user does them, for buttons and plugins: a label, when each can run, one undo step |
| `@aeco-dev/bonsaiweb/shell` | A complete BIM application: ribbon, panels, plugins |

How it is built is in [architecture.md](architecture.md). Every function, operation and type is in [reference/](reference/README.md).

## Install

```sh
npm install @aeco-dev/bonsaiweb
```

Or import it from a CDN, with no build step:

```js
import { createEngine, createProject } from 'https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/index.js';
```

The viewer needs WebGPU: [distribution.md](distribution.md#browsers) has the browsers. Where there is none, `createEngine` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`.

[examples/headless.html](examples/headless.html ':ignore') is a complete page: one file, no install.

## 1. Show a model

```html
<div id="app" style="width: 100vw; height: 100vh"></div>
<script type="module">

	import { createEngine, createProject, loadModel } from '@aeco-dev/bonsaiweb';

	const engine = await createEngine( document.getElementById( 'app' ) );
	const project = createProject( engine );
	try {

		await loadModel( project, './house.ifc' );

	} catch ( error ) {

		console.error( error.code, error.message );

	}

</script>
```

`createEngine` loads the viewer into the element. `createProject( engine )` makes the project that the engine draws. `loadModel` takes a `File` or a URL: `.ifc`, `.ifcview`, a project `.ifcfed`, or a project `.zip`. A model is added to the project; a project replaces it.

## 2. Change what is on screen

Each function takes the project first:

```js
import { isolate, lookFrom, selectByClass, setColor } from '@aeco-dev/bonsaiweb';
import { attachUndo, undo } from '@aeco-dev/bonsaiweb/undo';

attachUndo( project );
await selectByClass( project, 'IfcWall' );
await setColor( project, undefined, '#d04040' );    // no ids: the selection
await isolate( project );
lookFrom( project, 'TOP' );
undo( project );                                    // the isolate goes back
```

Ids can be GlobalIds or the viewer's object ids. Visibility and colour are part of the project: they are saved, and undo covers them. The selection is not saved.

The camera and named views:

```js
import { getCamera, saveViewpoint, setCamera, snapshot } from '@aeco-dev/bonsaiweb';

const camera = getCamera( project );                // { target, distance, yaw, pitch, eye, ortho }
setCamera( project, { pitch: 30 } );                // only the keys given change
saveViewpoint( project, 'Entrance' );                    // saved in the project
const image = await snapshot( project );            // a Blob
```

## 3. Read the IFC data

Each model that came from an `.ifc` has a live ifcopenshell file:

```js
import { findEntity, liveFile } from '@aeco-dev/bonsaiweb';
import { describeElement, psetValues } from '@aeco-dev/bonsaiweb/ifc';

const [ model ] = project.current.models;
const file = liveFile( project, model.id );
for ( const door of file.byType( 'IfcDoor' ) ) console.log( door.GlobalId, door.Name );

const found = findEntity( project, guid );            // { modelId, file, entity } in any model
if ( found ) console.log( describeElement( found.entity ), psetValues( found.entity ) );
```

`describe( project )` gives the element the user clicked, as the properties panel shows it.

## 4. Follow the user

What is true now is in `project.current`. Follow the part that you need:

```js
import { subscribe } from '@aeco-dev/bonsaiweb';

subscribe( project, ( p ) => p.current.active, ( pick ) => console.log( 'clicked', pick?.guid ) );
subscribe( project, ( p ) => p.current.selection, ( ids ) => console.log( ids.length, 'selected' ) );
```

Each returns the function that stops. What happens once is a signal:

```js
import { on } from '@aeco-dev/bonsaiweb';

on( project, 'modelLoaded', ( { modelId } ) => console.log( 'drawn', modelId ) );
```

## 5. Save and open

```js
import { openProject } from '@aeco-dev/bonsaiweb';
import { saveProjectZip } from '@aeco-dev/bonsaiweb/storage';

const { file } = await saveProjectZip( project );   // one zip: .ifcfed, .bonsaiweb.json, the models
await openProject( project, file );
```

With a storage, a save writes back to the same file, and `autosave` keeps a copy while the user works:

```js
import { autosave, fileSystemStorage, opfsStorage, writeProject } from '@aeco-dev/bonsaiweb/storage';
import { loadModel, on } from '@aeco-dev/bonsaiweb';

await writeProject( project, fileSystemStorage() );  // asks for a file the first time

const recovery = opfsStorage();
const saved = await recovery.read();
if ( saved ) await loadModel( project, saved );
autosave( project, recovery );
on( project, 'projectSaved', () => recovery.clear() );
```

## 6. Edit IFC data, with undo

Edit the live file inside a `step`. The step is an ifcopenshell transaction, so undo needs no more code:

```js
import { findEntity, markFileEdited } from '@aeco-dev/bonsaiweb';
import { editPset } from '@aeco-dev/bonsaiweb/ifc';
import { step, undo } from '@aeco-dev/bonsaiweb/undo';

await step( project, 'Set Fire Rating', () => {

	const { modelId, file, entity } = findEntity( project, project.current.active.guid );
	editPset( file, entity, 'Pset_WallCommon', { FireRating: 'REI60' } );
	markFileEdited( project, modelId );                  // a save writes the file again; panels read it again

} );
undo( project );                                     // the property set is as it was
```

To give the edit a button, make it an operation: [Write a plugin](plugins.md) goes on from here.

## 7. Run operations

An operation is a function as a user does it: it has a label, says when it can run, and is one undo step. The ribbon, the panels and the plugins run operations. A script can run them too:

```js
import { objectSetColor, runOperation, viewFitAll } from '@aeco-dev/bonsaiweb/operations';

await runOperation( project, object.setColor, { color: '#d04040' } );   // one undo step
await runOperation( project, view.fitAll );
object.setColor.available( project );                                  // true, or the reason it cannot run
```

When the operation cannot run now, `runOperation` rejects with `NOT_ALLOWED` and the reason. The groups are `model`, `project`, `object`, `view`, `viewpoint`, `scene`, `pointer`, `measure` and `preferences`; [reference/operations](reference/operations/README.md) lists each operation with its arguments.

## 8. A complete application

```js
import { createEngine, createProject } from '@aeco-dev/bonsaiweb';
import { attachUndo } from '@aeco-dev/bonsaiweb/undo';
import { fileSystemStorage } from '@aeco-dev/bonsaiweb/storage';
import { createShell, showProject } from '@aeco-dev/bonsaiweb/shell';
import { BonsaiWebConfiguration } from './configuration/config.js';   // copy app/configuration/

const shell = createShell( document.body, BonsaiWebConfiguration );
const engine = await createEngine( shell.canvas );
const project = createProject( engine );
attachUndo( project );
await showProject( shell, project, { storage: fileSystemStorage() } );
```

Add `<link rel="stylesheet" href="…/dist/bonsai.css">` to the page. `app/boot-bonsai.js` is the example page: storage, recovery and `?src=` links. See [example-app.md](example-app.md).

## 9. With no browser page

```js
const engine = await createEngine( null );
const project = createProject( engine );
```

A headless engine has no viewer and needs no DOM: for a worker, a test or a server. IFC files open as live files only. A function that needs the viewer throws `NOT_ALLOWED`. `createProject()` with no engine is the data alone.

A test of your own code needs no browser either:

```js
import { createTestProject } from '@aeco-dev/bonsaiweb/testing';

const { project, viewer } = await createTestProject( [ 'wall-guid', 'door-guid' ] );   // one drawn model on a fake viewer
```
