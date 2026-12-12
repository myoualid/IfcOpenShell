<!-- This file was generated with the assistance of an AI coding tool. -->

# Bonsai Web Construction

Resources, planning (4D) and costing (5D) on an IFC file. The functions are headless: each one takes an ifcopenshell `File`, in the browser or in Node. The page shows the schedule, the costs and the resources of the live file in panels of the shell, with the widgets of `@aeco-dev/gui` (`schedule`, `costs`, `loads`, `cashFlowChart`), which come from the project review of Construction Protocol.

To try it: open the page, load the sample model (**Load sample**), then click **Construction › Sample plan**. A click on a task selects the products it makes; a selection in the viewer lights up the tasks that make it. A model with a work schedule shows its own plan.

The tests are `tests/apps/construction.test.ts` (the functions) and `tests/apps/construction-panels.test.ts` (the rows of the panels).

## The files

The folders have the place they will have in Bonsai Web: `src/construction/` will be `src/construction/`, and `src/shell/panels/` will be `src/shell/panels/`. To move them, copy the files and change the imports of `@aeco-dev/bonsaiweb` and `@aeco-dev/bonsaiweb/gui` to relative paths (`../plugins.js`, `../gui.js`…).

| File | What it does |
| --- | --- |
| `src/construction/calendar.ts` | Work days and holidays. `addWorkCalendar` and `readCalendar` write and read an `IfcWorkCalendar`. `calendarOf( task )` finds the calendar of a task |
| `src/construction/planning.ts` | Work schedules, the task tree, the links between tasks (`IfcRelSequence`), the outputs of a task (`IfcRelAssignsToProduct`), progress. `cascade` calculates the dates by the critical path method and writes each `IfcTaskTime`. `productStates` gives the state of each product on a day |
| `src/construction/resources.ts` | `IfcConstructionResource` trees, their base quantity, rates (`BaseCosts`) and work (`Usage`). A task uses resources (`IfcRelAssignsToProcess`). `resourceCost` calculates the cost of a resource |
| `src/construction/costing.ts` | Cost schedules and their item tree, the quantity take-off from the quantity sets of the products, the totals, the cash flow per month and the earned value |
| `src/construction/ifc.ts` | What the modules share: quantities and durations |
| `src/construction/index.ts` | All the functions |
| `src/shell/panels/schedule.ts` | The Schedule panel: the Gantt chart of the work schedule, linked to the selection |
| `src/shell/panels/costs.ts` | The Costs panel: the cost plan and the cash flow |
| `src/shell/panels/resources.ts` | The Resources panel: the load of each resource, week by week |
| `src/shell/panels/plan-rows.ts` | The rows of the widgets, from the IFC file |
| `src/plugin.ts` | The plugin: the three panels and the Construction tab of the ribbon |
| `src/sample.ts` | The sample plan: `samplePlan( file )`, and the operation of the ribbon |
| `src/main.ts`, `index.html` | The page: the shell of the apps with the plugin |
| `src/index.ts` | The package: the functions of `src/construction/` |
| `dist/` | The build (not in git): `index.js` (the package), `types/`, `main.js` (the page) |
| `package.json`, `tsconfig.json` | The package `@aeco-dev/construction` and its declarations |

## Build and package

1. In `src/bonsaiweb`, run `npm run build`. It writes `dist/`.
2. In `apps/construction`, run `npm pack`. It builds again and writes `aeco-dev-construction-<version>.tgz`.
3. In an app, run `npm install <path to the .tgz>` and `npm install @aeco-dev/ifcopenshell`, the only dependency.

```ts
import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import { addTask, addWorkSchedule, cascade, linkTasks } from '@aeco-dev/construction';

const file = new ifcopenshell.File( 'IFC4' );
const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-04' } );
const walls = addTask( file, { schedule: plan, name: 'Walls', duration: 5 } );
const roof = addTask( file, { schedule: plan, name: 'Roof', duration: 3 } );
linkTasks( file, walls, roof );
cascade( file, plan );   // Walls: 2027-01-04 to 2027-01-08, Roof: 2027-01-11 to 2027-01-13
```

## What comes from ifcopenshell

The modules use `@aeco-dev/ifcopenshell/api` to make and edit the entities, and `util` to read them:

| Module | api | util |
| --- | --- | --- |
| `src/construction/calendar.ts` | `sequence` (work calendar, work times, recurrence), `control` | `sequence.deriveCalendar` |
| `src/construction/planning.ts` | `root`, `sequence` (task, task time, outputs) | `sequence` (root, nested and parent tasks, outputs, tasks of a product) |
| `src/construction/resources.ts` | `resource`, `sequence.assignProcess`, `cost` (rates), `unit` | `resource.getNestedResources`, `cost.calculateAppliedValue`, `sequence.getTaskResources` |
| `src/construction/costing.ts` | `root`, `cost` (items, quantities, values, formulas, take-off), `control` | `cost` (items, total quantity, applied values, assignments) |

The JS port of ifcopenshell cannot do these yet: each function writes or reads a date or a duration through `util/date`, which is not transpiled, or needs `networkx`. The modules do them:

| Not available | Instead |
| --- | --- |
| `sequence.addWorkSchedule`, `cost.addCostSchedule` | `root.createEntity`, and the date as text |
| `sequence.editTaskTime`, `editWorkTime`, `resource.editResourceTime` | The attribute, as text |
| `sequence.assignSequence`, `assignLagTime`, `editSequence` | An `IfcRelSequence` and an `IfcLagTime` |
| `sequence.cascadeSchedule`, `recalculateSchedule`, `util/sequence` day maths | `schedule` and `cascade` (critical path method), and the day maths of `src/construction/calendar.ts` |
| `resource.calculateResourceWork`, `calculateResourceUsage` | `workHours` and `resourceCost` |

When the transpiler supports these functions, use them and delete the module code.

## Rules

- Dates are days, `'YYYY-MM-DD'`. Durations, lags and float are work days. A work day has 8 hours.
- A cost item with values has the total quantity × the sum of its applied values. A cost item with no value has the sum of its children.
- `cascade` calculates the leaf tasks. A parent task goes from the first start to the last finish of its children. A link to a parent task has no effect.
- A root resource is declared in the `IfcProject`: the file needs one. Labour, crews and equipment have a time quantity, not a count: give the size of a crew in its work (`setWork`).
- The cash flow and the earned value use the cost items that control tasks. The total of an item is divided between its tasks by work days.
