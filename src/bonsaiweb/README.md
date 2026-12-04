# @aeco-dev/bonsaiweb

A browser BIM library of plain data and functions. A project loads IFC models, an engine draws them in a WebGPU viewer, and the functions of each domain change them. A project saves as files that the desktop BonsaiViewer also opens. A GUI shell is optional.

```sh
npm install @aeco-dev/bonsaiweb
```

Or load it from a CDN, with no install and no import map:

```html
<script type="module">
	import { createEngine, createProject, loadModel } from 'https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/index.js';
</script>
```

## A page

```js
import { createEngine, createProject, loadModel } from '@aeco-dev/bonsaiweb';
import { selectByClass, setColor } from '@aeco-dev/bonsaiweb/object';
import { attachUndo, undo } from '@aeco-dev/bonsaiweb/undo';

const engine = await createEngine( document.getElementById( 'app' ) );
const project = createProject( engine );
attachUndo( project );

await loadModel( project, './house.ifc' );
await selectByClass( project, 'IfcWall' );
await setColor( project, undefined, '#d04040' );    // no ids: the selection
undo( project );
```

The project is one record: `project.saved` is what a project file holds, and `project.current` is what is true now. Follow a part with `subscribe( project, ( p ) => p.current.selection, fn )`. The viewer follows `project.saved`.

## A complete application

```js
import { createEngine, createProject } from '@aeco-dev/bonsaiweb';
import { attachUndo } from '@aeco-dev/bonsaiweb/undo';
import { fileSystemStorage } from '@aeco-dev/bonsaiweb/storage';
import { createShell, showProject } from '@aeco-dev/bonsaiweb/shell';

const shell = createShell( document.body, { ui, ribbon } );
const engine = await createEngine( shell.canvas );
const project = createProject( engine );
attachUndo( project );
await showProject( shell, project, { plugins: [ myPlugin ], storage: fileSystemStorage() } );
```

Link `@aeco-dev/bonsaiweb/bonsai.css` in the page. `ui` and `ribbon` are the layout and the buttons: `app/configuration/` is the example, and `app/boot-bonsai.js` the example page.

## Entries

Each entry is its own module: a page loads only what it imports.

| Import | Holds |
| --- | --- |
| `@aeco-dev/bonsaiweb` | The project, the engine, the model and view domains |
| `…/object`, `…/model`, `…/view`, `…/viewpoint`, `…/scene`, `…/measure`, `…/pointer`, `…/preferences` | One domain each |
| `…/undo` | Steps, undo and redo |
| `…/storage` | Save to a folder, the browser's private storage or a download; autosave |
| `…/ifc` | Read and write IFC data: elements, property sets, the spatial tree |
| `…/catalog` | Operations: run a function by name, and give them to an AI agent |
| `…/shell` | The GUI: layout, ribbon, panels, plugins |
| `…/testing` | A project on a fake viewer, for tests |

The bundles hold only Bonsai Web's own code. They import `ifcopenshell`, `@aeco-dev/gui` and `@aeco-dev/layout` by URL, pinned to the versions the build was made with, and the browser fetches each one when it is needed. ifcopenshell loads the first time an IFC file opens.

## Docs

- [Getting started](docs/getting-started.md)
- [Write a plugin](docs/plugins.md)
- [Architecture](docs/architecture.md)
- [Reference](docs/reference/README.md), written from the code by `npm run docs`, and the [API explorer](docs/explorer.html)
- [Distribution](docs/distribution.md)

## Development

```sh
npm run build          # dist/ and types/, dependencies on jsDelivr: what gets published
npm run build:local    # dist/ and types/, dependencies from node_modules and linked checkouts
npm run dev            # build:local on every change, with source maps
npm run serve          # serve the folder that holds every checkout a local build points to
npm run check          # tests, types, lint, sizes, docs, browser tests
```

| Script | Checks |
| --- | --- |
| `npm test` | The unit tests (Vitest), with the design rules in `tests/guards.test.ts` |
| `npm run typecheck`, `npm run lint` | TypeScript and the code style |
| `npm run size` | The gzip size of each entry against `scripts/size-budget.json` |
| `npm run docs:check` | The reference is what the code says |
| `npm run test:ui` | The example app in Microsoft Edge (Playwright) |
| `npm run test:cdn` | `docs/examples/headless.html` on a release build; needs the dependency versions on npm |

A local build uses whatever `node_modules` holds: the npm copies, or local checkouts you link in. `ifcopenshell` is linked to `../ts/ifcopenshell-js`; build its browser copy there with `npm run build:browser:local`. To also use a local viewer and gui, build them, then link all of them in one command (a second `npm link` drops the first one's links, and `npm install` drops them all):

```sh
npm link ../ifcviewer-web/npm <drawUI>/packages/gui <drawUI>/packages/layout
```

`npm run build` takes each version from `package-lock.json`, so links never leak into a release build. It warns for a linked package with no locked npm version: its URL then names the version in that checkout's `package.json`, which must be on npm.
