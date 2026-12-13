<!-- This file was generated with the assistance of an AI coding tool. -->

# The apps

Nine apps use the package as any app does. A browser test checks Zero, Bunny, Model, World, Coordinate, Structural, Drawings and Review (`tests/browser/ui/apps.spec.mjs`). Node tests check Model (`tests/apps/model-example.test.ts`), Construction (`tests/apps/construction*.test.ts`) and Review (`tests/apps/review-*.test.ts`).

Each app works on a small screen too: a phone, or a tablet held upright. The rule of a small screen is the rule of the GUI (`isCompact()`). The apps with a 3D view then show the view on the whole page, and a bar at the foot opens one panel at a time: the workspace of the shell (Zero, Bunny, Construction) or `sheetBar()` (Coordinate, Structural). An app with its own layout styles its small layout with the class `is-compact` of `watchCompact()`, not with a media query of its own. `tests/browser/ui/phone.spec.mjs` checks each app at 390 × 844 pixels.

The models and data files that the apps, the docs and the tests use are in `files/`: the site has that folder too, so a page finds a file at the same address in a test and on the site. Do not put such a file in `tests/`.

| App | What it does |
| --- | --- |
| Zero | A viewer. It opens `.ifcview` and `.ifcfed` files with no IfcOpenShell. For an `.ifc`, the worker makes the geometry, and no live file opens |
| Bunny | An editor. It starts with the bunny that the viewer has in it. Each model draws with no live file. The user opens the live file of the models to edit. The **Review** group writes the description of the selected elements |
| Model | Walls, slabs, columns, beams, doors and windows of types, as in Bonsai. A wall or slab type has layers, a column or beam type a profile, a door or window type its dimensions and constituents; an edit of a type changes its elements. It draws on the plane of the storey and starts with the example house of a starter library. It uses `loadAuthoring` and `authorStep` ([README](../src/author/README.md)) |
| Coordinate | Clash sets between IFC models, on a page of its own with no shell: an example of an app with its own layout. The clash sets on the left, the viewport in the middle, the clash on the right ([guide](../docs/guides/clash.md)) |
| Structural | The structural analysis model of an IFC file over the 3D view: members, supports, loads, and the results along the members. It analyses the model after each edit, checks the members and makes a calculation report. It edits the load cases, the combinations, the loads and the supports. It starts with a choice of three examples. A page of its own with no shell ([guide](../docs/guides/structural.md)) |
| Drawings | Plans, sections, elevations and details of an IFC file as semantic SVG: each line has the GlobalId of its element. It adds texts, dimensions, labels, fills and symbols, makes schedules and 3D views, crops and aligns drawings on sheets, prints all the sheets as one PDF, and exports a folder as Bonsai lays it out. The IFC file keeps them as Bonsai does. The linework comes from the IfcOpenShell SVG serializer ([guide](../docs/guides/drawings.md)) |
| World | Tilesets of `.ifcview` tiles on a globe, from `?tileset=<address>`. No IfcOpenShell and no worker. With no address, it shows the small tileset of the tests |
| Construction | Resources, planning (4D) and costing (5D) on an IFC file: the schedule, the costs and the resources in panels ([README](construction/README.md)) |
| Review | The project review of an IFC model, on a page of its own with no viewer: programme, cost plan, resources, orders, cash flow, and the business plan of the project ([README](review/README.md)) |

## Run them

1. Build the local `@aeco-dev/ifcopenshell` package ([Contributing](../docs/contributing.md#local-dependencies)).
2. In `src/bonsaiweb`, run `npm run build`, then `npm run serve`.
3. Open `/` on that server: the entry page shows the apps as sites to choose from, with the plan of the layout of each, and links the docs. The publish workflow puts the same page on GitHub Pages, at `bonsaiweb/`.

`npm run dev` builds again after each change.

## The files

| File | What it does |
| --- | --- |
| `*/index.html` | The import map, and `dist/main.js` |
| `*/src/main.ts` | The app: its title, its ribbon, its storage |
| `*/dist/` | The build, not in git |
| `shared/src/boot.ts` | `bootApp( container, options )`: the shell, the engine, the context, and the tasks below |
| `shared/src/remote.ts` | Gets the file of `?src=` |
| `files/` | The sample model and the images. The tests use them too |

`npm run build` bundles `src/main.ts` of each app into `dist/main.js`, and `src/index.ts`, when there is one, into `dist/index.js`. The bundle has all the code of the app. `@aeco-dev/bonsaiweb` and ifcopenshell stay as imports: the import map of the page gives them. An app with a `package.json` is also a package: Construction is `@aeco-dev/construction` ([README](construction/README.md#build-and-package)).

## What `bootApp` adds

| Task | How |
| --- | --- |
| Save | To a file on the disk (`fileSystemStorage`) |
| Recovery | `autosave` to the private storage of the browser. On the next visit, the page offers the copy |
| Geometry cache | `opfsViewCache()`: the next open of the same `.ifc` draws at once |
| Shared links | `?src=<address>` opens that file ([File formats](../docs/formats.md#a-shared-link)) |
| `window.bonsai` | `{ shell, engine, context, lib, … }`, for the console and the tests. Example: `bonsai.lib.fitAll( bonsai.context )` |

## Add a button

1. In `src/main.ts` of the app, add a group to the ribbon: `{ ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, group ] }`.
2. Give each button an `operation` and its `args`. [Build an app with the shell](../docs/guides/shell.md#your-own-ribbon) has an example.
3. Run `npm run build`, then reload the page.
