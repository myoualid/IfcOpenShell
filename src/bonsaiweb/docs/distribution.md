<!-- This file was generated with the assistance of an AI coding tool. -->

# Distribution

From npm:

```sh
npm install @aeco-dev/bonsaiweb
```

Or from a CDN, with no install and no import map:

```js
import { attachUndo, createEngine, createProject, setColor } from 'https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/index.js';
```

## The files

The package has one entry, `@aeco-dev/bonsaiweb`. `npm run build` writes `dist/`, every file at the top, so a URL relative to one module means the same from all of them:

| File | What it is |
| --- | --- |
| `index.js` | The entry: everything the package exports |
| `chunk-*.js` | What `index.js` loads by dynamic import on first use: the IFC layer, the shell, each built-in panel, zip code |
| `ifc-worker.js` | The worker that makes the geometry of an `.ifc`; the engine starts it by URL |
| `viewer/` | The scripts and the wasm of the viewer |

Serve `dist/` as it is, with the page. The declarations are in `types/`; `types/index.d.ts` is the entry. The shell's styles are in its chunk as text, and `createShell` adds them to the page: there is no stylesheet to link.

A bundler keeps only what a page imports, since no module has a side effect. `npm run size` builds four real pages with the package and gives what each downloads, gzipped, at once and on use:

| Page | What it does |
| --- | --- |
| viewer | Opens a model, fits it, selects, describes the click |
| editor | The viewer, edits with undo, and a save to a file |
| app | The full shell with its built-in panels |
| headless | Reads an IFC file with no viewer |

With no bundler, `dist/index.js` and the chunks it imports at once are the whole package without ifcopenshell, the GUI and the panels, which load on use.

## Dependencies

The bundles hold only Bonsai Web's own code. `npm run build` writes each import of a dependency as a jsDelivr URL at the installed version, and the browser fetches it when it is needed:

| Dependency | When it loads |
| --- | --- |
| `ifcopenshell` | The first time an IFC file opens. Its browser build loads its wasm by URL itself |
| `@aeco-dev/gui`, `@aeco-dev/layout` | With the shell, which also adds their stylesheets to the page |
| `@aeco-dev/viewer` | Copied into `dist/viewer/`; `createEngine` adds its two scripts to the page |

A bundler leaves those URL imports as they are, so a bundled app fetches the same files at run time.

`npm run build:local` writes the same files with each dependency from `node_modules`, for development: serve the folder that holds every checkout it points to (`npm run serve` does).

`npm run test:cdn` opens `docs/examples/headless.html` on a release build, with the dependencies from the CDN. It passes only once the dependency versions in the build are on npm.

## Browsers

The viewer needs WebGPU, and a page served over `https` or from `localhost`. In a browser with no WebGPU, `createEngine` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`, and the message says so: show it to the user.

| Browser | State |
| --- | --- |
| Microsoft Edge on Windows | Tested on each change: the browser tests (`npm run test:ui`, `npm run test:cdn`) run in it |
| Chrome on Windows, macOS and Linux | Expected to work: it is the same engine as Edge |
| Firefox, Safari | Not tested. They work only where the browser has WebGPU turned on |
| A phone or a tablet | Not tested |

A headless engine (`createEngine( null )`) has no viewer and needs no WebGPU: it runs in any of them, and in a worker.
