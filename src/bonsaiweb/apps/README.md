<!-- This file was generated with the assistance of an AI coding tool. -->

# The apps

Three apps use the package as any app does. A browser test checks each one (`tests/browser/ui/apps.spec.mjs`).

| App | What it does |
| --- | --- |
| Zero | A viewer. It opens `.ifcview` and `.ifcfed` files with no IfcOpenShell. For an `.ifc`, the worker makes the geometry, and no live file opens |
| Rabbit | An editor. Each model draws with no live file. The user opens the live file of the models to edit. The **Review** group writes the description of the selected elements |
| Exchange | Zero in a CDE. The person who uploads a file also sends its `.ifcview`. The other users get that `.ifcview` and do not make the geometry again |

## Run them

1. Build the local `@aeco-dev/ifcopenshell` package ([Contributing](../docs/contributing.md#local-dependencies)).
2. In `src/bonsaiweb`, run `npm run build`, then `npm run serve`.
3. Open `/` on that server: the entry page links the three apps and the docs. The publish workflow puts the same page on GitHub Pages, at `bonsaiweb/`.

`npm run dev` builds again after each change.

## The files

| File | What it does |
| --- | --- |
| `*/index.html` | The import map, and `main.js` |
| `*/main.ts` | The app: its title, its ribbon, its storage |
| `shared/boot.ts` | `bootApp( container, options )`: the shell, the engine, the context, and the tasks below |
| `shared/remote.ts` | Gets the file of `?src=` |
| `exchange/cde.ts` | The storage and the view cache of the CDE |
| `files/` | The sample model and the images. The tests use them too |

`npm run build` compiles each `.ts` file of `apps/` to the `.js` file beside it. The `.js` files are not in git.

## What `bootApp` adds

| Task | How |
| --- | --- |
| Save | To a file on the disk (`fileSystemStorage`). Exchange saves to the CDE |
| Recovery | `autosave` to the private storage of the browser. On the next visit, the page offers the copy. Exchange has no recovery |
| Geometry cache | `opfsViewCache()`: the next open of the same `.ifc` draws at once |
| Shared links | `?src=<address>` opens that file ([File formats](../docs/formats.md#a-shared-link)) |
| `window.bonsai` | `{ shell, engine, context, lib, … }`, for the console and the tests. Example: `bonsai.lib.fitAll( bonsai.context )` |

## The CDE of Exchange

`exchange/cde.ts` calls a server that keeps files by path. GET reads a file. PUT writes a file.

| Path on the server | Contents |
| --- | --- |
| `files/<name>` | The uploaded files |
| `views/<SHA-256 of the .ifc>.ifcview` | The geometry of each `.ifc` |

| Page | Who uses it |
| --- | --- |
| `exchange/index.html` | The person who uploads. **Open** sends the file and its `.ifcview` to the CDE |
| `exchange/index.html?file=<name>` | A user who opens `files/<name>` |

The address of the server is the `cde` parameter of the page, or `../cde/`. For a real CDE, change `cdeStorage` and `cdeViewCache`.

## Add a button

1. In `main.ts` of the app, add a group to the ribbon: `{ ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, group ] }`.
2. Give each button an `operation` and its `args`. [Build an app with the shell](../docs/guides/shell.md#your-own-ribbon) has an example.
3. Run `npm run build`, then reload the page.
