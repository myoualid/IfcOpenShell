# @aeco-dev/bonsaiweb

## Modules

| Module | Description |
| ------ | ------ |
| [context](context.md) | Make a context, change its data and watch it. Also the errors and the operations. It needs no engine: it runs in Node, a worker or a page. |
| [engine](engine.md) | Make and stop the engine: the viewer and the convert worker of a page. Get the live IFC file of a model. |
| [geo](geo.md) | The globe: tilesets of .ifcview tiles on the earth, a camera that flies over it, pins, the colours of tile objects, and places on the WGS84 ellipsoid. |
| [ifc](ifc.md) | Read and edit IFC data: elements, property sets, the spatial tree, georeferencing. It works on any IFC file, also in Node, with no engine. |
| [model](model.md) | Load, add, hide, place, group, export and remove models. Open and clear a context. |
| [object](object.md) | Select, hide, show, isolate and colour elements. |
| [shell](shell.md) | The optional app around the viewer: the ribbon and the panels. Make your own panels and plugins. |
| [storage](storage.md) | Save the context, pick files, autosave, and keep the converted geometry in a cache. |
| [structural](structural.md) | The structural analysis model of an IFC file: read the nodes, members, supports, load cases, combinations, loads and results, and edit the load cases, the loads and the supports. It works on any IFC file, also in Node, with no engine. The app apps/structural is an example page. |
| [undo](undo.md) | Undo and redo. step() is the one way to edit IFC data: undo reverts the edits of a step as one. |
| [view](view.md) | The camera, the display (shading, clipping, overlays, snapshots), saved views, measurement, units and the false origin. |
