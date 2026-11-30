# Command and event reference

Written by `npm run docs` from the code. Do not edit it by hand: change the `description` and `params` of a command, or the event list (`src/core/events.js`, a plugin's `events`), and run it again.

`bonsai.commands.describe()` gives the same list as data, and `bonsai.commands.tools()` gives it as tools for an agent (JSON Schema). Run one with `bonsai.run( id, { …named arguments } )`.

## Built-in modules

### Project (`project`)

Load, create, save and clear models, and the list of loaded models.

#### `project.addBlankModel`

New Model (action). Add an empty IFC4 model (project, site, building, storey) to the project.

#### `project.benchmark`

Benchmark IFC (action). Convert a model and time each phase. Returns the report.

| Argument | Type | |
| --- | --- | --- |
| `input` | file | a File, a URL, or IFC bytes |
| `options` (optional) | object { kernel, thread, numThreads, filename, keepSidecar, settings } | Conversion options. |

#### `project.clear`

New Project (action). Remove every model and start an empty, untitled project. Forgets the undo history.

#### `project.describe`

Describe Project (query). What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.

#### `project.exportModel`

Export Model (action). One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

| Argument | Type | |
| --- | --- | --- |
| `sourceId` | number | the model id, as project.listModels gives it |
| `format` | one of `ifc`, `view`, `zip` | which file |

#### `project.listModels`

List Models (query). The loaded models: { sourceId, modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open.

#### `project.load`

Load Model (action). Load a model or a project from a File or a URL: .ifc, .ifcview, .glb, .gltf, .ifcfed or .zip. A model is added to the scene; a project replaces it. Resolves when it is drawn.

| Argument | Type | |
| --- | --- | --- |
| `source` | file | a File, or a URL string |
| `options` (optional) | object { kernel, thread, delivery } | Geometry overrides for this load. The defaults come from Settings. |

#### `project.loadSample`

Load Sample (action). Load the sample model, a small house with a window and a wall.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object { kernel, thread, delivery } | Geometry overrides for this load. The defaults come from Settings. |

#### `project.loadUrl`

Load From URL (action). Load a model or a project zip from a URL and add it to the scene.

| Argument | Type | |
| --- | --- | --- |
| `url` | string | an http(s) URL, or a path the page can fetch |
| `options` (optional) | object { kernel, thread, delivery } | Geometry overrides for this load. The defaults come from Settings. |

#### `project.openBag`

Open Project Files (action). Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene.

| Argument | Type | |
| --- | --- | --- |
| `entries` | file | the files, as [ { path, bytes } ] |
| `label` (optional) | string | the project name |
| `options` (optional) | object { kernel, thread, delivery } | Geometry overrides for this load. The defaults come from Settings. |

#### `project.save`

Save Project (action). Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }.

#### `project.setModelVisible`

Set Model Visible (action, undoable). Show or hide one whole model, and remember it in the project.

| Argument | Type | |
| --- | --- | --- |
| `sourceId` | number | the model id, as project.listModels gives it |
| `visible` | boolean | true shows the model, false hides it |

#### `view.remove`

Remove View (action, undoable). Forget a named view.

| Argument | Type | |
| --- | --- | --- |
| `id` | string | the view id |

#### `view.restore`

Restore View (action). Move the camera to a named view, or to the home view with "home".

| Argument | Type | |
| --- | --- | --- |
| `id` | string | a view id, or home |

#### `view.save`

Save View (action, undoable). Remember the camera as a named view in the project. Returns the view.

| Argument | Type | |
| --- | --- | --- |
| `name` (optional) | string | the view name |

#### `view.setHome`

Set Home View (action, undoable). Make the camera the home view of the project, the one it opens with.

### Viewer (`viewer`)

Camera, navigation, selection, visibility, colour, section, measure, render settings and the scene.

#### `scene.clearModelTransform`

Clear Model Transform (action, undoable). Put one model back where its file puts it.

| Argument | Type | |
| --- | --- | --- |
| `sourceId` | number | the model id, as bonsai.models gives it |

#### `scene.setBackground`

Set Background (action, undoable). Set the viewport background colour.

| Argument | Type | |
| --- | --- | --- |
| `color` | color | #rrggbb |

#### `scene.setFalseOrigin`

Set False Origin (action, undoable). Move the false origin that large coordinates are drawn relative to.

| Argument | Type | |
| --- | --- | --- |
| `origin` | object { xyz, rzDeg } | The new false origin. |

#### `scene.setFederationUnit`

Set Federation Unit (action, undoable). Set the length unit of the federation.

| Argument | Type | |
| --- | --- | --- |
| `unit` | object { name, prefix } | The IFC length unit. |

#### `scene.setFog`

Set Fog (action, undoable). Change fog settings. Only the keys given change. Returns the fog now.

| Argument | Type | |
| --- | --- | --- |
| `options` | object { enabled, mode, near, far, density } | The fog keys to change. |

#### `scene.setModelTransform`

Set Model Transform (action, undoable). Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b.

| Argument | Type | |
| --- | --- | --- |
| `sourceId` | number | the model id, as bonsai.models gives it |
| `transform` | object { aFrame, a, b, rotationDeg, pivot } | The placement of the model. null puts it back where its file puts it. |

#### `scene.toggleFog`

Toggle Fog (action, undoable). Turn fog on or off.

| Argument | Type | |
| --- | --- | --- |
| `on` (optional) | boolean | true or false. Leave out to flip the current value. |

#### `viewer.addMeasurePoint`

Measure Click (action). Add a measure point where the user clicked on the canvas (length and area modes).

| Argument | Type | |
| --- | --- | --- |
| `click` | object { x, y, alt } | A click in canvas pixels. |

#### `viewer.addToSelection`

Add To Selection (action). Add these objects to the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` | ids | objectIds, or GlobalIds |

#### `viewer.clearColors`

Clear Colors (action, undoable). Remove every colour set with viewer.setColor.

#### `viewer.clearMeasure`

Clear Measure (action). Remove every measure point.

#### `viewer.clearSection`

Clear Section Cuts (action). Remove every section cut.

#### `viewer.clearSelection`

Clear Selection (action). Deselect everything.

#### `viewer.frameSelection`

Frame Selection (action). Move the camera to fit the selection.

#### `viewer.getCamera`

Get Camera (query). The camera now: { target, distance, yaw, pitch, eye, ortho }.

#### `viewer.hideAll`

Hide All (action, undoable). Hide every object.

#### `viewer.isolate`

Isolate (action, undoable). Hide everything except these objects. Without ids, the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds |

#### `viewer.listHidden`

List Hidden (query). The objectIds that are hidden now. Empty until a model is drawn.

#### `viewer.listObjects`

List Objects (query). Every object in the viewer: { objectId, guid, name, type, sourceId }. Empty until a model is drawn.

#### `viewer.measure`

Measure (action). Start measuring, or stop when the mode is already on. Returns the measure state.

| Argument | Type | |
| --- | --- | --- |
| `mode` | one of `length`, `area`, `volume` | what to measure |

#### `viewer.pick`

Pick Object (action). Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection.

| Argument | Type | |
| --- | --- | --- |
| `pick` | object { objectId, guid, sourceId, type, name } | objectId, or guid with sourceId. The viewer fills in the name and class when it can. |

#### `viewer.removeFromSelection`

Remove From Selection (action). Take these objects out of the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` | ids | objectIds, or GlobalIds |

#### `viewer.select`

Select (action). Replace the selection with these objects. An empty list clears it.

| Argument | Type | |
| --- | --- | --- |
| `ids` | ids | objectIds, or GlobalIds |

#### `viewer.selectByClass`

Select By Class (action). Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }.

