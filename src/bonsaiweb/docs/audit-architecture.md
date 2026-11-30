<!-- This file was generated with the assistance of an AI coding tool. -->

# Architecture audit: Bonsai Web

> **Superseded, 2026-11-30.** The API this audit describes (`ops`, `context`, `store`, `tool`, signals, `loadAddons`) was replaced by the refactor of [review-architecture.md](review-architecture.md). See [architecture.md](architecture.md) for the current design. This file is kept for its findings.

> **Status, 2026-11-30.** Steps 0 to 5 and 8 of the plan below are done, and most of 6 and 7. A second pass removed `brief.js` and the rest of the removal table except the items under Status. What was done, and what is left, is in [Status](#status) at the end. The findings are kept as written, for the numbers they were made with.

Scope: `src/bonsaiweb` on branch `aeco` (working tree of 2026-11-30), `src/` and `addons/`. The pipeline (`src/pipeline/`) is not audited: it is isolated and has no part in the operator / tool / signal / UI question.

Reference: Olympus `src/modules/world.viewpoints` (`module.js`, `operators.js`, `ui.js`). The target is that shape with the core layer removed, so an operator is the core function.

Baseline before any change: `npm test` passes (96 pass, 6 skipped, 0 fail). `eslint src` fails with 2 errors, both in `src/context/brief.js`.

## Verdict

The four layers exist by name, but none of the four has a contract that the code keeps.

- Operators call panels. Panels call tools and change state. Tools dispatch signals and build DOM. Context holds panel instances.
- There are 174 operators and no description on any of them. Half have no declared arguments. They return eight different shapes.
- A module is defined in four places, and an addon is defined in a fifth way.
- One optional integration (Dropbox) is one third of the built-in module code and is wired into the session and the loader.

The code is not bad line by line. The problem is that each feature chose its own pattern, so there is nothing to copy from. The Olympus module is 3 files that all look the same. Here no two modules look the same.

## Numbers

| Item | Value |
| --- | --- |
| Operators | 174 (87 built-in, 87 in addons) |
| Operators with a description | 0 |
| Operators with `operatorArgs` | 87 of 174. Built-in: 33 of 87, of which 32 come from a side table |
| Undoable operators | 6 (3 visibility, 3 terminal) |
| Ways to declare an operator | 4: class, `command()` factory, `renderCommand()` factory, addon base classes |
| Return shapes | 8 (see finding 4) |
| Signals in `signals.js` | 26. Addons add 6 more at runtime |
| Signals with no dispatcher | `modelLoadedToGPU` (2 listeners wait on it), `modelUnloaded`, `modelNameChanged` |
| Signals with no listener | `selectionCleared`, `modelUnloaded`, `modelNameChanged` |
| Keys that panels and operators add to `context` | 13 |
| Built-in module code | about 10,950 lines. Dropbox: 3,592 (33%) |
| Largest files | `planning/ui.js` 2,933, `costing/ui.js` 1,328, `tool/Loader.js` 1,312, `library/ui.js` 1,186, `dropbox/explorer.js` 919 |

## Findings

### 1. Operators depend on the UI

This is the main deviation. An operator must run with no panel on the page. These do not.

- `Settings.Toggle`, `Georeferencing.Toggle`, `Profiler.Toggle`, `Terminal.Show`: `poll()` tests `context.<module>.panel`, and `execute()` calls `panel.toggle()`. The operator is a pointer to a panel method.
- `Project.DownloadView` calls `context.viewCacheDialog.toggle()`, an object that `project/ui.js:189` puts on the context.
- `Terminal.New`, `Terminal.Execute`, `Terminal.Clear`, `Terminal.Close` call `context.terminal.onTerminalCreated`, `onCommandResult`, `onTerminalCleared`, `onTerminalClosed`. These are callbacks that the panel installs. `poll()` needs `context.terminal`, so `Terminal.Execute` cannot run headless. The docs say this is by design. It should not be: running code is not a UI action.
- `Project.OpenFile` builds an `<input type=file>` in the operator file (`project/operators.js:15`). `Viewer.Snapshot` builds an `<a>` to download. `Library.*` operators use `document` too.
- `Viewer.SetSnapshotSize` and `Viewer.SetSnapshotTransparent` store a ribbon preference in a module variable of the operators file. They are UI state, not commands.

The addons already show the correct pattern: `Cost.Toggle` dispatches `panelToggled` and the panel listens. Built-in modules do not use it.

`Bonsai.destroy()` (`index.js:182`) calls `this.terminal?.terminalPanel?.destroy()`. `Bonsai` has no `terminal` property (the panel is on `context.terminal`), so this line does nothing. It also shows the session reaching for a panel.

### 2. The UI changes state without an operator

Olympus lets a panel read a tool (`AECO_TOOLS.world.viewpoint.getAll()`). It never lets a panel write. Here panels write:

- `project/ui.js:492` calls `Federation.setVisible( sourceId, visible )`.
- `project/ui.js:320-340` calls `Loader.saveFile` and `writeStoredZip`: a download feature with no operator.
- `spatial-hierarchy/ui.js:469,528` calls `publishPick`, imported from another module (`viewer/events.js`). A panel dispatches the session's pick signal.
- `code.terminal/ui.js:150,170` and `commandbar.js:180` call `Terminal.create()` although `Terminal.New` exists.
- `viewer/ui.js:317` calls `resolvePick` and reads `measure` state, the same logic as `Viewer.AddMeasurePoint`.
- `library/ui.js:156` builds an operator by hand to call `poll()`: `new ( ops.registry.get( name ) )( context ).poll()`. There is no `ops.poll( name )`.

None of these actions can be called by a script, a test, or an agent.

### 3. Getters wrapped as operators, with no rule for when

`Spatial.Objects`, `Spatial.Hidden`, `Project.ListModels`, `Properties.ForPick`, `Cost.Schedules`, `Cost.ProductItems`, `Sequence.Schedules`, `Sequence.ProductTasks` only read. `architecture.md` says spatial-hierarchy and properties have no operators ("The panel calls tools directly"). The code has 5.

Next to that, `bonsai.brief` (`context/brief.js`, 256 lines) is a second read API made for agents. It is not an operator, it sits in `context/`, and `selectBrief` changes the selection. It also holds the 2 lint errors and a hard-coded alias table (`window`, `door`, `wall`).

Read operators are useful: they are what an agent calls first. But they need to be declared as such, and there must be one read API, not two.

### 4. No operator contract

**Declaration.** Four idioms. `viewer/operators.js` has 3 classes and 44 `command()` calls. Their arguments are in a table (`COMMAND_ARGS`) 300 lines below, and a loop attaches them at the end of the file.

**Arguments.** Every class has a hand-written constructor that copies positional arguments to `this`. `operatorArgs` repeats the same list, when it exists. The two can differ and nothing checks. Type `object` is used 18 times (`Scene.SetFog`, `Viewer.SetCamera`, `Viewer.Snapshot`, all cost and sequence `OPTIONS`): it tells a caller nothing.

**Results.** `execute()` returns one of:

1. `undefined` (most viewer commands)
2. `{ status: 'FINISHED' }`
3. `{ status: 'FINISHED', result }`
4. `{ status: 'FINISHED', report }`, `{ status: 'FINISHED', warnings }`
5. `{ status: 'CANCELLED', message }`
6. `{ status: 'ERROR', result }` (`Terminal.Execute` only)
7. a raw value: a `Blob` (`Viewer.Snapshot`), the fog object (`Scene.SetFog`), the measure state
8. a promise that resolves to `undefined` after `console.error` (`Project.LoadIfc` hides its own failure)

**Poll.** A failed `poll()` gives `{ status: 'CANCELLED' }` with no reason. A caller cannot tell "no viewer yet" from "bad argument".

**Names.**

- Class names do not follow operator names: `HideSelectionOperator`, `LoadIfc`, `ProjectModels` (`Project.ListModels`), `CodeShowTerminal` (`Terminal.Show`, which toggles), `DropboxSyncNow` (`Dropbox.Sync`).
- Some names are not verbs: `Spatial.Hidden`, `Spatial.Objects`, `Properties.ForPick`.
- The category does not follow the module: module `viewer` registers `Scene.*`, `settings` registers `Addons.*`, `profiling` registers `Profiler.*`.
- One module has up to five names: folder `costing`, addon id `costing`, panel id `bim.cost`, category `Cost`, context key `cost`.
- `Project.LoadIfc` and `Project.OpenFile` have the same label, "Load IFC".

**Duplicates.** `Viewer.Hide`, `Viewer.HideSelected( ids )` and `Viewer.SetVisible( ids, false )` do the same thing. Only one is undoable. `Spatial.Select` repeats `Viewer.SetSelection`, `AddToSelection` and `RemoveFromSelection`. `Spatial.Isolate` repeats `Viewer.IsolateSelected`.

**Undo.** Six operators. Hiding by selection can be undone; hiding by id cannot; clearing a terminal can. An async operator is recorded when it starts, so a failed one stays on the stack.

**Context.** `ops.execute( name, context, ...args )` takes a context, but `ops.js` imports the context singleton and so does every tool. The parameter has one possible value. Operators receive `context` by injection and import `store`, `ops` and the tools as singletons in the same file.

### 5. Tools have no boundary

- `tool/index.js` exports 9 classes with static methods. `federation.js` (828 lines), `measure.js` (739), `elementQuery.js` (673) and `remote.js` are in the same folder, in lower case, export loose functions and one singleton instance (`measure`), and are imported by deep path from operators and panels. So `tool.*` is not the tool API.
- `Loader.js` has 1,312 lines and more than 40 static methods, half of them `_private`: configuration, drag-and-drop, folder walking, zip, project bags, the worker pool, benchmarks, and the save dialog.
- Tools depend upward: `tool/Addons.js` imports `ops` and `context` and dispatches `addonToggled`. `tool/Ifc.js` imports `context`. `tool/Viewer.js` dispatches 2 signals. `tool/Loader.js` imports `modules/dropbox/const.js`.
- `context/context.js` and `context/store.js` import the tools, and the tools import the context. This is an import cycle between two layers that should be ordered.

### 6. A module is defined in four places, an addon in a fifth

To add a built-in module: the folder, `modules/operators.js`, `modules/ui.js`, `app/configuration/config.modules.js`, and the table in `architecture.md`.

An addon uses `manifest.json` plus `collectExports` (`addons.js:33`), which sorts exports by shape: "has `operatorName`" is an operator, "has `spec` or `id`" is a panel. Olympus has one `module.js` that lists both.

Other shape problems:

- `code.scripting` has no operators and no UI. It is a library in the modules folder.
- `viewer/events.js` is session wiring in a module folder. `index.js` and a panel both import it.
- `dropbox` has 11 files and is built in, while Planning, Costing, Review and Library are addons. `index.js` imports its constants and calls `ops.Dropbox.OpenFile` in the drop handler. With the module set to `active: false`, a Dropbox drop throws.
- `profiling` is 834 lines of FPS display in the core bundle.

### 7. Context is a shared drawer

The header of `context.js` says "It owns nothing". Then 13 keys are added at runtime: `terminal`, `dropbox`, `georeferencing`, `profiling`, `settings`, `viewCacheDialog`, `cost`, `sequence`, `library`, `hello`, `workMode`, `setWorkMode`, `geometry`. Most hold a panel instance or callbacks. This is the channel that lets operators reach panels (finding 1).

### 8. Signals

- The payload of each signal is a comment. Nothing can list signals with their payloads.
- Operators, tools, `events.js` and one panel all dispatch. `Viewer.SetSelection` leaves the dispatch to the viewer callback. `Viewer.ClearSelection` dispatches `selectionCleared` by hand, and nothing listens.
- `architecture.md` lists `scheduleChanged` and `scheduleActivated` as core signals. They are in `addons/shared/signals.js`.
- `logSignals` is 80 lines in the bus file. It logs every dispatch and parses load timings. It is always on.
- Three signals are dead, and two listeners wait on a signal that is never dispatched (see Numbers).

### 9. Shell and panels

- `gui.js` is 771 lines: layout, ribbon binding, work modes, the panel dialog, the progress bar, the addon ribbon. It also replaces `globalThis.fetch` (`gui.js:582`) to show download progress. A UI file must not change a global that the loader and every addon use.
- There are two ribbon formats (the short `{ tab, group, buttons }` and the full one with `RB_*` ids). The full one repeats the label that the operator already has.
- There is no panel base class. 5 of 9 built-in panels have `static spec`; the other 4 mount themselves. `toggle`, `show`, `hide`, `refresh`, `render` and `destroy` exist on some panels and not others. Olympus has `BasePanel` with `draw()` and `listen()`.
- Some UI files build DOM by hand instead of using `@aeco-dev/gui`: `dropbox/explorer.js` (30 uses of `document.` / `window.`), `planning/ui.js` (28), `settings/ui.js` (20).

### 10. Documents

There are 7 hand-written files in `docs/`. `architecture.md` is already wrong about operators per module, core signals and the tool list. A hand-written API table will not stay correct with 174 operators.

## Target

### Layer rules

```text
ui         → ops (to act)    tool (to read)    signals (to refresh)
operators  → tool            signals (dispatch)
tool       → the viewer, ifcopenshell, other tools
signals    → nothing
```

1. A tool holds state and talks to the viewer and to IfcOpenShell. It does not import `ops`, `context`, `signals`, a module, or `@aeco-dev/gui`.
2. An operator is the only code that changes state. It calls tools and dispatches signals. It does not touch `document`, a panel, or `@aeco-dev/gui`. This is the Olympus core function, moved into `execute()`.
3. A panel reads tools, calls `ops`, and redraws on signals. It does not call a tool method that writes, and it does not dispatch a session signal.
4. `context` holds what is current: selection, active object, active model. It does not hold a panel or a callback.

One file, `tests/layers.test.mjs`, checks rules 1 to 3 from the import lines. Without that test the rules will not last.

### The operator

```js
class SetColor extends Operator {

	static operatorName = 'Viewer.SetColor';
	static operatorLabel = 'Set Color';
	static description = 'Paint objects with one colour. Viewer.ClearColors removes it.';
	static params = [
		{ name: 'ids', type: 'ids', description: 'objectIds or GlobalIds' },
		{ name: 'color', type: 'color', description: '#rrggbb' },
	];

	poll() {

		return Viewer.get() ? true : 'the viewer is not ready';

	}

	execute() {

		Viewer.get().setColor( this.ids, this.color );
		this.signals.colorsChanged.dispatch( { action: 'set', target: this.ids, color: this.color } );

	}

}
```

- `params` is the only declaration of arguments. The base constructor assigns `this[ name ]` from the positional arguments and applies `default`. Hand-written constructors and `COMMAND_ARGS` are removed.
- `poll()` returns `true` or a string that gives the reason.
- `execute()` returns nothing or a value. `Ops` builds the result: `{ status: 'FINISHED', result }`, `{ status: 'CANCELLED', message }` or `{ status: 'ERROR', message }`. `Ops` awaits a promise and catches a throw. No operator builds a status object.
- `static kind = 'action' | 'query' | 'ui'`. The default is `action`. `ui` operators only dispatch `panelToggled`; they are registered by the full flavour and are not given to agents.
- `static undoable` stays. An async operator is recorded after it resolves.
- One idiom: a class. A viewer one-liner is then 8 lines, which is acceptable for 44 of them, and each can carry its description.
- `ops.execute( name, ...args )` and `ops.Category.Name( ...args )`. The `context` argument is removed. `ops.poll( name, ...args )` is added.

### Descriptions for MCP and agents

The catalog comes from the classes. Nothing else is written by hand.

```js
ops.describe()          // [ { name, label, description, kind, params, undoable, module } ]
ops.tools()             // [ { name: 'Viewer_SetColor', description, inputSchema } ] for kind action and query
ops.call( name, { ids, color } )   // named arguments → positional, for a tool call
```

- `inputSchema` is JSON Schema made from `params`. The types are `string`, `number`, `boolean`, `enum` (with `options`), `ids`, `color`, and `object` with `properties`. An `object` with no `properties` is not allowed.
- A parameter that cannot be JSON (a `File`, a `Blob`, a `DataTransfer` entry) is marked `type: 'file'`. `ops.tools()` leaves out operators that require one.
- A module has `description`. It becomes the group heading in the generated context.
- A signal is declared with its payload: `objectPicked: signal( '{ objectId, guid, sourceId }' )`. `signals.describe()` lists them.
- `tests/operators.test.mjs` fails when a registered operator has no description, a parameter has no description, or two operators share a label. This is what keeps the standard.
- `bonsai.brief` becomes three query operators: `Project.Describe`, `Element.Describe`, `Viewer.SelectByClass`. `context/brief.js` is removed.
- `docs/api-structure.md` is generated from `ops.describe()` by `npm run docs`.

### The module

```text
src/modules/<id>/
  module.js      { id, name, description, operators }   no UI import
  operators.js   Operator classes
  ui.js          panel classes, each extends Panel
```

- `src/modules/index.js` exports the list of `module.js` objects. `src/modules/ui.js` maps a module id to its panels, because the headless bundle must not import `ui.js`. That is 2 lists, not 4. `config.modules.js` becomes optional: it only turns modules off.
- An addon is the same object, loaded by URL: `export default { id, name, description, operators, ui, ribbon }`. `collectExports`, the duck typing and the `ops` / `ui` keys of `manifest.json` are removed. A folder addon keeps a `manifest.json` only for what the settings page shows before the code loads.
- One name per module: folder = module id = panel id = context key. The operator category is that id in PascalCase.

### The panel

```js
class PropertiesPanel extends Panel {

	static id = 'properties';
	static spec = { position: 'right', label: 'Properties', icon: 'list' };

	draw() {}      // build the tree once
	listen() {}    // subscribe to signals
	refresh() {}   // read tools, redraw

}
```

`Panel` gives `show`, `hide`, `toggle`, `destroy`, and listens to `panelToggled` for its id. Every panel has a `spec`; floating panels use `position: 'floating'`. A panel does not register itself on `context`.

## What to remove

| Remove | Reason |
| --- | --- |
| `context/brief.js` and `bonsai.brief` | Replaced by 3 query operators |
| `command()`, `renderCommand()`, `COMMAND_ARGS` | One operator idiom |
| Every operator constructor | The base class reads `params` |
| `Viewer.Hide`, `Viewer.Show`, `Viewer.ShowSelected`, `Viewer.HideSelected` | Keep `Viewer.SetVisible( ids, on )`, undoable; `ids` defaults to the selection |
| `Spatial.Select`, `Spatial.Isolate` | The panel calls `Viewer.SetSelection` and `Viewer.Isolate( ids )` |
| `Viewer.SetSnapshotSize`, `Viewer.SetSnapshotTransparent` | Ribbon state. The ribbon passes them as arguments to `Viewer.Snapshot` |
| Undo on `Terminal.New`, `Terminal.Clear`, `Terminal.Close` | Nobody undoes a terminal tab |
| `modelUnloaded`, `modelNameChanged`, `selectionCleared` | Dead. Fix or remove `modelLoadedToGPU` |
| `modules/dropbox/` from core | Becomes `addons/dropbox`. Removes 3,592 lines and 2 hard imports from the core |
| `modules/profiling/` from core | Becomes an addon or a dev flag |
| `modules/code.scripting/` | Moves to `tool/Script.js`: it is a library |
| `collectExports`, the full ribbon format | One module object, one ribbon format (`{ tab, group, buttons: [ { operator, args, icon } ] }`) |
| `installFetchProgress` | `Loader` reports progress on `modelLoadStarted` already; use that for URLs |
| `logSignals` timing code | A debug flag that logs names only. Load timings belong to `Loader` |
| `addSignal` / `removeSignal` on `Bonsai` | `bonsaiweb.signals.add( name, payload )` only |
| `enableAddon` / `disableAddon` on `Bonsai` | `ops.Addons.Enable` exists |

## Plan

Each step is one pull request that keeps `npm test` green. Steps 1 to 4 change no behaviour for a user.

### Step 0. Baseline

- [ ] Fix the 2 lint errors in `context/brief.js`. Add `npm run lint` to the test command.
- [ ] Add `tests/layers.test.mjs`. It reads import lines and reports each violation of the layer rules. Start with the current violations in an allow-list. Every later step shortens that list.

### Step 1. The operator contract in `ops.js`

- [ ] The base constructor assigns arguments from `static params`. Accept `operatorArgs` as an alias until step 2 is done.
- [ ] `Ops.execute` builds the result, awaits a promise, catches a throw, and takes a string from `poll()` as the cancel message. Record an undoable operator after it resolves.
- [ ] Add `ops.poll`, `ops.describe`, `ops.tools`, `ops.call`.
- [ ] Remove the `context` argument from `ops.execute`. Update the 4 call sites in `gui.js`.
- [ ] Tests for each result shape and for `ops.tools()` on a sample operator.

### Step 2. Convert the built-in operators, one module per pull request

Order: `viewer` (48), `project` (10), `spatial-hierarchy`, `properties`, `settings`, `georeferencing`, `code.terminal`.

- [ ] One class per operator, named as its operator name without the dot (`ViewerSetColor`).
- [ ] `description` and `params` with a description for each parameter. Replace each `type: 'object'` with `properties`.
- [ ] Delete constructors, status objects, `try / catch` that only logs, and the duplicates in the removal table.
- [ ] Rename to verbs: `Spatial.Hidden` → `Viewer.ListHidden`, `Spatial.Objects` → `Viewer.ListObjects`, `Properties.ForPick` → `Element.Describe`. Move `Scene.*` to a `scene` module or rename the category.
- [ ] Add `tests/operators.test.mjs` (description, parameter descriptions, unique labels) when the last module is done.

### Step 3. Remove the UI from the operators

- [ ] Panel toggles: `Settings.Toggle`, `Georeferencing.Toggle`, `Profiler.Toggle`, `Terminal.Show`, `Project.DownloadView` dispatch `panelToggled( { id } )`. Mark them `kind: 'ui'`.
- [ ] Terminal: add signals `terminalChanged` and `terminalOutput`. The panel listens. Remove the four `context.terminal.on*` callbacks. `Terminal.Execute` then runs headless; update the docs line that says it does not.
- [ ] File picker: `Project.OpenFile` moves to the panel and the ribbon as a UI helper that calls `ops.Project.LoadIfc( file )`. Downloads: one `tool.Files.save( blob, name )`; `Viewer.Snapshot` returns the `Blob` and the caller saves it.
- [ ] Remove panel references from `context`. Remove line 182 and 183 of `index.js`: a panel listens to a `destroyed` signal.

### Step 4. Remove state changes from the UI

- [ ] `project/ui.js`: add `Project.SetModelVisible` and `Project.DownloadModel( sourceId, format )`. Remove `Federation.setVisible`, `Loader.saveFile` and `writeStoredZip` from the panel.
- [ ] `spatial-hierarchy/ui.js`: add `Viewer.Pick( objectId | guid )`. Remove the import of `viewer/events.js`.
- [ ] `code.terminal`: the panel and the command bar call `ops.Terminal.New`.
- [ ] `viewer/ui.js`: the overlay sends the click to `Viewer.AddMeasurePoint` and draws from `measureChanged`.
- [ ] Empty the allow-list of `tests/layers.test.mjs` for `ui → tool` writes.

### Step 5. Tools

- [ ] Every tool is a class with static methods, in a PascalCase file, exported from `tool/index.js`: `Federation`, `Measure`, `ElementQuery` (or merged into `Element` and `Spatial`), `Remote`. No deep imports from modules.
- [ ] Split `Loader.js`: `Loader` (add, pair, clear), `Converter` (worker pool, benchmark), `Files` (drop, folder walk, save). Target: no file above 500 lines.
- [ ] Remove `ops`, `context` and `Signals` from tools. `Addons.setEnabled` returns the addon and the operator dispatches `addonToggled`. `Ifc.entity( pick )` takes the pick as an argument.
- [ ] Move `viewer/events.js` to `src/events.js`: the one place where viewer callbacks become signals.
- [ ] Break the cycle: `context` and `store` read tools; tools do not import them.

### Step 6. Modules and addons

- [ ] Add `module.js` to each module. `modules/index.js` lists them. `registerOperators` reads that list.
- [ ] Addons export the same object. Remove `collectExports`. Convert the 4 repository addons and `hello-world`.
- [ ] One ribbon format. A button takes its label from the operator.
- [ ] Move `dropbox` and `profiling` to `addons/`. The drop handler asks registered handlers instead of naming `ops.Dropbox`.
- [ ] Move `code.scripting` to `tool/Script.js`.
- [ ] One name per module (finding 4, names).

### Step 7. Shell and panels

- [ ] Add `Panel` to the full flavour. Convert the panels as each module is touched.
- [ ] Split `gui.js` into `shell/ribbon.js`, `shell/panels.js`, `shell/progress.js`. Remove `installFetchProgress`.
- [ ] Split the three largest UI files by section (`planning/ui.js` first). No UI file above 600 lines.

### Step 8. Documents

- [ ] `npm run docs` writes the operator and signal reference from `ops.describe()` and `signals.describe()`.
- [ ] Rewrite `architecture.md` around the 4 layer rules and one module example. Delete the hand-written tables.

### Order and risk

Steps 0 and 1 come first: everything else uses them. Steps 2, 3 and 4 give the separation of concerns and the agent catalog; do them before 5 to 7, which are structure. After step 4 a headless page and an MCP server can use every action in the product through `ops.tools()` and `ops.call()`.

The largest risk is step 2 for the addons (87 operators, most already have `operatorArgs`): their `OPTIONS` object needs real `properties`. Do it after the built-in modules, with the same test.

## Open decisions

1. **Read operators.** This plan keeps them (`kind: 'query'`) because agents need them. The other choice is the Olympus rule: reads go to tools, and agents get a small fixed set of query operators. Choose before step 2.
2. **Where signals are dispatched.** This plan says operators dispatch (the Olympus core role) and tools never do. The cost: a script that calls `bonsai.tool.Scene.setBackground()` does not refresh panels. If scripts must stay in sync, the tool dispatches and the operator does not. Choose one; today both do.
3. **Dropbox as an addon.** It needs a drop-handler hook and a way for an addon to give its client id. If Dropbox must load before the first paint, keep it built in, but still remove the 2 imports from `index.js` and `Loader.js`.

## Status

Done, with the tests that keep it:

| Step | What | Held by |
| --- | --- | --- |
| 0 | Lint clean. The layer rules are a test with a list of known violations | `tests/layers.test.mjs` |
| 1 | `params`, `description`, `kind`; one result shape; `poll()` gives a reason; `ops.describe`, `tools`, `call`, `poll`; no context argument | `tests/ops-contract.test.mjs` |
| 2 | Every operator, built-in and addon, is typed and described. Duplicates merged, names fixed | `tests/operators.test.mjs` |
| 3 | Operators open panels with `panelToggled`. The terminal uses `terminalChanged`. No panel is on the context. `tool.Files` does the DOM | layers test |
| 4 | Panels change nothing but through operators (`Project.SetModelVisible`, `DownloadModel`, `Viewer.Pick`) | layers test |
| 5 | Tools do not import the session. `Loader` split into `Loader`, `Converter`, `Drop`. Tool files are PascalCase. `events.js` is in `src/` | layers test |
| 6 | Every built-in module has `module.js`. The core imports nothing of Dropbox. `code.scripting` is `src/script/` | `tests/entries.test.mjs` |
| 7 | `gui.js` is `gui.js` plus `shell/`. Five panels extend `Panel` | |
| 8 | `docs/reference.md` is written from the code, add-on signals included | `tests/docs.test.mjs` |
| Second pass | `context/brief.js` and `bonsai.brief` removed: `Project.Describe`, `Element.Summarize` and `Viewer.SelectByClass` are query operators, and their reads are in `tool.Ifc`. `app/headless.html` gives `ops.tools()` and `ops.call()` to a parent frame. `enableAddon`, `disableAddon`, `addSignal` and `removeSignal` removed from `Bonsai`; add-ons use `bonsaiweb.addSignal( name, payload )`. `logSignals` logs names only, behind `debug`. `Library.OpenEditor` dispatches `studioSwitch` instead of a `window` event. `reviewDialog` is replaced by a `panelToggled` request | `tests/describe.test.mjs`, layers test |
| Review | The review engine is the session's `player` (`tool.ReviewPlayer`), created by the addon, not by its panel. The `Review.*` operators drive it (one class each, typed params; new: `FocusTask`, `SelectElements`, `RestoreMoment`, `RenameMoment`, `RemoveMoment`), and the addon's `register()` turns its events into `reviewState`. `reviewCommand` is removed. `KNOWN` is empty. Played in the full page on the demo project | `addons/tests/review.test.mjs`, layers test |

Not done, and why:

- **Dropbox and the profiler are still in `src/modules/`.** They are decoupled (nothing in the core imports them, and a config line turns them off), but moving them to `addons/` needs the addon build to allow more core files (`Federation`, the zip writer) and a page that loads them. That change cannot be checked without running the app in a browser.
- **Addons still load through `manifest.json` and `collectExports`.** The headless flavour must not import a panel, so an addon has to keep its operators and its panels in separate entries. A single `module.js` for an addon needs a way to say that.
- **Two ribbon formats stay.** The short form is used by `hello-world`; the full one by the four addons and the page.
- **`installFetchProgress` is moved to `shell/progress.js`, not removed.** It is what shows the wasm download in the footer, and `Loader` does not report that.
- **`Loader.js` is 800 lines, and the UI files of the addons are not split** (`planning/ui.js` is 2,933). Each is one class; a split needs the panel to be taken apart by hand.
- **Most panels do not extend `Panel` yet.** Only those that an operator opens (settings, georeferencing, dropbox, profiler, terminal) do; the others have no toggle to follow.
- **`Element.Summarize` is a fourth name next to the plan's three.** `Element.Describe` already existed with property values for the panel; the summary (names only) stays a separate, smaller query.
- **The app was not run in a browser.** Tests, lint and both builds pass.
