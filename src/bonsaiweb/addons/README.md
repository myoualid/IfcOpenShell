<!-- This file was generated with the assistance of an AI coding tool. -->

# Add-ons

The official Bonsai Web release has three work modes, **Project**, **Navigate** and **View**, with their built-in modules (project, viewer, properties, spatial hierarchy, georeferencing, settings, terminal). Everything else is a plugin. The plugins in this folder are not part of `dist/` and are not in the npm package.

| Plugin | Folder | Work mode | What it adds |
|-------|--------|-----------|--------------|
| `planning` | `planning/` | Planning | Work schedules: the Gantt, element tasks, progress. `Sequence`, `sequence.*` commands. |
| `costing` | `costing/` | Costing | Cost schedules: the cost sheet, element cost. `Cost`, `cost.*` commands. |
| `review` | `review/` | 4D/5D Review | Plays the work and cost schedules on the model; its moments are saved in the project. `Review`, `review.*` commands. Needs Planning and Costing. |
| `library` | `library/` | Library | The IFC Library Editor: `libraryOf( bonsai )`, `library.*` commands, the `ifclib` command line, and the Family Editor (`library/editor/studio.js`). See [library/README.md](library/README.md). |
| `dropbox` | `dropbox/` | Project | Open and save projects in a Dropbox folder, and sync a project folder. `index.js` exports a factory: `dropbox( { clientId } )`, the app key the page ships with. `dropbox.*` commands. |
| `profiler` | `profiler/` | View | Frame rate and render statistics over the viewport. |

Each folder has `index.js`, the plugin (`definePlugin`; Dropbox's is a function that returns one): its commands, events, ribbon, and `ui: () => import( './ui.js' )`. `shared/` holds what more than one of them uses: the sheet and dialog helpers, the floating plan review window, the events they share (`shared/events.js`), and their stylesheets.

Site Logistics lives in the ConstructionProtocol checkout. It used the old `bonsaiweb` global and must be ported to `definePlugin` before it loads again.

## Build and load

```sh
npm run build:addons          # dependencies on jsDelivr
npm run build:addons:local    # dependencies from node_modules and linked checkouts
npm run dev:addons            # rebuild on change
```

This writes `addons/dist/<plugin>/index.js` and the chunks they share in `addons/dist/shared/`, each plugin's ui among them. A page loads them like any plugin:

```js
import { Bonsai, Shell, loadPlugins } from '../dist/bonsai-full.js';

const plugins = await loadPlugins( [
	'../addons/dist/planning/',
	'../addons/dist/costing/',
	'../addons/dist/review/',
	'../addons/dist/library/',
	'../addons/dist/profiler/',
] );
const { default: dropbox } = await import( '../addons/dist/dropbox/index.js' );
const bonsai = new Bonsai( { container: document.body, plugins: [ dropbox( { clientId } ), ...plugins ] } );
```

`app/boot-bonsai.js` does this. A headless page never loads a plugin's ui chunk. `addons/dist/library/ifc-library.js` is the Library Editor core alone, for pages and tools without Bonsai.

## How a plugin reaches the core

A plugin gets the session in `setup( bonsai )` and in its commands (`this.bonsai`). It imports classes and helpers from the core by relative path (`../../src/core/commands.js`, `../../src/shell/panel.js`), so its source runs in node tests as it is; the build bundles a copy of them, which is harmless because none of them holds state. There is no global.

- Working state for the session (the active schedule, task or item) is `bonsai.plugins.runtime( 'sequence' )`, `'cost'`, `'library'`. Commands change it and emit `scheduleActivated` or `libraryChanged`.
- An IFC write counts as an edit of the model (`bonsai.models.touch` in `changed()`), so Project ▸ Save writes the live file.
- What a plugin saves goes in `bonsai.plugins.setState( id, … )`: the review moments are in the project, not in the browser.
- Panels open other panels with `shell.panels.toggle( id )` and `request( id, data )`. The Gantt, the cost sheet and the 4D review ask for `window: 'plan'` in their panel spec; their ui module exports `windows: { plan }`, and the shell builds that window once.

## Tests

```sh
npm run test:addons
```

`addons/tests/` holds the tests and fixtures; `session.mjs` gives them a session with the fake viewer. `make_sequence_fixture.py`, `make_cost_fixture.py` and `make_review_fixture.py` regenerate the IFC fixtures with ifcopenshell in Python.

## Planning and Costing in the example app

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

## Commands

Every command, with its arguments, is in [../docs/reference.md](../docs/reference.md). In short:

| Domain | Commands |
|---|---|
| `cost` | `activate`, `schedules`, `items`, `itemDetails`, `rateItems`, `productItems`, `selectItem`, `selectedProducts`, `checkFormula`; authoring: `addCostSchedule`, `editCostSchedule`, `removeCostSchedule`, `addCostItem`, `editCostItem`, `removeCostItem`, `addQuantity`, `editQuantity`, `removeQuantity`, `addValue`, `editValue`, `editValueFormula`, `removeValue`, `assignRate`, `assignProducts`, `unassignProducts`. They act on the cost runtime's `.model`, `.schedule` and `.item` unless their options name others. |
| `sequence` | `activate`, `schedules`, `tasks`, `productTasks`, `taskDetails`, `selectTask`, `selectedProducts`; authoring: `addWorkSchedule`, `editWorkSchedule`, `removeWorkSchedule`, `addTask`, `editTask`, `removeTask`, `editTaskTime`, `assignProducts`, `unassignProducts`, `assignPredecessor`, `editPredecessor`, `unassignPredecessor`, baselines and progress. They act on the sequence runtime's `.model`, `.schedule` and `.task` (STEP ids) unless their options name others. |

Authoring writes the live IFC file. Each command is an ifcopenshell transaction, so undo and redo revert and make again its IFC changes, and a command that fails leaves the file as it was. After an undo the plugins emit `scheduleChanged`, so the panels refresh.