| Argument | Type | |
| --- | --- | --- |
| `ifcClass` | string | IfcWindow, or Window |

#### `viewer.selectGlobalId`

Select GlobalId (action). Show, select and frame the element with this IFC GlobalId.

| Argument | Type | |
| --- | --- | --- |
| `guid` | string | IFC GlobalId |

#### `viewer.setAmbientOcclusion`

Set Ambient Occlusion (action, undoable). Change ambient occlusion settings. Only the keys given change.

| Argument | Type | |
| --- | --- | --- |
| `settings` | object | Partial settings, as viewer.setAmbientOcclusion takes them. |

#### `viewer.setCamera`

Set Camera (action). Move the camera. Fields left out keep their value. viewer.getCamera gives the current one.

| Argument | Type | |
| --- | --- | --- |
| `camera` | object { target, distance, yaw, pitch, ortho } | A camera state. |

#### `viewer.setColor`

Set Color (action, undoable). Paint objects with one colour, and remember it in the project. viewer.clearColors removes every colour.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds. Without them, the selection. |
| `color` | color | #rrggbb |

#### `viewer.setEdges`

Set Edges (action, undoable). Change feature-line settings. Only the keys given change. { antialias } smooths the lines.

| Argument | Type | |
| --- | --- | --- |
| `settings` | object | Partial settings, as viewer.setEdges takes them. |

#### `viewer.setNavPreset`

Navigation Preset (action). Choose which mouse buttons orbit, pan and select.

| Argument | Type | |
| --- | --- | --- |
| `preset` | one of `blender`, `rhino`, `revit`, `web` | the program whose controls to copy |

#### `viewer.setRenderMode`

Render Mode (action, undoable). Choose how surfaces are drawn.

| Argument | Type | |
| --- | --- | --- |
| `mode` | one of `shaded`, `shadedEdges`, `technical`, `clay`, `xray` | how surfaces are drawn |

#### `viewer.setShading`

Set Shading (action, undoable). Change shading settings. Only the keys given change.

| Argument | Type | |
| --- | --- | --- |
| `settings` | object | Partial settings, as viewer.setShading takes them. |

#### `viewer.setStandardView`

Standard View (action). Look at the models from one side.

| Argument | Type | |
| --- | --- | --- |
| `view` | one of `FRONT`, `BACK`, `LEFT`, `RIGHT`, `TOP`, `BOTTOM` | a side, or its number 0 to 5 |

#### `viewer.setVisible`

Set Visible (action, undoable). Show or hide objects, and remember it in the project. Without ids it acts on the selection.

| Argument | Type | |
| --- | --- | --- |
| `ids` (optional) | ids | objectIds, or GlobalIds |
| `on` | boolean | true shows, false hides |

#### `viewer.showAll`

Show All (action, undoable). Make every object visible again. Models hidden in the project stay hidden.

#### `viewer.snapshot`

Snapshot (action). Render the view offscreen and return the image Blob. Without options, the size and background chosen in Settings apply.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object { width, height, scale, transparent, background, type, quality } | The image to render. |

