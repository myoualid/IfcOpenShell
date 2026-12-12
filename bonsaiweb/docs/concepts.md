<!-- This file was generated with the assistance of an AI coding tool. -->

# Concepts

## The words

| Word | Meaning | In the code |
| --- | --- | --- |
| Context | The data of a page: the models, the selection, the colours, the views, the settings. Each function takes it first. A save writes it | `createContext()`, `Context` |
| Engine | The viewer and the IFC files of a context. A page has one engine. A headless engine has no viewer | `createEngine()` |
| Model | One IFC file in the context. Its id is the `modelId` | `context.models` |
| Element | An IFC product of a model. Its id is its GlobalId | `context.selection`, `context.active` |
| Federation | The list of models, with their groups and placement. It is the `.ifcfed` file | `context.federation` |
| `.ifcview` | The geometry of an IFC file, as the viewer draws it. The worker makes it from the `.ifc` one time | `loadView()` |
| Live file | The IfcOpenShell file of a model. It is closed until you open it | `openLiveFile()`, `liveFile()` |
| Step | A group of changes that undo reverts as one. An edit of IFC data goes in a step | `step()` |
| Operation | A function that a user can start from a button. It has a label, and an `available` function that tells if it can run now | `defineOperation()`, `runOperation()` |
| Signal | A message that something occurred: a model loaded, a save done | `on()` |
| Shell | The optional GUI: a ribbon and panels | `createShell()` |
| Plugin | Operations, panels and ribbon buttons that you add to the shell | `definePlugin()` |
| Error | Each function throws a `BonsaiError`. Its `code` tells the cause, such as `NOT_FOUND` | `isBonsaiError()` |

## Data and signals

Read a value from the context. Watch it with `subscribe`:

<!-- example: concepts/data -->
```ts
import { createContext, isDirty, markSaved, same, subscribe, update } from '@aeco-dev/bonsaiweb';

const context = createContext();

// subscribe calls the function when the value that the selector gives changes
const names: string[] = [];
const stop = subscribe( context, ( data ) => data.federation.name, ( name ) => names.push( name ) );

// update changes the data in one call
update( context, ( draft ) => {

	draft.federation.name = 'Site A';

} );
console.log( names );                                  // [ 'Site A' ]
console.log( isDirty( context ) );                     // true: there are changes after the last save
markSaved( context );                                  // a page that opens a start model marks it saved
console.log( isDirty( context ) );                     // false

// a selector can give an array: same compares it item by item
console.log( same( [ 'a', 'b' ], [ 'a', 'b' ] ) );     // true

stop();   // stop watching
```

A signal is only for an occurrence. Use `on` for it:

<!-- example: concepts/signals -->
```ts
import { createContext, createEngine, loadModel, on } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

// a signal tells that something occurred; on returns a function that stops it
const drawn: string[] = [];
const stop = on( context, 'modelLoaded', ( { modelId } ) => drawn.push( modelId ) );

await loadModel( context, '/model.ifc' );
console.log( drawn );   // the id of the model
stop();
```

## The functions for each task

Each sample is a complete file. A test runs it with a small IFC model. The [reference](reference/README.md) gives the arguments of each function.

### Models

| Task | Functions |
| --- | --- |
| Open an `.ifc`, `.ifcview`, `.ifcfed` or `.zip` | `loadModel` |
| Add an empty model | `newModel` |
| Rename, remove, hide a model | `renameModel`, `removeModel`, `setModelHidden` |
| Move and turn a model | `setModelTransform` |
| Groups of models | `addGroup`, `removeGroup`, `setModelGroup`, `setGroupHidden` |
| Export a model as `.ifc`, `.ifcview` or `.zip` | `exportModel` |
| Set the length unit and the false origin | `setUnits`, `setGeoreference` |
| List the models | `listModels`, `describeContext` |
| Remove all models | `clearContext` |

