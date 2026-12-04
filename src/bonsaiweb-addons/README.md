<!-- This file was generated with the assistance of an AI coding tool. -->

# Add-ons

The built-in panels of Bonsai Web give three work modes, **Project**, **Navigate** and **View** (project, viewer, properties, spatial hierarchy, georeferencing, settings). Everything else is an add-on: a plugin that adds to the session and never changes the core. The add-ons live here, beside the core in `../bonsaiweb/`. They are not in the npm package and not in the first release; each one imports Bonsai Web the way any user of the package does.

## Setup

```sh
cd ../bonsaiweb && npm install && npm run build:local
cd ../bonsaiweb-addons && npm run setup && npm run build:local
```

`npm run setup` links `../bonsaiweb/node_modules` here, so the add-ons build and test against the same packages as the core. `index.html` is the page with every add-on: the core's example page (`../bonsaiweb/app/boot-bonsai.js`) plus the plugins of `dist/`, loaded by `boot.js`. `addons.css` holds their styles.

| Plugin | Folder | Work mode | What it adds |
|-------|--------|-----------|--------------|
| `hello-world` | `hello-world/` | Addons | The one to start from: an operation, working state its panel watches, a ribbon button, and Selection Log's api when it is loaded. |
| `selection-log` | `selection-log/` | Addons | No panel: follows the selection; its tool `SelectionLog.recent()` gives the last selections to other plugins. |
| `sequence` | `sequence/` | Planning | Work schedules: the Gantt, element tasks, progress. `sequence.*` operations; tool: `Sequence`, with the active model, schedule and task. |
| `cost` | `cost/` | Costing | Cost schedules: the cost sheet, element cost. `cost.*` operations; tool: `Cost`, with the active model, schedule and item. |
| `review` | `review/` | 4D/5D Review | Plays the work and cost schedules on the model; its moments are saved in the project. `review.*` operations. `requires` Planning and Costing; tool: `Review` (the timeline, `compareAt`, the player). |
| `library` | `library/` | Library | The IFC Library Editor: `tool.Library.library()`, `library.*` operations (undone with Ctrl+Z like everything else), and the `ifclib` command line. See [library/README.md](library/README.md). |
| `dropbox` | `dropbox/` | Project | Open and save projects in a Dropbox folder, and sync a project folder. Tool: `Dropbox`. `index.js` exports a factory: `dropbox( { clientId } )`, the app key the page ships with. |
| `profiler` | `profiler/` | View | Frame rate and render statistics over the viewport. |
| `terminal` | `terminal/` | View | The Terminal panel and the command bar: JavaScript and command lines such as `view.look TOP`, run on the session. `terminal.*` operations; tool: `Terminal`, the terminal sessions. |

`gltf-import/` is not a plugin yet: the glTF → `.ifcview` converter (the wasm build of ifcview-rs), held back from the first core release. `tests/gltf-import.test.mjs` keeps it working until an add-on gives the core the `.glb` format.

`shared/` holds what several of them use: the sheet and dialog helpers, the floating plan review window, their stylesheets. `build.mjs` builds them, and `tests/` holds their tests and their rules. The library does not know these add-ons: its tests, its types and its docs name none of them.

## Writing an add-on

Start from `hello-world/`. An add-on is a folder with an `index.js` whose default export is `definePlugin( { … } )`, and, if it has panels, a `ui.js` that only a shell loads.

