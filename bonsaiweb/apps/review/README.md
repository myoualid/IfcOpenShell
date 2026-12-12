<!-- This file was generated with the assistance of an AI coding tool. -->

# Bonsai Web Review

The project review of an IFC model, on a page of its own with no viewer. It is the review of Construction Protocol, ported to Bonsai Web. The UI is the same.

- **Construction planning**: the schedule (Gantt, with the baseline, the critical tasks and the links), the cost plan, the work orders, the resources and the works by month (cash flow). A click on a row lights everything that is linked to it in every tab. The Gantt chart and the cash flow are also PDFs.
- **Project development** and **Sales**: the tabs of the business plan of the project, when it has one: dashboard, business plan, funding, cash flow, spending, sales pace, payment plan and residences.
- **Progress**: the user enters the progress of a task. **Save in the IFC file** writes it into the model (`IfcTaskTime.Completion` and the cost to date) and into the file on the disk.

## Open a project

| Address | Opens |
| --- | --- |
| No address | The review of an empty model. **Open IFC…** in the header, or a drop on the page, opens an .ifc of the disk |
| `?src=<address of an .ifc>` | An IFC alone |
| `?project=<address of a project file>` | A project: the IFC, its business plan, and what is particular to it |
| `&select=task:<id>` | The review on an item (`task:`, `cost:`, `crew:`, `equip:`, `mat:`, `order:`) |
| `&tab=<id>` | The review on a tab |

The project file is JSON, beside the data and outside git (`ReviewProject` in `src/project.ts`): the title, the name, the addresses of the IFC and the business plan, the groupings of the schedule, the phases of the Gantt PDF, the milestones of the cash flow, and the business assumptions. The addresses in it are relative to it.

The folder `projects/` is in `.gitignore`: on one computer, it can be a link to the folder of the project files.

## How it uses Bonsai Web

- The engine has no viewer (`createEngine( null )`): `loadModel` opens the IFC as a live file, and makes no geometry.
- The data of the review is plugin data of the context (`src/plugin.ts`): the progress entered, the look (day or night, widths, columns, grouping), the currency shown, and the inputs of the business tabs. Each change is one undo step (Ctrl+Z, Ctrl+Y). The review follows the context (`subscribe`); it keeps no copy of it.
- **Save in the IFC file** is one `step`: the progress goes into the live file, and the list of progress entered empties. `exportModel` gives the IFC.
- `autosave` keeps a copy of the context in the private storage of the browser. On the next visit, the page loads the IFC from its address again, which can be newer, and `readContextData` puts the data of the review back.

## The files

| File | What it does |
| --- | --- |
| `src/main.ts`, `index.html` | The page: the project, the engine, the context, autosave, undo keys |
| `src/plugin.ts` | The data of the review in the context |
| `src/project.ts` | The project file |
| `src/progress.ts` | Progress entry and Save in the IFC file |
| `src/programme/` | The programme, the cost plan, the orders and the resources of the IFC (`readIfcProgramme`), and the linked review of a day (`reviewOf`) |
| `src/finance/` | Money, the cash flow, the cost curves, the sales plan, the formulas of the business plan, the PDF writer |
| `src/ui/review/` | The review: one file for each tab, the head, the inspector |
| `src/ui/business/` | The business tabs |
| `src/ui/dom.ts`, `tabs.ts`, `cost-curve.ts`, `gantt-print.ts` | The DOM helper, the contract of the business tabs, the cost chart, the pages of the Gantt PDF |
| `css/` | The styles of the review (as in Construction Protocol) and of the page |

The tests are `tests/apps/review-*.test.ts` and the Review test of `tests/browser/ui/apps.spec.mjs`, on `apps/files/ifc/review-programme.ifc`.
