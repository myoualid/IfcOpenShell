<!-- This file was generated with the assistance of an AI coding tool. -->

# Reference

The main entry holds the project, the engine and the three domains (model, object, view), one page each. Each other entry has its page. A page that imports an entry loads only that entry and what it needs.

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

| Page | Import from | |
| --- | --- | --- |
| [project and engine](/reference/main.md) | `@aeco-dev/bonsaiweb` | The main entry: the project, the engine and the three domains. This page has the project and the engine; each domain has its own page. |
| [model](/reference/model.md) | `@aeco-dev/bonsaiweb` | Load, create, list and place the models; open and clear a project. |
| [object](/reference/object.md) | `@aeco-dev/bonsaiweb` | Select, hide, colour and read the elements of the models. |
| [view](/reference/view.md) | `@aeco-dev/bonsaiweb` | The camera, what the viewport draws, the named views, the scene settings, what a click does, the measurement and the preferences. |
| [undo](/reference/undo.md) | `@aeco-dev/bonsaiweb/undo` | Undo and redo: attach it to a project, and each operation run is one step. |
| [storage](/reference/storage.md) | `@aeco-dev/bonsaiweb/storage` | Where a project is written and read: a folder on disk, the origin private file system, a zip. |
| [ifc](/reference/ifc.md) | `@aeco-dev/bonsaiweb/ifc` | The IFC helpers: elements, property sets, the spatial tree, georeferencing. They take an ifcopenshell file: liveFile( project, modelId ) gives the one of a model. |
| [catalog](/reference/catalog.md) | `@aeco-dev/bonsaiweb/catalog` | Every operation by id, for the callers that work by name: the ribbon, a terminal, an agent. |
| [shell](/reference/shell.md) | `@aeco-dev/bonsaiweb/shell` | The GUI around a project: the layout, the ribbon, the panels and the plugins. |
| [testing](/reference/testing.md) | `@aeco-dev/bonsaiweb/testing` | A project on a fake viewer, for the tests of a plugin. |
| [Signals](/reference/signals.md) | `@aeco-dev/bonsaiweb` | What happened, and is not data. |

The [API explorer](../explorer.html) shows the same, with a search.
