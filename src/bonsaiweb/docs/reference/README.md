# Reference

Written by `npm run docs` from the code. Do not edit it by hand.

[The API explorer](../explorer.html) shows the same data with a search: the operations, the tools, the signals and the state.

`bonsai.ops.describe()` gives the operations as data, and `bonsai.ops.agentTools()` gives them as tools for an agent (JSON Schema). Run one with `bonsai.ops.run( id, { …named arguments } )`.

## Operations

| Domain | Operations | |
| --- | --- | --- |
| [`project`](project.md) | 4 | Open, save and clear the project. |
| [`model`](model.md) | 7 | Load, create, list and place the models of the project. |
| [`object`](object.md) | 14 | Select, hide, colour and read the elements of the models. |
| [`view`](view.md) | 9 | The camera, navigation and the standard views. |
| [`viewpoint`](viewpoint.md) | 4 | The named views of the project. |
| [`scene`](scene.md) | 3 | The unit, the false origin, the section and the render settings. |
| [`pointer`](pointer.md) | 1 | What a click in the viewport does: select, fly or measure. |
| [`measure`](measure.md) | 3 | The points of the measurement. |
| [`preferences`](preferences.md) | 1 | Geometry and snapshot settings of the session. |
| [`history`](history.md) | 2 | Undo and redo the steps of the session. |

A plugin adds its own operations, in the domain of its id. A running session lists all of them: `bonsai.ops.describe()`.

## Signals

See [signals.md](signals.md).