1. **Import Bonsai Web as a package.** `@aeco-dev/bonsaiweb` gives `Operation`, `BonsaiError`, `definePlugin`, `typed`, the tools (`tool.Element` and the others), the storages and the path helpers. `@aeco-dev/bonsaiweb/testing` gives `testOperation` and `fakeTools`. `@aeco-dev/bonsaiweb/full` gives `Panel` and `gui`, for `ui.js` only. ifcopenshell is imported as itself (`ifcopenshell/util/element`). Never import `src/`: what an add-on needs is in the package, and if it is not, the package is what to change.
2. **Change things with operations.** An operation is a class with `static id = 'domain.verb'`, `poll( args, session )` and `execute( args, session )`. An operation takes the parts that it needs: `execute( args, { tool, state, context, ops, plugins, signals } )`. The names are the same as on a page: `state.get()`, `context.get()`, `ops.run( id, args )`, `plugins.context( id )`, `signals.emit( name, payload )`. The domain is the add-on's id in camel case: `hello-world` has `helloWorld.greet`. The arguments are the JSDoc typedef `<ClassName>Args`, and `execute` destructures them. The build and the tests write `params.js` from the typedefs (`npm run params` does it alone), and `index.js` gives the operations as `operations: typed( operations, params )`. It reads IFC data and the viewer only through `tool`, and keeps nothing on `this`. Its file (`operations.js`) imports only `Operation` and `BonsaiError`. Panels, the terminal, scripts and agents run the same operations, and each run can be undone, IFC edits included. Run one with `bonsai.ops.run( 'helloWorld.greet', { name } )` or `bonsai.ops.helloWorld.greet( { name } )`. Test one with `testOperation( Greet, { name }, { tool: fakeTools() } )`.
3. **Give your functions as tools.** `tools: { Sequence: SequenceTool }` adds `bonsai.tool.Sequence`: a class of static methods, with `this.bonsai` the session. The operations of every plugin get it, and a panel reads with it too (`this.bonsai.tool.Sequence.details( … )`). Keep the functions that need no session in their own class (`Sequence.js`) and the lookups of the session in the subclass (`tool.js`).
4. **Keep state in the session, and let the panels follow it.** Working state is `bonsai.plugins.context( id )`, changed with `bonsai.plugins.setContext( id, patch )`; what the project saves is `bonsai.plugins.setState( id, … )`. A panel watches what it shows (`this.watch( ( { context } ) => context.plugins[ id ], … )`) and never waits for a signal to refresh; an operation never tells a panel to refresh. An IFC edit raises the model's revision in `context.models`, undo included, so a panel that shows IFC data watches that. Module-level state would be shared by every session on the page.
5. **Keep per-session objects in a tool, release them in `setup`.** An object that lives as long as the session (Library's working copy, Review's player) is made by a tool on the first call and kept in a static field of that tool (`tool.Library.library()`). Each session has its own tool classes, so each has its own object. Release it in the function that `setup` returns. Never keep a table of sessions in the module (`new WeakMap()`): a layers test refuses it.
6. **One undo history.** An operation that changes something outside the state and the IFC files adds `ops.addUndo( { undo, redo } )`. Then Ctrl+Z undoes it with all the other changes. Library edits do this; there is no `library.undo`.
7. **Use other add-ons through their tools.** `tool.Sequence` is `undefined` when Planning is not loaded, so an add-on can use another when it is there. When it cannot work without one, list it in `requires`: it is installed after it, and left out (with the reason in `bonsai.plugins.list()`) when it is missing. Signals (`bonsai.signals.on`, `bonsai.signals.emit`, declared in `signals` as `[ payload type, meaning ]`) are for what happens and is not state, such as `panelRequested` to ask the shell for a panel.
8. **Build and load it.** `npm run build` builds every folder here into `dist/<name>/`, pointing `@aeco-dev/bonsaiweb` at the bundle the page loads; add `'./dist/<name>/'` to `loadPlugins` in `boot.js`.

## Build and load

```sh
npm run build          # dependencies on jsDelivr
npm run build:local    # dependencies from node_modules and linked checkouts
npm run dev            # rebuild on change
```

This writes `dist/<plugin>/index.js` and the chunks they share in `dist/shared/`, each plugin's ui among them. They import `../bonsaiweb/dist/bonsai-full.js`, the bundle the page loads, so the page and its add-ons share one Bonsai Web (`--headless` makes them import `dist/bonsai.js`). `boot.js` loads them with `loadPlugins` and passes them to `bootBonsai( document.body, { plugins } )`. A headless page never loads a plugin's ui chunk. `dist/library/ifc-library.js` is the Library Editor core alone, for pages and tools without Bonsai.

## How the plugins here use the session

- Working state (the active schedule, task or item, the review, the library being edited) is `bonsai.plugins.context( 'sequence' )`, `'costing'`, `'review'`, `'library'`. Operations change it with `setContext`; panels watch it. Other plugins read Planning's and Costing's through `active()` in their api, or watch them.
- An IFC write counts as an edit of the model (`tool.Ifc.changed( modelId )`), so Project ▸ Save writes the live file, and each operation run is one ifcopenshell transaction, so Ctrl+Z undoes it.
- What a plugin saves goes in `bonsai.plugins.setState( id, … )`: the review moments are in the project, not in the browser.
- Panels open other panels with `shell.panels.toggle( id )` and `request( id, data )`. The Gantt, the cost sheet and the 4D review ask for `window: 'plan'` in their panel spec; their ui module exports `windows: { plan }`, and the shell builds that window once.

## Tests

```sh
npm test
npm run lint
npm run params      # params.js of each add-on, from the JSDoc typedefs
```

`tests/` holds the tests and fixtures; `session.mjs` gives them a session with the fake viewer. In the tests, `@aeco-dev/bonsaiweb` is the source (`../bonsaiweb/tests/url-imports.mjs`). `make_sequence_fixture.py`, `make_cost_fixture.py` and `make_review_fixture.py` regenerate the IFC fixtures with ifcopenshell in Python.

## Planning and Costing

**Bottom, Schedule (Planning).** A Gantt of one work schedule: code, task, start, finish, duration and a bar on a shared timeline, with a dashed line for today. Summary tasks take the earliest start and latest finish of their subtasks, in italics. Critical tasks are red, milestones are diamonds, and work tasks with no element assigned are dimmed. Choosing a row selects what the task builds and uses (all subtasks for a summary row); the toolbar's focus button isolates it. The arrow keys move through the tree and expand or collapse it. Filtering by name or code, or to critical tasks, keeps each match's parents. Picking an element in the viewport highlights its tasks and expands the tree down to them.

