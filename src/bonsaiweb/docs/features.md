<!-- This file was generated with the assistance of an AI coding tool. -->

# Features

What Bonsai Web does, the functions and operations for each feature, and where the result is kept. **.ifcfed** is the federation file: the desktop BonsaiViewer reads and writes it too. **.bonsaiweb.json** is the second file of a project, beside the `.ifcfed`. **Not saved** is `project.current`: true now, gone after a reload.

## Models and the federation

| Feature | Functions | Operations | Kept in |
| --- | --- | --- | --- |
| Open an IFC, an `.ifcview`, an `.ifcfed` or a project zip | `loadModel`, `loadIfc` + `addModel`, `loadView`, `openProject` | `modelLoad`, `projectOpen` | .ifcfed (the model list) |
| A new empty model | `newModel` | `modelNew` | .ifcfed |
| Rename, remove, hide a model | `renameModel`, `removeModel`, `setModelHidden` | `modelRename`, `modelRemove`, `modelSetHidden` | .ifcfed |
| Place a model: move and turn it | `setModelTransform` | `modelSetTransform` | .ifcfed |
| Groups of models | `addGroup`, `removeGroup`, `setModelGroup`, `setGroupHidden` | | .ifcfed |
| Export a model as `.ifc`, `.ifcview` or both | `exportModel` | `modelExport` | |
| The length unit and the false origin | `setUnits`, `setGeoreference` | `sceneSetUnits`, `sceneSetGeoreference` | .ifcfed |
| Clear the project | `clearProject` | `projectClear` | |
| What is loaded, in names and counts | `listModels`, `describeProject` | | |

## Elements

| Feature | Functions | Operations | Kept in |
| --- | --- | --- | --- |
| Select by GlobalId, all, or by IFC class | `select`, `selectAll`, `selectByClass` | `objectSelect`, `objectSelectAll`, `objectSelectByClass` | Not saved |
| The active element | `setActive`, `reveal` | `objectSetActive`, `objectReveal` | Not saved |
| Hide, show, isolate | `setHidden`, `showAll`, `hideAll`, `isolate` | `objectSetHidden`, `objectShowAll`, `objectHideAll`, `objectIsolate` | .bonsaiweb.json |
| Colour, and clear the colour | `setColor`, `clearStyle` | `objectSetColor`, `objectClearStyle` | .bonsaiweb.json |
| Describe an element | `describeObject`, `summarizeObject`, `listObjects` | | |

## IFC data

| Feature | Functions | Kept in |
| --- | --- | --- |
| The live ifcopenshell file of a model | `liveFile`, `findEntity` | The `.ifc` of the model |
| Attributes, property sets, quantity sets | `describeElement`, `summarizeElement`, `attributesOf`, `psetsOf`, `psetValues` | |
| Write a property set, with undo | `step` + `editPset` + `markFileEdited` | The `.ifc` of the model |
| The spatial tree and the storey of an element | `spatialTree`, `spatialElements`, `storeyOf`, `isSpatial` | |
| Georeferencing and units of a file | `georefOf`, `projectLengthToMeters` | |
| Open IFC bytes with no project | `openIfc`, `blankIfc`, `summarizeFile`, `className` | |

## The view

| Feature | Functions | Operations | Kept in |
| --- | --- | --- | --- |
| Fit, look from a side, set the camera | `fitAll`, `fitSelection`, `lookFrom`, `setCamera`, `getCamera` | `viewFitAll`, `viewFitSelection`, `viewLookFrom`, `viewSetCamera` | Not saved |
| Saved views and the home view | `saveViewpoint`, `restoreViewpoint`, `removeViewpoint`, `setHomeViewpoint` | `viewpointSave`, `viewpointRestore`, `viewpointRemove`, `viewpointSetHome` | .bonsaiweb.json; the home view in .ifcfed |
| Section planes | `setClipping` | `viewSetClipping` | .bonsaiweb.json |
| Render mode, shading, edges, ambient occlusion | `setShading` | `viewSetShading` | .bonsaiweb.json |
| Background and fog | `setBackground` | `sceneSetBackground` | .bonsaiweb.json |
| Grid, origin axes, selection outline | `setOverlay` | `viewSetOverlay` | Not saved |
| Snapshot | `snapshot` | `viewSnapshot` | |
| Measure a length, the volume of the selection | `setPointer`, `addMeasurePoint`, `undoMeasurePoint`, `clearMeasure`, `measureReadout` | `pointerSet`, `measureAddPoint`, `measureUndoPoint`, `measureClear` | Not saved |
| Mouse preset and snapshot size | `setPreferences` | `preferencesSet` | Not saved |

## Around the project

| Feature | Functions | Kept in |
| --- | --- | --- |
| Undo and redo, including IFC edits | `attachUndo`, `step`, `undo`, `redo`, `addUndo` | Not saved |
| Save to a file, a download, or the browser's private storage | `writeProject`, `saveProjectZip`, `fileSystemStorage`, `downloadStorage`, `opfsStorage` | |
| Autosave and recovery | `autosave`, `opfsStorage` | The browser's private storage |
| Cache the `.ifcview` of each IFC | `opfsViewCache` | The browser's private storage |
| Plugin data | `pluginSaved`, `setPluginSaved`, `pluginCurrent`, `setPluginCurrent` | .bonsaiweb.json; current data not saved |
| The shell: ribbon, docked panels, drops, keyboard | `createShell`, `showProject`, `BUILT_IN_PANELS` | |
| Tests with no browser | `createTestProject`, `addTestModel` | |