<!-- example: concepts/models -->
```ts
import {
	addGroup, clearContext, createContext, createEngine, describeContext, exportModel, listModels, loadModel, newModel,
	removeGroup, removeModel, renameModel, setGeoreference, setGroupHidden, setModelGroup, setModelHidden, setModelTransform, setUnits,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

const { modelIds } = await loadModel( context, '/model.ifc' );   // also .ifcview, .ifcfed and .zip
const modelId = modelIds[ 0 ]!;
const empty = await newModel( context );                          // an empty IFC model

renameModel( context, modelId, 'Architecture' );
await setModelTransform( context, modelId, { a: [ 0, 0, 0 ], b: [ 10, 0, 0 ] } );   // move it 10 m along X; null puts it back
await setModelHidden( context, empty.modelId );                   // hide it; false shows it again

// groups of models
const group = addGroup( context, 'Building A' );
setModelGroup( context, modelId, group );
await setGroupHidden( context, group, true );                     // hide all models of the group

// the federation
await setUnits( context, { name: 'METRE', prefix: 'MILLI' } );                // the length unit
await setGeoreference( context, { xyz: [ 1000, 2000, 0 ], rzDeg: 30 } );      // the false origin, and its turn about Z

console.log( listModels( context ) );              // name, visible, live, edited of each model
console.log( await describeContext( context ) );   // the context as plain data

const ifc = await exportModel( context, modelId, 'ifc' );   // a File, with each edit; also 'view' and 'zip'
console.log( ifc.name, ifc.size );

removeGroup( context, group );
await removeModel( context, empty.modelId );
clearContext( context );                           // remove all models
```

`loadModel` does four steps: get the file, make the geometry, add the model, draw it. Do the steps yourself to show the progress:

| Task | Functions |
| --- | --- |
| Get a file from a URL | `fetchFile` |
| Load an `.ifc` or an `.ifcview` into the engine | `loadIfc`, `loadView` |
| Add a loaded model to the context | `addModel` |
| Wait for the viewer, remove the viewer | `whenSettled`, `destroyEngine` |

<!-- example: concepts/engine -->
```ts
import { addModel, createContext, createEngine, destroyEngine, exportModel, fetchFile, loadIfc, loadView, whenSettled } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// loadModel does these steps. Do them yourself to show the progress, or to load before a context takes the model
const file = await fetchFile( '/model.ifc' );
const loaded = await loadIfc( engine, file, { onProgress: ( ratio ) => console.log( Math.round( ratio * 100 ), '%' ) } );
const modelId = addModel( context, loaded );

// an .ifcview draws at once: it has the geometry
const view = await exportModel( context, modelId, 'view' );
addModel( context, await loadView( engine, view ) );

await whenSettled( engine );   // the viewer has drawn all
console.log( context.models.length, 'models' );
destroyEngine( engine );       // remove the viewer from the page
```

### Elements

| Task | Functions |
| --- | --- |
| Select | `select`, `selectAll`, `selectByClass` |
| Set the active element | `setActive`, `reveal` |
| Hide and show | `setHidden`, `showAll`, `hideAll`, `isolate` |
| Colour | `setColor`, `clearStyle` |
| List the elements | `listObjects` |

<!-- example: concepts/elements -->
```ts
import {
	clearStyle, createContext, createEngine, hideAll, isolate, listObjects, loadModel,
	reveal, select, selectAll, selectByClass, setActive, setColor, setHidden, showAll,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

const objects = await listObjects( context );   // the GlobalId, name, class and model of each element
const walls = objects.filter( ( row ) => row.type === 'IfcWall' ).map( ( row ) => row.guid );

// select
select( context, walls );                       // replace the selection; [] clears it
select( context, walls[ 0 ]!, 'remove' );       // 'add' and 'remove' change it
await selectAll( context );                     // false clears the selection
const doors = await selectByClass( context, 'IfcDoor' );
console.log( doors.matched, 'doors' );

// the active element: the one that the Properties panel shows
await setActive( context, { guid: walls[ 0 ]! } );
await reveal( context, walls[ 1 ]! );           // show it, select it, and move the camera to it

// a function with no ids acts on the selection
await setColor( context, '#40a0d0', walls );
await setHidden( context, walls );              // false shows them
await isolate( context, walls );                // hide all other elements
await hideAll( context );
await showAll( context );
await clearStyle( context );                    // remove all colours
console.log( ( await listObjects( context, { hidden: true } ) ).length, 'elements are hidden' );
```

### IFC data

| Task | Functions |
| --- | --- |
| Open and close the live file | `openLiveFile`, `closeLiveFile` |
| Get a file or an entity | `liveFile`, `findEntity` |
| Read an element | `displayName`, `className`, `summarizeElement`, `describeElement`, `attributesOf`, `psetsOf`, `psetValues` |
| Edit a property set | `step` with `editPset` ([Getting started](getting-started.md), step 6) |
| The spatial structure | `spatialTree`, `spatialElements`, `storeyOf`, `isSpatial`, `assemblyTree` |
| The file | `summarizeFile`, `georefOf`, `projectLengthToMeters`, `blankIfc` |
| Open IFC bytes with no context | `openIfc` ([Scripts with no viewer](guides/headless.md)) |