**Right, Element tasks (Planning).** The tasks that build and use the picked element, with their schedule. Choosing one opens it in the Gantt.

**Planning in the Gantt.** The Gantt is also where the schedule is written, like a sheet of paper:

- Double-click a code, name, start, finish or days cell to type in it. Enter or leaving the cell saves, Escape puts the old value back, and Tab moves to the next cell. A new start keeps the working days, a new finish changes them, and the tasks that come after move along, as `ifcopenshell.api.sequence.edit_task_time` does. When a link holds a date where it is, the status line says so.
- **Task** (or Insert) adds a task below the active one and **Subtask** adds one inside it; either way its name is ready to type.
- **Open** (or Enter, or the icon at the end of a row) opens the task dialog: name, notes, kind of work, status, milestone, dates, the elements it builds and uses (add the 3D selection, or remove one), and the tasks it depends on. Nothing changes until Save; Cancel or Escape leaves the model as it was.
- The pencil next to the schedule list renames, retypes or deletes the work schedule, and the button beside it starts a new one. An empty model or schedule offers the first step.
- Deleting (the bin, or the Delete key) asks first in a dialog. Edits change the live IFC file; Ctrl+Z undoes them, and Project ▸ Save writes it.

**Bottom, Cost sheet (Costing).** One cost schedule as a tree: code, description, quantity and unit, rate, total in the project currency, and a bar for each item's share of the schedule total. Totals follow Bonsai: a SUM value adds up the children, category values add up the children of that category, and a unit basis prices per that many units. The summary line gives the schedule total and counts unpriced items and items linked to elements. Clicking a column header sorts each level of the tree by it. Choosing a row selects the elements it prices, with those of its nested items; the toolbar's focus button isolates them. The row tooltip shows each value's formula and the arithmetic of the total. Filtering by name or code, or to unpriced items, keeps each match's parents. The export button writes every item to CSV. Picking an element highlights the items that price it.

**Right, Element cost (Costing).** The cost items that price the picked element, with quantity, rate and total. Choosing one opens it in the cost sheet.

**Pricing in the cost sheet.** The sheet is also where the bill is written:

- Double-click a code, description, quantity or rate cell to type in it, with Enter, Escape and Tab as in the Gantt. A quantity typed on an unmeasured item is added as a count; clearing it removes it. A rate takes a number or a formula in Bonsai's syntax (`45.50`, `SUM()`, `Labour()+Material()*1.2`); a formula that does not read is refused with the reason. The status line then shows what the line comes to. An item with several quantities or rates opens its dialog instead.
- **Item** (or Insert) adds an item below the active one and **Nested** adds one inside it, with the description ready to type.
- **Open** (or Enter, or the icon at the end of a row) opens the cost item dialog: code, description and notes; quantities by kind (area, length, count…); rates as formulas, checked as you type, with a rate, a sum of nested items or a category to add; a rate from a schedule of rates, whose values are copied onto the item when you save; and the elements it prices (add or remove the 3D selection). Nothing changes until Save.
- The pencil next to the schedule list renames, retypes or deletes the cost schedule and sets its status; the button beside it starts a new one. Deleting asks first in a dialog. Edits change the live IFC file; Ctrl+Z undoes them, and Project ▸ Save writes it.

## Operations

Every operation, with its arguments, is in [../bonsaiweb/docs/reference/](../bonsaiweb/docs/reference/README.md). In short:

| Domain | Operations |
|---|---|
| `cost` | `activate`, `schedules`, `items`, `itemDetails`, `rateItems`, `productItems`, `selectItem`, `selectedProducts`, `checkFormula`; authoring: `addCostSchedule`, `editCostSchedule`, `removeCostSchedule`, `addCostItem`, `editCostItem`, `removeCostItem`, `addQuantity`, `editQuantity`, `removeQuantity`, `addValue`, `editValue`, `editValueFormula`, `removeValue`, `assignRate`, `assignProducts`, `unassignProducts`. They act on `bonsai.plugins.context( 'cost' )`'s `.model`, `.schedule` and `.item` unless their options name others. |
| `sequence` | `activate`, `schedules`, `tasks`, `productTasks`, `taskDetails`, `selectTask`, `selectedProducts`; authoring: `addWorkSchedule`, `editWorkSchedule`, `removeWorkSchedule`, `addTask`, `editTask`, `removeTask`, `editTaskTime`, `assignProducts`, `unassignProducts`, `assignPredecessor`, `editPredecessor`, `unassignPredecessor`, baselines and progress. They act on `bonsai.plugins.context( 'sequence' )`'s `.model`, `.schedule` and `.task` (STEP ids) unless their options name others. |

Authoring writes the live IFC file. Each operation is an ifcopenshell transaction. Undo and redo revert and make again its IFC changes. An operation that fails leaves the file as it was. An undo raises the model's revision in `context.models`, which the schedule panels watch.
