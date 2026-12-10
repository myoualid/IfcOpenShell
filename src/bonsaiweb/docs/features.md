<!-- This file was generated with the assistance of an AI coding tool. -->

# Features

What Bonsai Web does, the functions for each feature, and where the result is kept. A function that changes the context for a user is also an operation: a button or a plugin can run it. **.ifcfed** is the federation file: the desktop BonsaiViewer reads and writes it too. **.bonsaiweb.json** is the second file of a context, beside the `.ifcfed`: the rest of the context but the page facts. **Not saved** is what is not in the context.

## Models and the federation

| Feature | Functions | Kept in |
| --- | --- | --- |
| Open an IFC, an `.ifcview`, an `.ifcfed` or a context zip | `loadModel`, `loadIfc` + `addModel`, `loadView`, `openContext` | .ifcfed (the model list) |
| A new empty model | `newModel` | .ifcfed |
| Rename, remove, hide a model | `renameModel`, `removeModel`, `setModelHidden` | .ifcfed |
| Place a model: move and turn it | `setModelTransform` | .ifcfed |
| Groups of models | `addGroup`, `removeGroup`, `setModelGroup`, `setGroupHidden` | .ifcfed |
| Export a model as `.ifc`, `.ifcview` or both | `exportModel` | |
| The length unit and the false origin | `setUnits`, `setGeoreference` | .ifcfed |
| Clear the context | `clearContext` | |
| What is loaded, in names and counts | `listModels`, `describeContext` | |

## Elements

| Feature | Functions | Kept in |
| --- | --- | --- |
| Select by GlobalId, all, or by IFC class | `select`, `selectAll`, `selectByClass` | .bonsaiweb.json |
| The active element | `setActive`, `reveal` | .bonsaiweb.json |
| Hide, show, isolate | `setHidden`, `showAll`, `hideAll`, `isolate` | .bonsaiweb.json |
| Colour, and clear the colour | `setColor`, `clearStyle` | .bonsaiweb.json |
| List the elements | `listObjects` | |

## IFC data

| Feature | Functions | Kept in |
| --- | --- | --- |
| The live ifcopenshell file of a model: open, close, read | `openLiveFile`, `closeLiveFile`, `liveFile`, `findEntity` | The `.ifc` of the model |
| Attributes, property sets, quantity sets | `describeElement`, `summarizeElement`, `attributesOf`, `psetsOf`, `psetValues` | |
| Write a property set, with undo | `step` + `editPset` | The `.ifc` of the model |
| The spatial tree and the storey of an element | `spatialTree`, `spatialElements`, `storeyOf`, `isSpatial` | |
| Georeferencing and units of a file | `georefOf`, `projectLengthToMeters` | |
| Open IFC bytes with no context | `openIfc`, `blankIfc`, `summarizeFile`, `className` | |

## The view

| Feature | Functions | Kept in |
| --- | --- | --- |
| Fit, look from a side, set the camera | `fitAll`, `fitSelection`, `lookFrom`, `setCamera`, `getCamera` | Not saved |
| Saved views and the home view | `saveViewpoint`, `restoreViewpoint`, `removeViewpoint`, `setHomeViewpoint` | .bonsaiweb.json; the home view in .ifcfed |
| Section planes | `setClipping` | .bonsaiweb.json |
| Render mode, shading, edges, ambient occlusion | `setShading` | .bonsaiweb.json |
| Background and fog | `setBackground` | .bonsaiweb.json |
| Grid, origin axes, selection outline | `setOverlay` | .bonsaiweb.json |
| Snapshot | `snapshot` | |
| Measure a length, the volume of the selection | `setPointer`, `addMeasurePoint`, `undoMeasurePoint`, `clearMeasure`, `measureReadout` | .bonsaiweb.json |
| Mouse preset and snapshot size | `setPreferences` | .bonsaiweb.json |

## Around the context

| Feature | Functions | Kept in |
| --- | --- | --- |
| Undo and redo, including IFC edits | `attachUndo`, `step`, `undo`, `redo`, `addUndo` | Not saved |
| Save to a file, a download, or the browser's private storage | `writeContext`, `saveContextZip`, `fileSystemStorage`, `downloadStorage`, `opfsStorage` | |
| Autosave and recovery | `autosave`, `opfsStorage` | The browser's private storage |
| Cache the `.ifcview` of each IFC | `opfsViewCache` | The browser's private storage |
| Plugin data | `pluginData`, `setPluginData` | .bonsaiweb.json |
| The shell: ribbon, docked panels, drops, keyboard | `createShell`, `showContext`, `BUILT_IN_PANELS` | |