#### `viewer.toggleAxes`

Toggle Axes (action). Show or hide the axes at the origin.

| Argument | Type | |
| --- | --- | --- |
| `on` (optional) | boolean | true or false. Leave out to flip the current value. |

#### `viewer.toggleFly`

Toggle Fly (action). Turn fly navigation on or off.

#### `viewer.toggleGrid`

Toggle Grid (action). Show or hide the ground grid.

| Argument | Type | |
| --- | --- | --- |
| `on` (optional) | boolean | true or false. Leave out to flip the current value. |

#### `viewer.toggleProjection`

Toggle Orthographic (action). Switch the camera between perspective and orthographic.

#### `viewer.toggleSection`

Toggle Section (action). Turn the section tool on or off.

#### `viewer.toggleSelectionOutline`

Toggle Selection Outline (action). Show or hide the outline around selected objects.

| Argument | Type | |
| --- | --- | --- |
| `on` (optional) | boolean | true or false. Leave out to flip the current value. |

#### `viewer.toggleXray`

Toggle X-ray (action). Turn x-ray display on or off.

#### `viewer.undoMeasurePoint`

Undo Measure Point (action). Remove the last measure point.

#### `viewer.viewAll`

View All (action). Move the camera to fit every model.

### Properties (`properties`)

Attributes, property sets and quantity sets of the active element.

#### `element.describe`

Describe Element (query). Attributes, type, storey, property sets and quantity sets of one element. Without a pick it describes nothing.

| Argument | Type | |
| --- | --- | --- |
| `pick` (optional) | object { objectId, guid, sourceId } | A pick, as bonsai.state.get().session.active gives it. |

#### `element.summarize`

Summarize Element (query). One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. element.describe gives the values.

| Argument | Type | |
| --- | --- | --- |
| `guid` (optional) | string | IFC GlobalId. Without it, the active element. |

### Spatial hierarchy (`spatial-hierarchy`)

The project, site, building and storey tree of the live IFC file. It has no commands of its own: it uses the viewer commands.

No commands.

### Georeferencing (`georeferencing`)

The survey point and the placement of models in the world.

No commands.

### Settings (`settings`)

Geometry conversion and snapshot settings, and the settings panel.

#### `settings.setGeometry`

Set Geometry (action). Choose how the next models are converted. Models already loaded do not change. Returns the options now in force.

| Argument | Type | |
| --- | --- | --- |
| `options` | object { kernel, thread, delivery } | The conversion keys to change. |

#### `settings.setSnapshot`

Snapshot Settings (action). Choose the size and background that viewer.snapshot uses when it is called without options.

| Argument | Type | |
| --- | --- | --- |
| `size` | one of `viewport`, `viewport2x`, `hd`, `uhd`, `uhd8k` | viewport is the size on screen; the others are in pixels |
| `transparent` (optional) | boolean | true leaves the background clear |

### Terminal (`terminal`)

A JavaScript and command-line terminal against the live session.

#### `terminal.activate`

Activate Terminal (action). Make a terminal session the active one, the one commands run in by default.

| Argument | Type | |
| --- | --- | --- |
| `terminalGuid` | string | a terminal id |

#### `terminal.clear`

Clear Terminal (action). Erase the history of a terminal session.

| Argument | Type | |
| --- | --- | --- |
| `terminalGuid` (optional) | string | a terminal id. Leave out for the active one. |

#### `terminal.close`

Close Terminal (action). Close a terminal session.

| Argument | Type | |
| --- | --- | --- |
| `terminalGuid` (optional) | string | a terminal id. Leave out for the active one. |

#### `terminal.execute`

Execute Terminal Command (action). Run JavaScript, or a command line such as "viewer.toggleGrid on", against the live session. With no terminal it opens one. Returns { success, output }.

| Argument | Type | |
| --- | --- | --- |
| `command` | string | JavaScript, or a command line such as "viewer.toggleGrid on" |
| `terminalGuid` (optional) | string | a terminal id. Leave out for the active one. |

#### `terminal.new`

New Terminal (action). Open a new terminal session and make it the active one. Returns the session.

| Argument | Type | |
| --- | --- | --- |
| `name` (optional) | string | the tab title |

## Plugins

The plugins of this repository (`addons/`). A page lists the ones it wants in `options.plugins`.

### Dropbox (`dropbox`)

Open and save projects in a Dropbox folder, and sync a project folder.

#### `dropbox.beginAuth`

Begin Dropbox Authentication (action). Start the Dropbox sign-in. Returns the URL the user must open.

#### `dropbox.browse`

Browse Dropbox (query). List the files in a Dropbox folder that Bonsai Web can open.

| Argument | Type | |
| --- | --- | --- |
| `path` (optional) | string | a folder path. Empty is the root. |

#### `dropbox.completeAuth`

Complete Dropbox Authentication (action). Finish the Dropbox sign-in with the code that Dropbox gave the user.

| Argument | Type | |
| --- | --- | --- |
| `authCode` (optional) | string | the authorization code |

#### `dropbox.disconnect`

Disconnect Dropbox (action). Sign out of Dropbox and forget the stored token.

#### `dropbox.explore`

Explore Dropbox (query). List a Dropbox folder, for a script. Returns { path, entries }.

| Argument | Type | |
| --- | --- | --- |
| `path` (optional) | string | a folder path. Empty is the root. |

#### `dropbox.openFile`

