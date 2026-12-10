<!-- This file was generated with the assistance of an AI coding tool. -->

# Bonsai Web

Bonsai Web is a browser library for BIM. It opens IFC models, draws them in a WebGPU viewer, and changes them with IfcOpenShell. A **context** is plain data; the functions of the library read it and change it. A context saves as an `.ifcfed` federation with its models, and the desktop BonsaiViewer opens the same files.

Use it for:

- **A viewer in a web page.** Show a model, select, hide, colour, measure, take a snapshot.
- **A review tool.** Read and write property sets with undo, and save the context for the next person.
- **A complete BIM application.** The shell gives a ribbon, docked panels, drops, keyboard shortcuts and plugins.
- **Scripts and tests with no browser.** A headless engine opens IFC files in Node or a worker.

## Read next

| Doc | What it covers |
| --- | --- |
| [Getting started](getting-started.md) | The four ideas of the library, then a page step by step: show, change, read IFC data, follow the user, save, undo |
| [Lessons](learn/index.html) | Lessons that run in the browser, cell by cell: show a model, select and colour, read the properties |
| [Concepts](concepts.md) | The words of the library: context, federation, model, element, page facts, operation, plugin |
| [Features](features.md) | What the library does, the functions for each feature, and where each one is saved |
| [Philosophy](philosophy.md) | The principles in order, and the test that keeps each one |
| [Write a plugin](guides/plugins.md) | An operation, its test, plugin data, a panel, a ribbon group |
| [Save and open](guides/save-and-open.md) | Context files, storages, autosave, recovery |
| [IFC data with no viewer](guides/headless.md) | A headless engine, the IFC helpers, tests of your own code |
| [Build an app with the shell](guides/shell.md) | The layout, the ribbon, the built-in panels |
| [Reference](reference/README.md) | Every export, one page for each part, written from the code by TypeDoc |
| [Architecture](architecture.md) | How the parts fit together: one section for each part |
| [Contributing](contributing.md) | The rules of the code, the scripts, local builds |
| [Distribution](distribution.md) | npm, the peer dependency, the assets folder, a page with no build tool, the browsers |
| [.ifcfed files](ifcfed.md) | The files of a context, and how Bonsai Web reads and writes them |
| [Shared zip links](shared-zip.md) | How the apps open a zip from a Dropbox link |

The three apps (Zero, Rabbit, Exchange) are in `apps/`; [apps/README.md](../apps/README.md) describes them.
