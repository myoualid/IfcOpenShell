<!-- This file was generated with the assistance of an AI coding tool. -->

# Changelog

Each release of `@aeco-dev/bonsaiweb`, newest first. While the version is `0.x`, a patch release (`0.1.x`) changes no name of the package, and a minor release (`0.2.0`) can; this file then says what to change in your code. `docs/architecture.md` (The package) says which names that covers.

## 0.1.0

The first release for general use. `0.0.1` was an early build with other names: code written for it must be changed as below.

### The session

- A session is one `Bonsai` with six parts: `state` (what a project saves), `context` (what is current, not saved), `ops` (the operations and undo), `tool` (the tools), `plugins` and `signals`.
- `bonsai.state.update( recipe )` copies only what the recipe changes. The next state shares each part that did not change with the previous one, so a change costs the same on a project with 100,000 changed elements as on an empty one.
- `createBonsai` and `bonsai.start()` reject with a `BonsaiError` whose code is `NOT_SUPPORTED` in a browser with no WebGPU. A session with `viewport: false` needs none.

### Operations

- Every change is an operation: `bonsai.ops.run( 'object.setColor', { color } )`, or the typed call `bonsai.ops.object.setColor( { color } )`.
- The types of the package have the arguments and the result of each built-in operation.
- The domain `file` is `project`: `project.open`, `project.save`, `project.saveAs`, `project.clear`, `project.describe`.
- Undo is on `bonsai.ops`: `undo()`, `redo()`, `addUndo()`, `clearUndo()` and `limit`, and the operations `history.undo` and `history.redo`.
- An operation declares its arguments in a JSDoc typedef and its result in the `@returns` of `execute`. There is no `static params`.

### The package

- The headless entry exports `Bonsai`, `createBonsai`, `Operation`, `typed`, `BonsaiError`, `ERROR_CODES`, `definePlugin`, `loadPlugins`, `parseIfcfed`, `textOf`, `basename`, `isProjectPath`, `sidecarPath`, `autosave`, `download`, `downloadStorage`, `fileSystemStorage`, `opfsStorage`, `pickFile` and `tool`.
- These are no longer exported: `argumentsOf` and `refusal` (now `OperationClass.argumentsOf( args )` and `OperationClass.refusal( ready )`), `toBonsaiError` (now `BonsaiError.from( error )`), `SIGNALS` (use `bonsai.signals.describe()`), `blankState` and `STATE_SCHEMA` (use `bonsai.state.get()`), `pack`, `unpack` and `serializeIfcfed` (use `bonsai.tool.Federation`).
- A name that starts with `_` is a step of its class and is not in the types.
- `@aeco-dev/bonsaiweb/testing` has `testOperation`, `fakeTools` and `anything`: a test of an operation needs no session.

### Files

- A project is a `.ifcfed` file (`ifcfed/1`), a `.bonsaiweb.json` file beside it (`bonsaiweb/1`) and the models. Each later release opens them.