Open Dropbox File (action). Download a model from Dropbox and load it.

| Argument | Type | |
| --- | --- | --- |
| `path` | string | the Dropbox path of the file |
| `fileName` (optional) | string | the name to show |

#### `dropbox.pullProject`

Reload Project From Dropbox (action). Reload the project from Dropbox if it changed there.

#### `dropbox.refreshStatus`

Refresh Dropbox Status (query). Read the Dropbox connection state: signed in or not, and the sync folder.

#### `dropbox.saveProject`

Save Project to Dropbox (action). Save the loaded models to Dropbox as one project.

#### `dropbox.saveSettings`

Save Dropbox Settings (action). Save the Dropbox app key (client id) that sign-in uses.

| Argument | Type | |
| --- | --- | --- |
| `clientId` (optional) | string | the Dropbox app key; empty uses the one the page ships |

#### `dropbox.saveSyncFolder`

Save Sync Folder (action). Choose the Dropbox folder that Sync reads and writes.

| Argument | Type | |
| --- | --- | --- |
| `syncFolderPath` (optional) | string | a path such as /Projects |

#### `dropbox.sync`

Sync With Dropbox (action). Download the changes in the sync folder and upload the pending ones.

### Profiler (`profiler`)

Frame rate and render statistics.

No commands.

### Planning (`planning`)

Work schedules: a Gantt that edits the schedule, the tasks of the picked element, and progress.

#### `sequence.activate`

Activate Schedule or Task (action). Make a model, work schedule and task the active ones that the other Sequence operators work on. With show, also open the Gantt chart.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.addTask`

Add Task (action). Add a task to a work schedule, or under another task. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.addWorkSchedule`

Add Work Schedule (action). Add a work schedule to the model. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.assignPredecessor`

Assign Predecessor (action). Make a task wait for another one.

| Argument | Type | |
| --- | --- | --- |
| `predecessor` | number | the STEP id of the task that comes first |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.assignProducts`

Assign Selection to Task (action). Assign the products selected in the viewport, or options.guids, to a task as outputs. Returns how many.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.baselineDates`

Baseline Dates (query). A baseline dates by planned task id: options.baseline, else the one the Gantt compares with.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.baselines`

Baselines (query). The baselines of the active work schedule.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.createBaseline`

Create Baseline (action). Freeze the active planned schedule as a baseline named options.name, and compare the schedule with it from now on. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.editPredecessor`

Edit Predecessor Link (action). Change a link between tasks: options.sequenceType and options.lagDays.

| Argument | Type | |
| --- | --- | --- |
| `predecessor` | number | the STEP id of the task that comes first |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.editTask`

Edit Task (action). Change attributes of a task.

| Argument | Type | |
| --- | --- | --- |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.editTaskTime`

Edit Task Time (action). Change the task time of a task: schedule start, finish, duration and the rest. A task without one gets one first.

| Argument | Type | |
| --- | --- | --- |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.editWorkSchedule`

Edit Work Schedule (action). Change attributes of a work schedule.

| Argument | Type | |
| --- | --- | --- |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.productTasks`

Tasks for Selection (query). The tasks that build, use or demolish a product. Without a pick it uses the active object.

| Argument | Type | |
| --- | --- | --- |
| `pick` (optional) | object { objectId, guid, sourceId } | A pick, as bonsai.state.get().session.active gives it. |

#### `sequence.recordProgress`

Record Progress (action). Record the actual start, finish or completion of a task on a day.

| Argument | Type | |
| --- | --- | --- |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.removeTask`

Remove Task (action). Delete a task with its nested tasks.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.removeWorkSchedule`

Remove Work Schedule (action). Delete a work schedule with its tasks.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.schedules`

Work Schedules (query). The work schedules of every loaded model.

#### `sequence.selectedProducts`

Selected Products for Tasks (query). The products selected in the viewport, in the active model: { guid, name, type }.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.selectTask`

Select Task Products (action). Select the products of a task, with those of its nested tasks. With options.isolate, hide everything else.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.taskColumns`

Task Columns (query). The task columns that the Gantt chart may show: the scalar attributes of IfcTask and IfcTaskTime in the schema of the schedule.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.taskDetails`

Task Details (query). One task: its attributes, task time, predecessors and products.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.tasks`

Work Schedule Tasks (query). The tasks of a work schedule, as table rows.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.unassignPredecessor`

Unassign Predecessor (action). Remove the link that makes a task wait for another one.

| Argument | Type | |
| --- | --- | --- |
| `predecessor` | number | the STEP id of the task that comes first |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `sequence.unassignProducts`

Unassign Selection from Task (action). Remove the products selected in the viewport, or options.guids, from a task. Returns how many.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

### Costing (`costing`)

Cost schedules: a cost sheet that prices items, and the cost of the picked element.

#### `cost.activate`

Activate Cost Schedule or Item (action). Make a model, cost schedule and cost item the active ones that the other Cost operators work on. With show, also open the cost sheet.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.addCostItem`

Add Cost Item (action). Add a cost item to a cost schedule, or under another item. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.addCostSchedule`

Add Cost Schedule (action). Add a cost schedule to the model. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.addQuantity`

Add Cost Item Quantity (action). Add a quantity to the active cost item. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.addValue`

Add Cost Value (action). Add a cost value (a price or a formula) to the active cost item. Returns its id.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.assignProducts`

Assign Selection to Cost Item (action). Assign the products selected in the viewport, or options.guids, to the active cost item. Returns how many.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.assignRate`

