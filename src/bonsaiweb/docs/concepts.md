<!-- This file was generated with the assistance of an AI coding tool. -->

# Concepts

The words of the library, in the order a user meets them.

| Word | What it is | In the code |
| --- | --- | --- |
| **Context** | One record of plain data. A save writes it all, so an open gives the same session again: the federation, the views, the object states, the render settings, the selection, the active element, the viewer flags, the preferences, the measurement, the plugin data. Every function takes it first | `Context`, `createContext()` |
| **Page fact** | A key of the context that this page computes: the loaded models, the undo depth, the last save. A save does not write it; an open starts it again | `PageFact`, `context.models` |
| **Revision** | A count of the changes of the context but the page facts. A save remembers it, so `isDirty()` knows when there are unsaved changes | `context.revision` |
| **Federation** | The models of a context, with their groups, placement, unit, false origin and home view. The desktop BonsaiViewer reads and writes the same data | `context.federation` (`Federation`), [ifcfed.md](ifcfed.md) |
| **Model** | One IFC file of the federation. Its id is `modelId` | `ModelEntry`, `LoadedModel` |
| **Element** | An IFC product of a model, named by its GlobalId. A click picks one; the selection is a list of them | `Pick`, `context.selection` |
| **Active element** | The element the properties panel shows: the last one clicked | `context.active` |
| **Live file** | The ifcopenshell file of a model that came from an `.ifc`. With a viewer, it opens on request. An edit goes inside a step | `openLiveFile()`, `closeLiveFile()`, `liveFile()`, `findEntity()` |
| **.ifcview** | The geometry of an IFC file as the viewer draws it. Made once, cached, and saved with the context | `ViewCache`, `loadView()` |
| **Engine** | What draws a context and opens its files: the viewer, the live files, the convert worker. A page has one; a headless engine has no viewer | `createEngine()`, `Engine` |
| **Domain** | A group of functions over the context: `model`, `object` and `view` | the reference pages of the same names |
| **Step** | The way to edit live files: it marks them edited. With undo attached, a group of changes that undo reverts at once | `step()`, `attachUndo()` |
| **Operation** | A function that a user does, with an id, a label, a test of when it can run, and one undo step on it. `setColor` is a function and an operation | `Operation`, `defineOperation()`, `runOperation()` |
| **Signal** | A message that something happened, with its data: a model drawn, a save written, a failure with no caller | `on()`, `Signals` |
| **Storage** | Where Save writes and Open reads: a file on disk, the browser's private storage, or a download | `Storage`, `fileSystemStorage()` |
| **Shell** | The GUI around a context: layout, ribbon, panels, drops, keyboard | `createShell()`, `showContext()` |
| **Panel** | A part of the shell that shows the context and changes it with operations | `definePanel()`, `BUILT_IN_PANELS` |
| **Plugin** | A record that adds operations, panels, a ribbon group, drops and data to the shell | `definePlugin()`, [Write a plugin](guides/plugins.md) |
| **BonsaiError** | The one error type of the library: an `Error` with a `code` and the operation that failed | `BonsaiError`, `ERROR_CODES` |
