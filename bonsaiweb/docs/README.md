<!-- This file was generated with the assistance of an AI coding tool. -->

# Bonsai Web

Bonsai Web is a browser library for BIM. It shows, reads, edits and saves IFC models in the browser, with no server.

To do this in a browser, Bonsai Web solves problems at each level. It is a stack of layers. Each layer uses the layer below it:

```text
  apps        Zero (viewer)   Bunny (editor)    Construction (4D, 5D)
  shell       ribbon, panels, plugins, operations
  library     context, functions, undo, federation, save and recovery
  engine      convert worker, live IFC files, geometry cache
  base        IfcOpenShell in WebAssembly, with api and util     the BonsaiViewer core in WebAssembly
```

Start with [Getting started](getting-started.md).

## What each layer does

### IfcOpenShell in the browser

Bonsai Web reads and edits IFC with IfcOpenShell, compiled to WebAssembly. The package `@aeco-dev/ifcopenshell` adds what a web page needs.

| Problem | What Bonsai Web does |
| --- | --- |
| A large IFC file uses too much memory when it opens | Lazy open: IfcOpenShell reads an entity only when the code asks for it |
| All IFC schemas load at the start: 1.4 s and 1.1 GB | Split schema: one schema loads in about 85 ms and 119 MB |
| The edit functions of IfcOpenShell are in Python | The 35 modules of `ifcopenshell.api` and the modules of `ifcopenshell.util` are made from the Python code into JavaScript. The same calls work in the browser and in Node |
| Many elements use the same shape | Each triangulation has the id of its representation. The viewer keeps a shared shape one time |

### The viewer

The viewer is the C++ core of the desktop BonsaiViewer, compiled to WebAssembly. It draws with WebGPU.

| Problem | What Bonsai Web does |
| --- | --- |
| A large model is slow to download and to draw | The `.ifcview` file holds the geometry in compressed chunks. The camera gets only the chunks that it can see. Far meshes draw with fewer triangles |
| Survey coordinates lose precision on the GPU | The viewer applies the false origin, the model placement and the `IfcMapConversion` in double precision, before it makes the GPU numbers |

### The engine

The engine connects the viewer and the IFC files of a page.

| Problem | What Bonsai Web does |
| --- | --- |
| The geometry of an `.ifc` stops the page while it is made | A worker makes the `.ifcview` from the `.ifc`. The page continues to work |
| A geometry kernel fails on some elements | The kernels try each element in order: manifold, then OpenCASCADE. `createEngine( container, { kernels } )` changes the list |
| The same `.ifc` is converted at each open | The geometry cache keeps the `.ifcview`. The next open draws at once |
| IfcOpenShell is large, and a viewer does not need it | A model draws with no live IFC file. IfcOpenShell loads only when the code reads or edits IFC data |
| Scripts and tests have no screen | A headless engine runs in Node, in a worker and in a test, with the same functions |

### The library

The library gives plain functions on one record of data, the context.

| Problem | What Bonsai Web does |
| --- | --- |
| The GUI and the data do not agree | The context is the only data. `update()` is the only write. Each panel watches the context and keeps no copy |
| Undo must revert IFC edits and view changes together | Each change is an undo step. A step records its IFC edits in an IfcOpenShell transaction |
| A project has many models from many disciplines | The federation holds the models, their groups, their placement, the length unit and the georeference. The desktop BonsaiViewer opens the same `.ifcfed` |
| The user loses work when the tab closes | Save to a file on the disk. Autosave to the private storage of the browser. At the next visit, the page shows each unsaved session |
| A model must go to another person | A zip holds the context and its models. A link with `?src=` opens a file from an address |
| A page that only shows a model downloads all the code | No module runs code when it loads. The heavy parts load on first use. A test checks the size of the entry |

### The shell and the plugins

The shell is an optional GUI. It uses the same functions as your code.

| Problem | What Bonsai Web does |
| --- | --- |
| Each BIM app makes the same GUI again | A ribbon and panels: Federation, Spatial tree, Properties, Display, Shading, History, Settings, Survey point, Measure |
| A button runs when it cannot work | An operation has an `available` test. `runOperation` checks it first and gives the cause, such as "the viewer is not ready" |
| An app needs its own tools | A plugin adds operations, panels and ribbon buttons. It keeps its data in the context, so a save writes it and undo reverts it |

### The apps

The apps show what the layers make possible. Each app is a short file on top of the package.

| App | What it does |
| --- | --- |
| Zero | A viewer. It opens `.ifcview` and `.ifcfed` files with no IfcOpenShell |
| Bunny | An editor. The user opens the IFC data of the models to edit |
| Construction | Planning (4D), costing (5D) and resources, on the IFC data: a Gantt chart with the critical path, the cost plan, the cash flow, the earned value and the load of each resource. It uses `ifcopenshell.api.sequence`, `cost` and `resource` in the browser |

[The apps](../apps/README.md) tells how to run them.

## Learn

| Page | Contents |
| --- | --- |
| [Getting started](getting-started.md) | Make a page that shows a model, changes it and saves it |
| [Lessons](learn/index.html) | Run code in the browser, one cell at a time |
| [Concepts](concepts.md) | The words of the library, and the functions for each task |

## Guides

| Page | Contents |
| --- | --- |
| [Install](guides/install.md) | Vite, a page with no build tool, the assets folder, the browsers |
| [Build an app with the shell](guides/shell.md) | The ribbon, the panels, your own ribbon |
| [Write a plugin](guides/plugins.md) | An operation, a panel, a ribbon button |
| [Save and open](guides/save-and-open.md) | Files, storages, autosave |
| [Scripts with no viewer](guides/headless.md) | Read IFC files in Node, in a worker or in a test |
| [The globe](guides/globe.md) | Tilesets of `.ifcview` tiles on the earth, flights, pins |
| [Clash coordination](guides/clash.md) | Clash sets, the status of each clash, the IfcClash JSON |
| [Authoring](guides/author.md) | Types with layers, profiles and constituents; walls, slabs, columns, beams, doors and windows |
| [Drawings and sheets](guides/drawings.md) | Plans, sections and elevations as semantic SVG; comments, tags and dimensions; sheets |

## Reference

| Page | Contents |
| --- | --- |
| [Reference](reference/README.md) | Each export, from the code |
| [File formats](formats.md) | The files of a context, and shared links |

## Contributors

| Page | Contents |
| --- | --- |
| [Architecture](architecture.md) | The parts of the code and how they connect |
| [Philosophy](philosophy.md) | The rules of the design, in order |
| [Contributing](contributing.md) | Scripts, local dependencies, release |
| [The apps](../apps/README.md) | Zero, Bunny and Construction |