Assign Cost Rate (action). Copy a rate from the schedule of rates into the active cost item.

| Argument | Type | |
| --- | --- | --- |
| `rate` | number | the STEP id of the rate item |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.checkFormula`

Check Cost Formula (query). Check a cost formula and give its result, without changing the model.

| Argument | Type | |
| --- | --- | --- |
| `formula` (optional) | string | a cost formula |

#### `cost.editCostItem`

Edit Cost Item (action). Change attributes of a cost item.

| Argument | Type | |
| --- | --- | --- |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.editCostSchedule`

Edit Cost Schedule (action). Change attributes of a cost schedule.

| Argument | Type | |
| --- | --- | --- |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.editQuantity`

Edit Cost Item Quantity (action). Change the value of a quantity of the active cost item.

| Argument | Type | |
| --- | --- | --- |
| `quantity` | number | the STEP id of the quantity |
| `value` | number | the new quantity value |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.editValue`

Edit Cost Value (action). Change attributes of a cost value of the active cost item.

| Argument | Type | |
| --- | --- | --- |
| `value` | number | the STEP id of the cost value |
| `attributes` | object | The IFC attributes to set, by name. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.editValueFormula`

Edit Cost Value Formula (action). Set the formula of a cost value of the active cost item.

| Argument | Type | |
| --- | --- | --- |
| `value` | number | the STEP id of the cost value |
| `formula` (optional) | string | a cost formula |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.itemDetails`

Cost Item Details (query). One cost item: its attributes, quantities, values and the products it prices.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.items`

Cost Schedule Items (query). The cost items of a cost schedule, as table rows.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.productItems`

Cost Items for Selection (query). The cost items that price a product. Without a pick it uses the active object.

| Argument | Type | |
| --- | --- | --- |
| `pick` (optional) | object { objectId, guid, sourceId } | A pick, as bonsai.state.get().session.active gives it. |

#### `cost.rateItems`

Schedule of Rates Items (query). The items of the schedules of rates that a cost item can take its rate from.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.removeCostItem`

Remove Cost Item (action). Delete a cost item with its nested items.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.removeCostSchedule`

Remove Cost Schedule (action). Delete a cost schedule with its items.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.removeQuantity`

Remove Cost Item Quantity (action). Delete a quantity of the active cost item.

| Argument | Type | |
| --- | --- | --- |
| `quantity` | number | the STEP id of the quantity |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.removeValue`

Remove Cost Value (action). Delete a cost value of the active cost item.

| Argument | Type | |
| --- | --- | --- |
| `value` | number | the STEP id of the cost value |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.schedules`

Cost Schedules (query). The cost schedules of every loaded model.

#### `cost.selectedProducts`

Selected Products for Cost Items (query). The products selected in the viewport, in the active model: { guid, name, type }.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.selectItem`

Select Cost Item Elements (action). Select the elements a cost item prices, with those of its nested items. With options.isolate, hide everything else.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `cost.unassignProducts`

Unassign Selection from Cost Item (action). Remove the products selected in the viewport, or options.guids, from the active cost item. Returns how many.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

### 4D/5D Review (`review`)

Plays the work schedule and cost schedule on the model: moments, checks, stills and film. Needs the Planning and Costing plugins.

#### `review.capture`

Capture a Review Moment (action). Keep the current date, view and look as a moment, with a thumbnail. Returns { id, label, t }.

| Argument | Type | |
| --- | --- | --- |
| `label` (optional) | string | The name of the moment |

#### `review.exit`

Leave the Review (action). Leave the review and show the model as it is.

#### `review.exportStill`

Export a Captioned Still (action). Download the current view as a 1920 × 1080 PNG with the date, progress and cost written on it.

#### `review.focusTask`

Focus a Task (action). Go to a date inside one task, select what it touches and frame it.

| Argument | Type | |
| --- | --- | --- |
| `task` | number | STEP id of the IfcTask |

#### `review.loadDemo`

Open the 4D/5D Demo Project (action). Load the demo project that has a 4D and 5D schedule.

#### `review.nextEvent`

Next Task Event (action). Go to the next start or finish of a task.

#### `review.play`

Play / Pause the Construction (action). Play or pause the construction animation.

#### `review.prevEvent`

Previous Task Event (action). Go to the previous start or finish of a task.

#### `review.record`

Record the Construction Film (action). Play the whole programme and download it as a 1280 × 720 WebM film with captions.

| Argument | Type | |
| --- | --- | --- |
| `seconds` (optional) | number | Length of the film |
| `orbit` (optional) | boolean | Turn the camera around the model while it plays |

#### `review.removeMoment`

Forget a Moment (action). Remove a moment.

| Argument | Type | |
| --- | --- | --- |
| `moment` | string | The id of a moment, as Review.Capture returns it |

#### `review.renameMoment`

Rename a Moment (action). Give a moment another name.

| Argument | Type | |
| --- | --- | --- |
| `moment` | string | The id of a moment, as Review.Capture returns it |
| `label` | string | The new name |

#### `review.restoreMoment`

Go Back to a Moment (action). Go back to the date, view and look of a moment.

| Argument | Type | |
| --- | --- | --- |
| `moment` | string | The id of a moment, as Review.Capture returns it |

#### `review.seek`

Show the Site on a Date (action). Show the site on a date, inside the programme.

