<!-- This file was generated with the assistance of an AI coding tool. -->

# Bonsai Web Construction

Resources, planning (4D) and costing (5D) on an IFC file. The app has no GUI yet. Each function takes an ifcopenshell `File`, in the browser or in Node. A page imports only the module it uses.

The test is `tests/apps/construction.test.ts`. The page `index.html` runs `demo.ts`: it plans a small building, gives it resources and a budget, and shows the results as text.

## The modules

| File | What it does |
| --- | --- |
| `calendar.ts` | Work days and holidays. `addWorkCalendar` and `readCalendar` write and read an `IfcWorkCalendar`. `calendarOf( task )` finds the calendar of a task |
| `planning.ts` | Work schedules, the task tree, the links between tasks (`IfcRelSequence`), the outputs of a task (`IfcRelAssignsToProduct`), progress. `cascade` calculates the dates by the critical path method and writes each `IfcTaskTime`. `productStates` gives the state of each product on a day |
| `resources.ts` | `IfcConstructionResource` trees, their base quantity, rates (`BaseCosts`) and work (`Usage`). A task uses resources (`IfcRelAssignsToProcess`). `resourceCost` calculates the cost of a resource |
| `costing.ts` | Cost schedules and their item tree, the quantity take-off from the quantity sets of the products, the totals, the cash flow per month and the earned value |
| `ifc.ts` | What the modules share: assignments, nests, quantities, durations |
| `main.ts` | All the functions in one module |
| `demo.ts`, `index.html` | The page: a run on a sample building, and a link to the IFC file it writes |

## Example

```ts
import { blankIfc } from '@aeco-dev/bonsaiweb';
import { addTask, addWorkSchedule, cascade, linkTasks } from './planning.js';

const file = await blankIfc();
const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-04' } );
const walls = addTask( file, { schedule: plan, name: 'Walls', duration: 5 } );
const roof = addTask( file, { schedule: plan, name: 'Roof', duration: 3 } );
linkTasks( file, walls, roof );
cascade( file, plan );   // Walls: 2027-01-04 to 2027-01-08, Roof: 2027-01-11 to 2027-01-13
```

## Rules

- Dates are days, `'YYYY-MM-DD'`. Durations, lags and float are work days. A work day has 8 hours.
- The functions write IFC entities directly. They do not use the transpiled `ifcopenshell/api/sequence` and `util/date`, because many of those functions are not transpiled and throw.
- A cost item with values has the total quantity × the sum of its values. A cost item with no value has the sum of its children.
- `cascade` calculates the leaf tasks. A parent task goes from the first start to the last finish of its children. A link to a parent task has no effect.
- The cash flow and the earned value use the cost items that control tasks. The total of an item is divided between its tasks by work days.
