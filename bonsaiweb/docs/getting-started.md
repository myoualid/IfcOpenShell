<!-- This file was generated with the assistance of an AI coding tool. -->

# Getting started

This page makes a Vite app that shows an IFC model. Then each step changes one file, `src/main.ts`. Each step gives the complete file.

## How it works

- **The context** is the data of the page: the models, the selection, the colours, the views. It is plain data. A save writes it.
- **The functions** change the context. Each function takes the context first: `setColor( context, '#d04040' )`.
- **The engine** draws the context in the viewer. When the context changes, the viewer changes. You do not tell the viewer to draw.
- **The live file** is the IfcOpenShell file of a model. The viewer does not need it. Open it when you read or edit IFC data.

## 1. Make the app

Make a Vite project and install the two packages:

```sh
npm create vite@latest my-viewer -- --template vanilla-ts
cd my-viewer
npm install @aeco-dev/bonsaiweb @aeco-dev/ifcopenshell
```

## 2. Configure the app

The viewer and the geometry worker are files in `node_modules/@aeco-dev/bonsaiweb/dist/assets/`. The server must give them. Make `scripts/copy-assets.mjs`:

```js
import { cpSync } from 'node:fs';

cpSync( 'node_modules/@aeco-dev/bonsaiweb/dist/assets', 'public/bonsai', { recursive: true } );
```

Add it to the scripts of `package.json`, so each install copies the files again:

```json
"scripts": {
	"postinstall": "node scripts/copy-assets.mjs",
	"dev": "vite",
	"build": "vite build"
}
```

Make `vite.config.js`:

```js
export default {
	// the packages find their wasm files beside their code: Vite must not bundle them
	optimizeDeps: { exclude: [ '@aeco-dev/bonsaiweb', '@aeco-dev/ifcopenshell' ] },
	// the code uses top-level await
	build: { target: 'es2022' },
};
```

Run `npm install` one time. Copy an IFC file to `public/model.ifc`.

## 3. Show a model

Replace `index.html`:

```html
<!DOCTYPE html>
<html>
	<head>
		<meta charset="utf-8">
		<title>My viewer</title>
	</head>
	<body style="margin: 0">
		<div id="viewer" style="position: relative; width: 100vw; height: 100vh"></div>
		<script type="module" src="/src/main.ts"></script>
	</body>
</html>
```

Replace `src/main.ts`:

<!-- example: getting-started/show -->
```ts
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

// the viewer fills this element; the assets are in public/bonsai/
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await loadModel( context, '/model.ifc' );
```

Run `npm run dev` and open the address that Vite shows. The model appears. The first open of an `.ifc` makes its geometry in a worker. This can take some seconds for a large file.

The viewer needs WebGPU: use Edge or Chrome. With no WebGPU, `createEngine` throws an error with the code `NOT_SUPPORTED`.

## 4. Select and colour, with undo

<!-- example: getting-started/select -->
```ts
import { attachUndo, createContext, createEngine, isolate, loadModel, selectByClass, setColor, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );                         // each change is now one undo step

await loadModel( context, '/model.ifc' );
await selectByClass( context, 'IfcWall' );     // select all walls
await setColor( context, '#d04040' );          // colour the selection
await isolate( context );                      // hide all other elements
undo( context );                               // show them again

console.log( context.selection.length, 'walls are selected' );
```

A function with no element ids acts on the selection. The selection is a list of GlobalIds, in `context.selection`.

## 5. Read the properties of a clicked element

<!-- example: getting-started/properties -->
```ts
import { createContext, createEngine, findEntity, loadModel, openLiveFile, psetValues, subscribe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const { modelIds } = await loadModel( context, '/model.ifc' );
await openLiveFile( context, modelIds[ 0 ]! );   // the IFC data, for the properties

// a click makes an element active: context.active changes, and this function runs
subscribe( context, ( data ) => data.active, async ( active ) => {

	const found = active ? findEntity( context, active.guid ) : null;
	if ( found ) console.log( found.entity.get( 'Name' ), await psetValues( found.entity ) );

} );
```

Click an element. The console shows its name and its property sets.

`subscribe( context, selector, fn )` calls `fn` when the value that `selector` gives changes. `findEntity` gives the IFC entity of a GlobalId.

## 6. Edit a property, with undo

<!-- example: getting-started/edit -->
```ts
import { attachUndo, createContext, createEngine, editPset, liveFile, loadModel, openLiveFile, psetValues, step, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );

const { modelIds } = await loadModel( context, '/model.ifc' );
const modelId = modelIds[ 0 ]!;
await openLiveFile( context, modelId );
const wall = liveFile( context, modelId )!.byType( 'IfcWall' )[ 0 ]!;

// an edit of IFC data goes in a step: undo then reverts it
await step( context, 'Set fire rating', () => editPset( wall, 'Pset_WallCommon', { FireRating: 'REI60' } ) );
console.log( ( await psetValues( wall ) ).Pset_WallCommon );

undo( context );
console.log( ( await psetValues( wall ) ).Pset_WallCommon );
```

## 7. Save

Add a button to `index.html`, after the `div`:

```html
<button id="save" style="position: absolute; top: 8px; left: 8px">Save</button>
```

<!-- example: getting-started/save -->
```ts
import { createContext, createEngine, downloadStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

document.getElementById( 'save' )!.addEventListener( 'click', () => void writeContext( context, downloadStorage() ) );
```

Click **Save**. The browser downloads one zip: the `.ifcfed`, the settings of the page, and the models. `loadModel( context, zip )` opens it again, with the same colours, selection and views.

## Next

- [Build an app with the shell](guides/shell.md): a complete app with a ribbon and panels, in five lines.
- [Concepts](concepts.md): the words of the library, and the functions for each task.
- [Reference](reference/README.md): each export.