| Argument | Type | |
| --- | --- | --- |
| `date` | string | YYYY-MM-DD, or a time in ms |
| `instant` (optional) | boolean | Jump instead of gliding there |

#### `review.selectElements`

Select Review Elements (action). Select and frame elements of the reviewed model.

| Argument | Type | |
| --- | --- | --- |
| `guids` | ids | IFC GlobalIds |
| `label` (optional) | string | What they are, for the status line |

#### `review.setOptions`

Review Animation Settings (action). Set the animation settings of the review in one call. Settings left out keep their value.

| Argument | Type | |
| --- | --- | --- |
| `options` | object { speed, colorBy, ghost, motion, sun, tod, orbit, loop } | The settings to change |

#### `review.start`

Start the 4D/5D Review (action). Play the active work schedule in the model and show the review panel. Again, it reloads the schedule and keeps the date.

#### `review.timeline`

4D/5D Timeline (query). The work schedule as a timeline of task events, with the cost when a cost schedule is given.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object { model, schedule, cost } | What is left out is taken from the active work schedule and cost schedule. |

### Library (`library`)

The IFC Library Editor: type libraries, materials, profiles and parametric types, with site equipment import.

#### `library.aspectAdd`

Shape aspect (action). Shape aspect. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, name, items, context? }. |

#### `library.assetsBrowse`

Browse library file (query). Browse library file. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { library (IFC text) }. |

#### `library.assetsImport`

Import from library file (action). Import from library file. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { library (IFC text), guids? \| ids? \| all? }. |

#### `library.autoPreview`

Rebuild Viewer After Edits (action). Rebuild the viewer after each edit, or stop doing so.

| Argument | Type | |
| --- | --- | --- |
| `on` | boolean | true rebuilds after every edit |

#### `library.booleanAdd`

Boolean (action). Boolean. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, first, second (id or item spec), operator? }. |

#### `library.booleanRemove`

Remove boolean (action). Remove boolean. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, result }. |

#### `library.cancel`

Discard Type Edits (action). Throw away the edits of the type being edited on its own.

#### `library.catalogueApply`

Build catalogue types (action). Build catalogue types. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, catalogue? }. |

#### `library.catalogueCsv`

Catalogue as CSV (query). Catalogue as CSV. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type }. |

#### `library.catalogueImportCsv`

Catalogue from CSV (action). Catalogue from CSV. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, csv }. |

#### `library.catalogueRow`

Save a catalogue row (action). Save a catalogue row. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, name, values? (null removes) }. |

#### `library.check`

Check Library (query). Check the library for problems and report them.

#### `library.classificationAdd`

New classification (action). New classification. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name, edition?, source? }. |

#### `library.classificationsList`

List classifications (query). List classifications. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.classify`

Classify (action). Classify. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entities, classification, identification, name? }. |

#### `library.compare`

Compare with Library File (action). Compare the library with another .ifc and report the differences.

| Argument | Type | |
| --- | --- | --- |
| `file` (optional) | file | A File or IFC text. The shell action of the same name picks one. |

#### `library.constituentAdd`

Add constituent (action). Add constituent. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, material, name?, fraction?, category? }. |

#### `library.constituentEdit`

Edit constituent (action). Edit constituent. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { item, material?, name?, fraction?, category? }. |

#### `library.contextCopy`

Copy to detail level (action). Copy to detail level. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, from?, to }. |

#### `library.contextKeys`

Context keys (query). Context keys. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.contextRemove`

Remove representation (action). Remove representation. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, context }. |

#### `library.contextsList`

Representation contexts (query). Representation contexts. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.editType`

Edit Type on Its Own (action). Edit one type of the model on its own, without the rest of the library.

| Argument | Type | |
| --- | --- | --- |
| `type` (optional) | number | the STEP id of the type. Leave out for the type of the active object. |

#### `library.equipmentImport`

Import ConstructionProtocol equipment (action). Import ConstructionProtocol equipment. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { equipment (definition JSON), components? ({ id: component JSON }), ifcClass?, catalogue? }. |

#### `library.exportJson`

Export as JSON (query). Export as JSON. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.finish`

Load Type into Library (action). Load the type being edited on its own back into the library.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `library.fromModel`

Edit Library of Open Model (action). Open the types of the model in the viewer as a library to edit.

#### `library.geometryDescribe`

Type geometry (query). Type geometry. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type }. |

#### `library.import`

Import from Library File (action). Import entities from another library .ifc: a File, IFC text, or or the file the shell action picks.

| Argument | Type | |
| --- | --- | --- |
| `file` (optional) | file | A File or IFC text. The shell action of the same name picks one. |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `library.importEquipment`

Import Equipment Definition (action). Import an equipment definition as library types.

| Argument | Type | |
| --- | --- | --- |
| `file` (optional) | file | A File or IFC text. The shell action of the same name picks one. |

#### `library.itemAdd`

Add item (action). Add item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, kind, context?, …item values, material?, style? }. |

#### `library.itemCopy`

Duplicate item (action). Duplicate item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, item, offset? }. |

#### `library.itemEdit`

Edit item (action). Edit item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { item, depth?, profile?, position?, angle?, radius?, path?, origin?, points?, material?, style? }. |

#### `library.itemRemove`

Remove item (action). Remove item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, item }. |

#### `library.itemStyle`

Item style (action). Item style. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { item, material? \| style? }. |

