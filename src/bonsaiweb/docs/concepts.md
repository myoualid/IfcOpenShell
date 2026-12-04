<!-- This file was generated with the assistance of an AI coding tool. -->

# Concepts

The words of the library, in the order a user meets them.

| Word | What it is | In the code |
| --- | --- | --- |
| **Project** | One record of plain data: what is saved and what is current. Every function takes it first | `Project`, `createProject()` |
| **Saved** | The branch of the project that its files hold: the federation, the views, the object states, the render settings, the plugin data | `project.saved` (`Saved`) |
| **Current** | The branch that is true now and is never saved: the selection, the active element, the loaded models, the measurement, the undo depth | `project.current` (`Current`) |
| **Revision** | A count of the changes of `saved`. A save remembers it, so `isDirty()` knows when there are unsaved changes | `project.revision` |
| **Federation** | The models of a project, with their groups, placement, unit, false origin and home view. The desktop BonsaiViewer reads and writes the same data | `project.saved.federation` (`Federation`), [ifcfed.md](ifcfed.md) |
| **Model** | One IFC file of the federation. Its id is `modelId` | `ModelEntry`, `LoadedModel` |
| **Element** | An IFC product of a model, named by its GlobalId. A click picks one; the selection is a list of them | `Pick`, `current.selection` |
| **Active element** | The element the properties panel shows: the last one clicked | `current.active` |
| **Live file** | The ifcopenshell file of a model that came from an `.ifc`. An edit goes inside a step | `liveFile()`, `findEntity()` |
| **.ifcview** | The geometry of an IFC file as the viewer draws it. Made once, cached, and saved with the project | `ViewCache`, `loadView()` |
| **Engine** | What draws a project and opens its files: the viewer, the live files, the convert worker. A page has one; a headless engine has no viewer | `createEngine()`, `Engine` |
| **Domain** | A group of functions over the project: `model`, `object` and `view` | the reference pages of the same names |
| **Step** | A group of changes that undo reverts at once, including the edits of live files | `step()`, `attachUndo()` |
| **Operation** | A function as a user does it: an id, a label, when it can run, and one undo step. Its export name is its id: `object.setColor` is `objectSetColor` | `Operation`, `defineOperation()`, `runOperation()` |
| **Signal** | A message that something happened, with its data: a model drawn, a save written, a failure with no caller | `on()`, `Signals`, `SIGNALS` |
| **Storage** | Where Save writes and Open reads: a file on disk, the browser's private storage, or a download | `Storage`, `fileSystemStorage()` |
| **Shell** | The GUI around a project: layout, ribbon, panels, drops, keyboard | `createShell()`, `showProject()` |
| **Panel** | A part of the shell that shows the project and changes it with operations | `definePanel()`, `BUILT_IN_PANELS` |
| **Plugin** | A record that adds operations, panels, a ribbon group, drops and saved data to the shell | `definePlugin()`, [Write a plugin](guides/plugins.md) |
| **BonsaiError** | The one error type of the library: an `Error` with a `code` and the operation that failed | `BonsaiError`, `ERROR_CODES` |