<!-- example: concepts/ifc -->
```ts
import {
	assemblyTree, attributesOf, blankIfc, className, closeLiveFile, createContext, createEngine, describeElement, displayName,
	findEntity, georefOf, isSpatial, liveFile, loadModel, openLiveFile, projectLengthToMeters, psetsOf, psetValues,
	spatialElements, spatialTree, storeyOf, summarizeElement, summarizeFile,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
const { modelIds } = await loadModel( context, '/model.ifc' );
const modelId = modelIds[ 0 ]!;

await openLiveFile( context, modelId );          // load the IFC data of the model
const file = liveFile( context, modelId )!;      // the IfcOpenShell file
const wall = file.byType( 'IfcWall' )[ 0 ]!;
const guid = wall.get( 'GlobalId' ) as string;

// one element
console.log( findEntity( context, guid ) );      // the model, the file and the entity of a GlobalId
console.log( await displayName( wall ), await className( wall ) );
console.log( await summarizeElement( wall ) );   // a short summary
console.log( await describeElement( wall ) );    // attributes and property sets, for a panel
console.log( await attributesOf( wall ) );       // each attribute as a row
console.log( await psetsOf( wall ) );            // the property sets as text, with those of its type
console.log( await psetValues( wall ) );         // the property sets, with their values

// the spatial structure
console.log( await spatialTree( file ) );        // project, site, building, storeys, spaces
const storey = ( await storeyOf( wall ) )!;
const contents = await spatialElements( file, storey.id() );   // the elements in the storey
console.log( await isSpatial( storey ), contents );          // true, [ ... ]
console.log( await assemblyTree( file ) );       // the elements made of parts

// the file
console.log( await summarizeFile( file ) );      // the schema, the project and the counts of each class
console.log( await georefOf( file ) );           // the map conversion, in metres
console.log( await summarizeFile( await blankIfc( 'New project' ) ) );   // an empty IFC file

const meters = await projectLengthToMeters( file );
closeLiveFile( context, modelId );               // free the memory; the edits stay in the context
```

### The view

| Task | Functions |
| --- | --- |
| The camera | `fitAll`, `fitSelection`, `lookFrom`, `getCamera`, `setCamera` |
| Saved views | `saveViewpoint`, `restoreViewpoint`, `removeViewpoint`, `setHomeViewpoint` |
| Section planes | `setClipping` |
| Shading, background, grid | `setShading`, `setBackground`, `setOverlay` |
| An image of the view | `snapshot`, `SNAPSHOT_SIZES`, `download` |
| Mouse and snapshot settings | `setPreferences` |

<!-- example: concepts/view -->
```ts
import {
	createContext, createEngine, download, fitAll, fitSelection, getCamera, loadModel, lookFrom, removeViewpoint, restoreViewpoint,
	saveViewpoint, selectByClass, setBackground, setCamera, setClipping, setHomeViewpoint, setOverlay, setPreferences, setShading,
	snapshot, SNAPSHOT_SIZES,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

// the camera
fitAll( context );
await selectByClass( context, 'IfcDoor' );
fitSelection( context );
lookFrom( context, 'TOP' );                       // also FRONT, BACK, LEFT, RIGHT, BOTTOM
const camera = getCamera( context );              // target, distance, yaw, pitch
setCamera( context, { distance: camera.distance * 2, ortho: true } );   // only the keys given change

// saved views
const view = saveViewpoint( context, 'Plan' );
setHomeViewpoint( context );                      // the context opens with this camera
restoreViewpoint( context, view.id );
removeViewpoint( context, view.id );

// the display
setClipping( context, { enabled: true } );        // the section tool
setClipping( context, { enabled: false, planes: [] } );
await setShading( context, { mode: 'technical' } );   // also shaded, shadedEdges, clay, xray
await setBackground( context, { background: '#202830' } );
setOverlay( context, { grid: true, originAxes: true } );

// an image of the view
setPreferences( context, { navPreset: 'revit', snapshot: { size: 'hd' } } );   // the mouse, and the size of a snapshot
console.log( Object.keys( SNAPSHOT_SIZES ) );     // the sizes: viewport, hd, ...
const image = await snapshot( context );          // a PNG
download( image, 'view.png' );
```

Measure a length:

| Task | Functions |
| --- | --- |
| What a click does | `setPointer`, `pointerOf` |
| The points | `addMeasurePoint`, `undoMeasurePoint`, `clearMeasure` |
| The result | `measureReadout` |