#### `library.itemTransform`

Move item (action). Move item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { item, translate?, rotate? }. |

#### `library.layerAdd`

Add layer (action). Add layer. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, material, thickness, name?, isVentilated?, category? }. |

#### `library.layerEdit`

Edit layer (action). Edit layer. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { layer, material?, thickness?, name?, isVentilated?, category? }. |

#### `library.layerUsageEdit`

Edit layer usage (action). Edit layer usage. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { usage, direction?, sense?, offset? }. |

#### `library.librariesList`

List project libraries (query). List project libraries. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.libraryDeclare`

Declare assets (action). Declare assets. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { elements, library? }. |

#### `library.libraryDeclareAll`

Declare every type (action). Declare every type. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.libraryDiff`

Compare with library file (query). Compare with library file. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { library (IFC text) }. |

#### `library.libraryEnsure`

Project library (action). Project library. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name? }. |

#### `library.libraryInfo`

Library information (action). Library information. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name?, version?, description?, publisher? }. |

#### `library.libraryMerge`

Merge from library file (action). Merge from library file. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { library (IFC text), guids? }. |

#### `library.libraryShowroom`

Library with one of each thing placed (query). Library with one of each thing placed. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { gap? }. |

#### `library.libraryUndeclare`

Undeclare assets (action). Undeclare assets. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { elements, library }. |

#### `library.materialAssign`

Assign material (action). Assign material. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { products, material (or null) }. |

#### `library.materialColour`

Material colour (action). Material colour. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { material, colour: [r, g, b], transparency? }. |

#### `library.materialCopy`

Duplicate material (action). Duplicate material. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { material, name? }. |

#### `library.materialCreate`

New material (action). New material. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name, category?, colour?: [r, g, b], transparency? }. |

#### `library.materialEdit`

Edit material (action). Edit material. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { material, name?, category?, description? }. |

#### `library.materialRemove`

Delete material (action). Delete material. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { material, force? }. |

#### `library.materialsList`

List materials (query). List materials. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.new`

New Library (action). Start a new, empty library.

| Argument | Type | |
| --- | --- | --- |
| `options` (optional) | object | Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones. |

#### `library.open`

Open Library File (action). Open a library .ifc: a File, IFC text, or or the file the shell action picks.

| Argument | Type | |
| --- | --- | --- |
| `file` (optional) | file | A File or IFC text. The shell action of the same name picks one. |
| `name` (optional) | string | the library name |

#### `library.openEditor`

Open in Family Editor (action). Switch to the family editor with the active object, when the page has it.

#### `library.overview`

Library overview (query). Library overview. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.parametricFlex`

Flex test (query). Flex test. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, steps? }. |

#### `library.parametricGet`

Parametric definition (query). Parametric definition. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type }. |

#### `library.parametricInstance`

Instance values (action). Instance values. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { occurrence, values }. |

#### `library.parametricLift`

Make parametric (action). Make parametric. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type }. |

#### `library.parametricParameter`

Define parameter (action). Define parameter. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, name, spec (null removes) }. |

#### `library.parametricRegenerate`

Apply parameter values (action). Apply parameter values. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, values? }. |

#### `library.parametricSet`

Set definition (action). Set definition. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, definition, values? }. |

#### `library.preview`

Show Library in Viewer (action). Show the library in the viewer.

#### `library.profileArbitrary`

New sketched profile (action). New sketched profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name?, points: [[x, y]…], voids?: [[[x, y]…]] }. |

#### `library.profileCatalogue`

Profile catalogue (query). Profile catalogue. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { family? }. |

#### `library.profileClasses`

Profile classes (query). Profile classes. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.profileComposite`

New composite profile (action). New composite profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name?, profiles }. |

#### `library.profileCopy`

Duplicate profile (action). Duplicate profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { profile, name? }. |

#### `library.profileCreate`

New parameterized profile (action). New parameterized profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { ifcClass, name?, values? }. |

#### `library.profileDerived`

New derived profile (action). New derived profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { parent, name?, offset?, rotation?, scale?, mirror? }. |

#### `library.profileDescribe`

Describe profile (query). Describe profile. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { profile }. |

#### `library.profileEdit`

Edit profile (action). Edit profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { profile, name?, values? }. |

#### `library.profileEditArbitrary`

Edit sketched profile (action). Edit sketched profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { profile, points, voids? }. |

#### `library.profileFromCatalogue`

Profile from catalogue (action). Profile from catalogue. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { key }. |

#### `library.profileRemove`

Delete profile (action). Delete profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { profile, force? }. |

#### `library.profileReplace`

Swap profile everywhere (action). Swap profile everywhere. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { from, to }. |

#### `library.profilesList`

List profiles (query). List profiles. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.profileUsageEdit`

Edit profile usage (action). Edit profile usage. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { usage, cardinalPoint }. |

#### `library.psetBatch`

Set properties on many (action). Set properties on many. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entities, name, properties }. |

#### `library.psetRemove`

Remove pset (action). Remove pset. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entity, name }. |

#### `library.psetRename`

Rename pset (action). Rename pset. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entity, name, newName }. |

#### `library.psetSet`

Set properties (action). Set properties. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entity, name, properties }. |

#### `library.psetsGet`

Property sets of an entity (query). Property sets of an entity. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entity }. |

