<!-- This file was generated with the assistance of an AI coding tool. -->

# Getting started

## Install

```sh
npm install @aeco-dev/bonsaiweb ifcopenshell
```

With no build step, an import map in the page gives each dependency by its name ([distribution.md](distribution.md#a-page-with-no-build-tool)). Everything comes from one entry. The viewer needs WebGPU ([distribution.md](distribution.md#browsers) has the browsers); where there is none, `createEngine` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`.

## The four ideas

1. **A context is data.** One record of plain JSON: the models, their placement and visibility, the colours, the views, the selection, the active element, the preferences. A save writes it all, so an open gives the same session again. Only the page facts (`models`, `undo`, `lastSave`) are not written: this page computes them.
2. **Functions change it.** Each function takes the context first: `setColor( context, color, guids )`. An element is its GlobalId, a model is its `modelId`. A function that a user does is an **operation**: it also has a label, a test of when it can run, and it is one undo step. Buttons and plugins run operations.
3. **The engine draws it.** `createEngine( container )` makes the viewer. The viewer follows the context: no function tells it to hide or to paint.
4. **Watch it.** `subscribe( context, selector, fn )` calls `fn` when the part of the data that `selector` picks changes. `on( context, name, fn )` follows an occurrence, such as a model drawn.

The samples below use `container`, the element the viewer fills, and `context`, the context of step 1. Each sample is a module: it imports what it uses from `@aeco-dev/bonsaiweb`.

## 1. Show a model

```ts
import { createEngine, createContext, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( container );
const context = createContext( engine );
await loadModel( context, './house.ifc' );
```

A function that fails throws a `BonsaiError`: an `Error` with a `code`, such as `NOT_FOUND`. `isBonsaiError( error )` is true for one.

`loadModel` takes a `File` or a URL: `.ifc`, `.ifcview`, a context `.ifcfed`, or a context `.zip`. A model is added to the context; a context replaces it. The first open of an `.ifc` makes its geometry in a worker; the next open of the same bytes reads the cached `.ifcview`.

To open a file and add it in two steps, for example to check it first, use `loadIfc` and `addModel`:

```ts
import { addModel, loadIfc } from '@aeco-dev/bonsaiweb';

const loaded = await loadIfc( engine, file );
const modelId = addModel( context, loaded );
```

## 2. Change what is on screen

```ts
import { attachUndo, isolate, lookFrom, select, selectByClass, setColor, undo } from '@aeco-dev/bonsaiweb';

attachUndo( context );
await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );              // no ids: the selection
await isolate( context );
lookFrom( context, 'TOP' );
undo( context );                                   // the isolate goes back
select( context, [ guid ] );                       // GlobalIds
```

Visibility, colour and the selection are part of the context: they are saved, and undo covers them, as in Blender.

Some functions return a promise: they wait for a file, for the IFC data, or for the viewer to draw the change. The other functions return at once. If you do not know which, write `await`: it has no effect on a function that returns at once.

The camera and the saved views:

```ts
import { getCamera, saveViewpoint, setCamera, snapshot } from '@aeco-dev/bonsaiweb';

const camera = getCamera( context );               // { target, distance, yaw, pitch, … }
setCamera( context, { pitch: 30 } );               // only the keys given change
saveViewpoint( context, 'Entrance' );              // saved in the context
const image = await snapshot( context );           // a Blob
```

## 3. Read the IFC data

A model that came from an `.ifc` can have a live ifcopenshell file. With a viewer, a load only draws the model: `openLiveFile( context, modelId )` opens its live file, and `closeLiveFile` closes it again. A headless engine opens the live file when it loads the model. The IFC helpers load ifcopenshell the first time a page calls one.

```ts
import { describeElement, findEntity, liveFile, openLiveFile, psetValues } from '@aeco-dev/bonsaiweb';

const [ model ] = context.models;
if ( model ) await openLiveFile( context, model.id );
const ifc = model ? liveFile( context, model.id ) : null;
for ( const door of ifc?.byType( 'IfcDoor' ) ?? [] ) console.log( door.get( 'Name' ) );

const found = findEntity( context, guid );         // { modelId, file, entity } in any model
if ( found ) console.log( await describeElement( found.entity ), await psetValues( found.entity ) );
```

`findEntity` is the one way to get an entity from a GlobalId of the context. The IFC helpers then take the entity, or the file: an entity knows its file, `entity.file()`.

## 4. Follow the user

```ts
import { on, subscribe } from '@aeco-dev/bonsaiweb';

const stop = subscribe( context, ( p ) => p.active, ( pick ) => console.log( 'active', pick?.guid ) );
subscribe( context, ( p ) => p.selection, ( guids ) => console.log( guids.length, 'selected' ) );
on( context, 'modelLoaded', ( { modelId } ) => console.log( 'drawn', modelId ) );
stop();
```

Each returns the function that stops. A value is in the context; a signal is only for what happens once.

## 5. Save and open

```ts
import { fileSystemStorage, openContext, saveContextZip, writeContext } from '@aeco-dev/bonsaiweb';

const { file: zip } = await saveContextZip( context );   // one zip: .ifcfed, .bonsaiweb.json, the models
await openContext( context, zip );
await writeContext( context, fileSystemStorage() );      // asks for a file the first time, then writes back to it
```

[Save and open](guides/save-and-open.md) has the storages, autosave and recovery.

## 6. Edit IFC data, with undo

Edit the live file inside a `step`. The step marks the file edited, so a save writes it and the panels read it again. With undo attached, the step is an ifcopenshell transaction, so undo needs no more code:

```ts
import { attachUndo, editPset, findEntity, step, undo } from '@aeco-dev/bonsaiweb';

attachUndo( context );

await step( context, 'Set Fire Rating', async () => {

	const found = findEntity( context, guid );
	if ( found ) await editPset( found.entity, 'Pset_WallCommon', { FireRating: 'REI60' } );

} );
undo( context );                                       // the property set is as it was
```

## 7. Run operations

An operation is a function that a user does: `setColor` is a function and an operation. `runOperation` checks that it can run now, and makes it one undo step.

```ts
import { fitAll, runOperation, setColor } from '@aeco-dev/bonsaiweb';

await runOperation( context, setColor, '#d04040' );               // one undo step
await runOperation( context, fitAll );
const ready = setColor.available( context );                      // true, or the reason it cannot run
```

When the operation cannot run now, `runOperation` rejects with `NOT_ALLOWED` and the reason. The arguments of a run are those of the function. [Write a plugin](guides/plugins.md) makes one of your own.

## 8. A complete application

```ts
import { attachUndo, createEngine, createContext, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body, configuration );   // copy app/configuration/
const engine = await createEngine( shell.canvas );
const app = createContext( engine );
attachUndo( app );
await showContext( shell, app, { storage: fileSystemStorage() } );
```

The shell adds its own styles to the page. [Build an app with the shell](guides/shell.md) explains the configuration and the panels.

## Next

- [Concepts](concepts.md): the words of the library.
- [The reference](reference/README.md): every export.
- [IFC data with no viewer](guides/headless.md): scripts, workers and tests.
