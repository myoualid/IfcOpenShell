<!-- This file was generated with the assistance of an AI coding tool. -->

# Signals

A signal is something that happened and is not data: a model finished loading, a save was written, something failed with no caller. The data is in `project.saved` and `project.current`; follow it with `subscribe`.

```js
import { on } from '@aeco-dev/bonsaiweb';
const off = on( project, 'modelLoaded', ( { modelId } ) => { … } );
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

| Signal | Payload | |
| --- | --- | --- |
| `ready` | `undefined` | the engine is attached and ifcopenshell is up |
| `destroyed` | `undefined` | the engine was destroyed; release what you hold |
| `modelLoadStarted` | `{ source: 'file' \| 'url' \| 'project' \| 'convert', name?: string, phase?: string, ratio?: number, message?: string }` | a model or project started loading, or a conversion progressed |
| `modelLoaded` | `{ modelId: string }` | the geometry of a model is drawn |
| `liveIfcReady` | `{ modelId: string, name: string }` | the IFC file of a model is open |
| `projectOpened` | `{ name: string, warnings: string[] }` | a project replaced the models |
| `projectSaved` | `{ name: string, warnings: string[] }` | the project was written |
| `error` | `{ source: string, message: string }` | something failed with no caller to throw to |
| `panelRequested` | `{ panel: string, show?: boolean, [ key: string ]: unknown }` | something asks the shell, if there is one, to show a panel |