#### `library.psetTemplateAddProperty`

Add property template (action). Add property template. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { template, name, measure? }. |

#### `library.psetTemplateApply`

Apply pset template (action). Apply pset template. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { template, entities }. |

#### `library.psetTemplateCreate`

New pset template (action). New pset template. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { name, applicableEntity?, properties: [{ name, measure }] }. |

#### `library.psetTemplatesList`

List pset templates (query). List pset templates. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.purge`

Purge unused (action). Purge unused. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { kinds? }. |

#### `library.qtoSet`

Set quantities (action). Set quantities. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entity, name, properties }. |

#### `library.redo`

Redo Library Edit (action). Redo the edit that was undone.

#### `library.save`

Save Library (action). Save the library as an .ifc file.

#### `library.select`

Select in Library (action). Select a type, profile, material or material set of the library in the editor.

| Argument | Type | |
| --- | --- | --- |
| `kind` | one of `type`, `profile`, `material`, `set` | what kind of entity |
| `id` | number | the STEP id of the entity |

#### `library.setCreate`

New material set (action). New material set. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { setType, name? }. |

#### `library.setDescribe`

Describe material set (query). Describe material set. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set }. |

#### `library.setItemMove`

Move set item (action). Move set item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, item, delta }. |

#### `library.setItemRemove`

Remove set item (action). Remove set item. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, item }. |

#### `library.setProfileAdd`

Add profile to set (action). Add profile to set. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, material?, profile?, name? }. |

#### `library.setProfileEdit`

Edit set profile (action). Edit set profile. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { item, material?, profile?, name? }. |

#### `library.setRemove`

Delete material set (action). Delete material set. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, force? }. |

#### `library.setRename`

Rename material set (action). Rename material set. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { set, name }. |

#### `library.setsList`

List material sets (query). List material sets. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.typeAttributes`

Edit attributes (action). Edit attributes. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, attributes }. |

#### `library.typeCreate`

New type (action). New type. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { ifcClass, name, predefinedType? }. |

#### `library.typeDescribe`

Describe type (query). Describe type. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type }. |

#### `library.typeDuplicate`

Duplicate type (action). Duplicate type. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, name? }. |

#### `library.typeReassign`

Change class (action). Change class. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, ifcClass, predefinedType? }. |

#### `library.typeRemove`

Delete type (action). Delete type. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, removeOccurrences? }. |

#### `library.typeRename`

Rename type (action). Rename type. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { type, name }. |

#### `library.typeReplace`

Replace type of occurrences (action). Replace type of occurrences. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { from, to }. |

#### `library.typesList`

List types (query). List types. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { ifcClass? }. |

#### `library.unclassify`

Remove classification (action). Remove classification. Changes the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { entities, reference }. |

#### `library.undo`

Undo Library Edit (action). Undo the last edit of the library.

#### `library.unused`

Unused entities (query). Unused entities. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | No arguments. |

#### `library.validate`

Validate library (query). Validate library. Reads the library.

| Argument | Type | |
| --- | --- | --- |
| `args` (optional) | object | The arguments, as { flex? }. |

## Events

Subscribe with `bonsai.on( name, fn )`, which returns the function that unsubscribes. State is read with `bonsai.state.subscribe( selector, fn )` instead.

| Event | Payload |
| --- | --- |
| `destroyed` | (): bonsai.destroy() ran; release what you hold |
| `error` | { source, message }: something failed that the caller did not await |
| `historyChanged` | { undo, redo }: the number of steps on each stack |
| `libraryChanged` | { kind: command \| undo \| redo \| open \| sandbox \| select \| report, ... }: the library editor changed. The state is bonsai.plugins.runtime( 'library' ) |
| `liveIfcReady` | { sourceId, name, file }: the live IFC of a model is open |
| `measureChanged` | { mode, points, lines, segments, placement } |
| `modelCleared` | (): every model was removed |
| `modelEdited` | { sourceId, revision }: the live IFC of a model was changed |
| `modelLoadStarted` | { source: file \| url \| project \| convert, name?, phase?, ratio?, message? } |
| `modelLoaded` | { sourceId }: the geometry of a model is drawn |
| `objectPicked` | { objectId, guid, sourceId, name?, type? } or null: the active object changed |
| `projectOpened` | { name, warnings }: a project replaced the scene |
| `projectSaved` | { name, warnings } |
| `ready` | (): the viewer and ifcopenshell are up |
| `reviewPanel` | { show?, dialog? }: a review command asks the review panel to show itself |
| `reviewState` | { change: load \| time \| play \| options \| moments \| status, active, playing, t, start, finish, options, scheduleId, message? }: the review player changed |
| `scheduleActivated` | { module: sequence \| cost, show? }: the active model, schedule, task or cost item changed. The state is bonsai.plugins.runtime( module ) |
| `scheduleChanged` | { module: sequence \| cost, modelId }: a schedule plugin changed the live file |
| `studioSwitch` | { mode: bonsai \| editor, fromModel?, guid? }: switch between Bonsai Web and the family editor, on a page that has one |
| `terminalChanged` | { action: created \| activated \| cleared \| closed \| output, guid, command?, output?, success? } |
| `viewerReady` | ( viewer ): the viewer is created |
| `viewerToolsChanged` | { section, fly, ortho, grid, axes, fog, xray, outline }: a viewer tool flag changed |
