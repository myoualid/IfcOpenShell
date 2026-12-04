<!-- This file was generated with the assistance of an AI coding tool. -->

# Getting started

## Install

```sh
npm install @aeco-dev/bonsaiweb
```

Or import `https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/index.js` from a page, with no build step. Everything comes from that one entry. The viewer needs WebGPU ([distribution.md](distribution.md#browsers) has the browsers); where there is none, `createEngine` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`.

## The four ideas

1. **A project is data.** `project.saved` is what the project files hold: the models, their placement and visibility, the colours, the views. `project.current` is what is true now and is never saved: the selection, the active element, the loaded models. Both are plain JSON.
2. **Functions change it.** Each function takes the project first: `setColor( project, guids, color )`. An element is its GlobalId, a model is its `modelId`. An **operation** is a function as a user does it, with a label, when it can run, and one undo step: buttons and plugins run operations.
3. **The engine draws it.** `createEngine( container )` makes the viewer. The viewer follows `project.saved`: no function tells it to hide or to paint.
4. **Watch it.** `subscribe( project, selector, fn )` calls `fn` when the part of the data that `selector` picks changes. `on( project, name, fn )` follows an occurrence, such as a model drawn.

The samples below use `container`, the element the viewer fills, and `project`, the project of step 1. Each sample is a module: it imports what it uses from `@aeco-dev/bonsaiweb`.

## 1. Show a model

```ts
import { createEngine, createProject, isBonsaiError, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( container );
const project = createProject( engine );
try {

	await loadModel( project, './house.ifc' );

} catch ( error ) {

	if ( isBonsaiError( error ) ) console.error( error.code, error.message );

}
```

`loadModel` takes a `File` or a URL: `.ifc`, `.ifcview`, a project `.ifcfed`, or a project `.zip`. A model is added to the project; a project replaces it. The first open of an `.ifc` makes its geometry in a worker; the next open of the same bytes reads the cached `.ifcview`.

To open a file and add it in two steps, for example to check it first, use `loadIfc` and `addModel`:

```ts
import { addModel, loadIfc } from '@aeco-dev/bonsaiweb';

const loaded = await loadIfc( engine, file );
const modelId = addModel( project, loaded );
```

## 2. Change what is on screen

```ts
import { attachUndo, isolate, lookFrom, select, selectByClass, setColor, undo } from '@aeco-dev/bonsaiweb';

attachUndo( project );
await selectByClass( project, 'IfcWall' );
await setColor( project, undefined, '#d04040' );   // no ids: the selection
await isolate( project );
lookFrom( project, 'TOP' );
undo( project );                                   // the isolate goes back
select( project, [ guid ] );                       // GlobalIds
```

Visibility and colour are part of the project: they are saved, and undo covers them. The selection is not saved.

The camera and the saved views:

```ts
import { getCamera, saveViewpoint, setCamera, snapshot } from '@aeco-dev/bonsaiweb';

const camera = getCamera( project );               // { target, distance, yaw, pitch, … }
setCamera( project, { pitch: 30 } );               // only the keys given change
saveViewpoint( project, 'Entrance' );              // saved in the project
const image = await snapshot( project );           // a Blob
```

## 3. Read the IFC data

Each model that came from an `.ifc` has a live ifcopenshell file. The IFC helpers load ifcopenshell the first time a page calls one.

```ts
import { describeElement, findEntity, liveFile, psetValues } from '@aeco-dev/bonsaiweb';

const [ model ] = project.current.models;
const ifc = model ? liveFile( project, model.id ) : null;
for ( const door of ifc?.byType( 'IfcDoor' ) ?? [] ) console.log( door.get( 'Name' ) );

const found = findEntity( project, guid );         // { modelId, file, entity } in any model
if ( found ) console.log( await describeElement( found.entity ), await psetValues( found.entity ) );
```

`describeObject( project )` gives the active element as the properties panel shows it.

## 4. Follow the user

```ts
import { on, subscribe } from '@aeco-dev/bonsaiweb';

const stop = subscribe( project, ( p ) => p.current.active, ( pick ) => console.log( 'active', pick?.guid ) );
subscribe( project, ( p ) => p.current.selection, ( guids ) => console.log( guids.length, 'selected' ) );
on( project, 'modelLoaded', ( { modelId } ) => console.log( 'drawn', modelId ) );
stop();
```

Each returns the function that stops. A value is in `saved` or `current`; a signal is only for what happens once.

## 5. Save and open

```ts
import { fileSystemStorage, openProject, saveProjectZip, writeProject } from '@aeco-dev/bonsaiweb';

const { file: zip } = await saveProjectZip( project );   // one zip: .ifcfed, .bonsaiweb.json, the models
await openProject( project, zip );
await writeProject( project, fileSystemStorage() );      // asks for a file the first time, then writes back to it
```

[Save and open](guides/save-and-open.md) has the storages, autosave and recovery.

## 6. Edit IFC data, with undo

Edit the live file inside a `step`. The step is an ifcopenshell transaction, so undo needs no more code:

```ts
import { editPset, findEntity, markFileEdited, step, undo } from '@aeco-dev/bonsaiweb';

await step( project, 'Set Fire Rating', async () => {

	const found = findEntity( project, guid );
	if ( ! found ) return;
	await editPset( found.file, found.entity, 'Pset_WallCommon', { FireRating: 'REI60' } );
	markFileEdited( project, found.modelId );           // a save writes the file again; panels read it again

} );
undo( project );                                       // the property set is as it was
```

## 7. Run operations

An operation is a function as a user does it. Its export name is its id: `object.setColor` is `objectSetColor`.

```ts
import { objectSetColor, runOperation, viewFitAll } from '@aeco-dev/bonsaiweb';

await runOperation( project, objectSetColor, { color: '#d04040' } );   // one undo step
await runOperation( project, viewFitAll );
const ready = objectSetColor.available( project );                      // true, or the reason it cannot run
```

When the operation cannot run now, `runOperation` rejects with `NOT_ALLOWED` and the reason. The [reference](reference/operations.md) lists each operation with its arguments. [Write a plugin](guides/plugins.md) makes one of your own.

## 8. A complete application

```ts
import { attachUndo, createEngine, createProject, createShell, fileSystemStorage, showProject } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body, configuration );   // copy app/configuration/
const engine = await createEngine( shell.canvas );
const app = createProject( engine );
attachUndo( app );
await showProject( shell, app, { storage: fileSystemStorage() } );
```

The shell adds its own styles to the page. [Build an app with the shell](guides/shell.md) explains the configuration and the panels.

## Next

- [Concepts](concepts.md): the words of the library.
- [The reference](reference/README.md): every export.
- [IFC data with no viewer](guides/headless.md): scripts, workers and tests.