<!-- example: concepts/measure -->
```ts
import { addMeasurePoint, clearMeasure, createContext, createEngine, loadModel, measureReadout, pointerOf, setPointer, undoMeasurePoint } from '@aeco-dev/bonsaiweb';

const viewer = document.getElementById( 'viewer' )!;
const context = createContext( await createEngine( viewer, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.length' );   // also 'measure.volume', 'fly' and 'select'
console.log( pointerOf( context ) );        // measure.length

// with no shell, the page gives each click to the measure
viewer.addEventListener( 'click', async ( event ) => {

	const box = viewer.getBoundingClientRect();
	const readout = await addMeasurePoint( context, { x: event.clientX - box.left, y: event.clientY - box.top } );
	console.log( readout.lines );            // the result as text

} );
document.addEventListener( 'keydown', ( event ) => {

	if ( event.key === 'Backspace' ) undoMeasurePoint( context );   // remove the last point
	if ( event.key === 'Escape' ) clearMeasure( context );          // remove all points

} );
```

### Undo

| Task | Functions |
| --- | --- |
| Start and stop the undo | `attachUndo` |
| Undo and redo | `undo`, `redo` |
| Make one undo step of many changes | `step` |
| Undo a change that is not in the context | `addUndo` |
| Remove the history | `clearUndo` |

<!-- example: concepts/undo -->
```ts
import { addUndo, attachUndo, clearUndo, createContext, redo, step, undo, undoHistory, update } from '@aeco-dev/bonsaiweb';

const context = createContext();
const detach = attachUndo( context, { limit: 100 } );   // each change of the context is one undo step

const rename = ( name: string ) => update( context, ( draft ) => {

	draft.federation.name = name;

} );

rename( 'A' );
undo( context );   // the old name
redo( context );   // A

// a step makes one undo step of all its changes
await step( context, 'Rename twice', () => {

	rename( 'B' );
	rename( 'C' );

} );
undo( context );   // A
const { redos } = undoHistory( context );   // the labels of the steps: redos is [ 'Rename twice' ]

// a change that is not in the context: in a step, give its undo and redo
let count = 0;
await step( context, 'Count', () => {

	count += 1;
	addUndo( context, { undo: () => void ( count -= 1 ), redo: () => void ( count += 1 ) } );

} );
undo( context );   // count is 0

clearUndo( context );   // remove the history, as an open does
detach();               // stop the undo
```

### Operations and errors

An operation is a function that a button can run. It has a label, and a test that tells if it can run now.

| Task | Functions |
| --- | --- |
| Make an operation | `defineOperation`, `needsEngine`, `needsViewer` |
| Run it with its test | `runOperation` |
| Errors | `bonsaiError`, `isBonsaiError`, `ERROR_CODES` |

<!-- example: concepts/operations -->
```ts
import { bonsaiError, createContext, createEngine, defineOperation, ERROR_CODES, isBonsaiError, needsEngine, needsViewer, runOperation, update } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

// an operation: a function with a label, and a test that tells if it can run now
const renameFederation = defineOperation( {
	id: 'renameFederation',
	label: 'Rename Federation',             // the button text, and the name of the undo step
	undoable: true,
	available: needsEngine,                 // true, or the reason; needsViewer also needs the viewer
	run: ( context: Context, name: string ) => {

		if ( ! name ) throw bonsaiError( 'INVALID_ARGUMENT', 'give a name' );
		update( context, ( draft ) => {

			draft.federation.name = name;

		} );

	},
} );

// with no engine, the operation cannot run
const empty = createContext();
try {

	await runOperation( empty, renameFederation, 'Site A' );

} catch ( error ) {

	if ( isBonsaiError( error ) ) console.log( error.code, error.message );   // NOT_ALLOWED the context has no engine

}

// a headless engine is sufficient
const context = createContext( await createEngine( null ) );
await runOperation( context, renameFederation, 'Site A' );
console.log( context.federation.name );   // Site A
console.log( needsViewer( context ) );    // the viewer is not ready
console.log( ERROR_CODES );               // the codes of a BonsaiError
```

### Save, open, the shell

| Task | Functions | Guide |
| --- | --- | --- |
| Save and open | `writeContext`, `saveContextZip`, `openContext`, `pickFile`, `fileSystemStorage`, `downloadStorage`, `opfsStorage` | [Save and open](guides/save-and-open.md) |
| Autosave, and keep the geometry | `autosave`, `opfsViewCache` | [Save and open](guides/save-and-open.md) |
| The GUI | `createShell`, `showContext`, `destroyShell`, `defaultRibbon`, `BUILT_IN_PANELS`, `setWorkMode`, `togglePanel`, `panelVisible`, `requestPanel`, `runAction` | [Build an app with the shell](guides/shell.md) |
| Plugins | `definePlugin`, `definePanel`, `pluginData`, `setPluginData` | [Write a plugin](guides/plugins.md) |
