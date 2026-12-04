# Signals

Written by `npm run docs` from the code. Do not edit it by hand: change the signal list (`src/core/signals.js`, the `signals` of a plugin) and run it again.

What happens and is not state. Subscribe with `bonsai.signals.on( name, fn )`, which returns the function that unsubscribes. The UI follows the state: `bonsai.state.subscribe( selector, fn )`, or `watch()` in a panel.

| Signal | Payload | Meaning |
| --- | --- | --- |
| `destroyed` | `void` | bonsai.destroy() ran; release what you hold |
| `error` | `{ source: string; message: string }` | something failed with no caller to throw to: an operation that the GUI or a drop started, the viewer that could not show a document change, a live IFC that did not open |
| `liveIfcReady` | `{ modelId: string; name: string; file: object }` | the live IFC of a model is open |
| `modelLoadStarted` | `{ source: 'file' \| 'url' \| 'project' \| 'convert'; name?: string; phase?: string; ratio?: number; message?: string }` | a model or project started loading, or conversion progressed |
| `modelLoaded` | `{ modelId: string }` | the geometry of a model is drawn |
| `panelRequested` | `{ panel: string; show?: boolean; [ key: string ]: unknown }` | an operation asks the shell, if there is one, to show a panel: shell.panels.request( panel, data ) |
| `projectOpened` | `{ name: string; warnings: string[] }` | a project replaced the scene |
| `projectSaved` | `{ name: string; warnings: string[] }` | the project was written |
| `ready` | `void` | the viewer and ifcopenshell are up |
| `viewerReady` | `object` | the viewer is created; the payload is its api |
