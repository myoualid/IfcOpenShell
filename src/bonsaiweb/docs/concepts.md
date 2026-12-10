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
| Operation | A function that a user can start from a button. It has a label and a test: can it run now? | `defineOperation()`, `runOperation()` |
| Signal | A message that something occurred: a model loaded, a save done | `on()` |
| Shell | The optional GUI: a ribbon and panels | `createShell()` |
| Plugin | Operations, panels and ribbon buttons that you add to the shell | `definePlugin()` |
| Error | Each function throws a `BonsaiError`. Its `code` tells the cause, such as `NOT_FOUND` | `isBonsaiError()` |

## Data and signals

Read a value from the context. Watch it with `subscribe`:

```ts
import { createContext, subscribe } from '@aeco-dev/bonsaiweb';

const context = createContext();
const stop = subscribe( context, ( data ) => data.selection, ( guids ) => console.log( guids.length, 'selected' ) );
stop();   // stop watching
```

A signal is only for an occurrence. Use `on` for it:

```ts
import { createContext, on } from '@aeco-dev/bonsaiweb';

const context = createContext();
on( context, 'modelLoaded', ( { modelId } ) => console.log( 'drawn:', modelId ) );
```

## The functions for each task

The [reference](reference/README.md) gives the arguments of each function.

### Models

| Task | Functions |
| --- | --- |
| Open an `.ifc`, `.ifcview`, `.ifcfed` or `.zip` | `loadModel` |
| Add an empty model | `newModel` |
| Rename, remove, hide a model | `renameModel`, `removeModel`, `setModelHidden` |
| Move and turn a model | `setModelTransform` |
| Groups of models | `addGroup`, `removeGroup`, `setModelGroup`, `setGroupHidden` |
| Export a model as `.ifc` or `.ifcview` | `exportModel` |
| Set the length unit and the false origin | `setUnits`, `setGeoreference` |
| List the models | `listModels`, `describeContext` |
| Remove all models | `clearContext` |

### Elements

| Task | Functions |
| --- | --- |
| Select | `select`, `selectAll`, `selectByClass` |
| Set the active element | `setActive`, `reveal` |
| Hide and show | `setHidden`, `showAll`, `hideAll`, `isolate` |
| Colour | `setColor`, `clearStyle` |
| List the elements | `listObjects` |

### IFC data

| Task | Functions |
| --- | --- |
| Open and close the live file | `openLiveFile`, `closeLiveFile` |
| Get a file or an entity | `liveFile`, `findEntity` |
| Read attributes and property sets | `describeElement`, `summarizeElement`, `attributesOf`, `psetsOf`, `psetValues` |
| Edit a property set | `step` with `editPset` |
| The spatial tree | `spatialTree`, `spatialElements`, `storeyOf`, `isSpatial` |
| Georeference and units | `georefOf`, `projectLengthToMeters` |
| Open IFC bytes with no context | `openIfc`, `blankIfc`, `summarizeFile`, `className` |

### The view

| Task | Functions |
| --- | --- |
| The camera | `fitAll`, `fitSelection`, `lookFrom`, `getCamera`, `setCamera` |
| Saved views | `saveViewpoint`, `restoreViewpoint`, `removeViewpoint`, `setHomeViewpoint` |
| Section planes | `setClipping` |
| Shading, edges, background, grid | `setShading`, `setBackground`, `setOverlay` |
| An image of the view | `snapshot` |
| Measure | `setPointer`, `addMeasurePoint`, `undoMeasurePoint`, `clearMeasure`, `measureReadout` |
| Mouse and snapshot settings | `setPreferences` |

### Undo, save, plugins

| Task | Functions |
| --- | --- |
| Undo and redo | `attachUndo`, `step`, `undo`, `redo` |
| Save and open | `writeContext`, `saveContextZip`, `openContext`, `fileSystemStorage`, `downloadStorage`, `opfsStorage` |
| Autosave | `autosave` |
| Keep the geometry for the next open | `opfsViewCache` |
| Data of a plugin | `pluginData`, `setPluginData` |
| The GUI | `createShell`, `showContext` |
