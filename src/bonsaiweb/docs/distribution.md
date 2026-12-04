<!-- This file was generated with the assistance of an AI coding tool. -->

# Distribution

From npm:

```sh
npm install @aeco-dev/bonsaiweb
```

Or from a CDN, with no install and no import map:

```js
import { createEngine, createProject } from 'https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/index.js';
import { setColor } from 'https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/object.js';
```

## The files

`npm run build` writes `dist/`, every file at the top, so a URL relative to one module means the same from all of them:

| File | What it is |
| --- | --- |
| `index.js` | The main entry: the project, the engine, the model and view domains |
| `<entry>.js` | `object`, `model`, `view`, `viewpoint`, `scene`, `measure`, `pointer`, `preferences`, `undo`, `storage`, `catalog`, `ifc`, `shell`, `testing` |
| `chunk-*.js` | The code that entries share. An entry imports only the chunks it needs |
| `ifc-worker.js` | The worker that makes the geometry of an `.ifc`; the engine starts it by URL |
| `bonsai.css` | The styles of the shell, the viewer overlays and the built-in panels |
| `viewer/` | The scripts and the wasm of the viewer |
| `window_wall.ifc` | The sample model that `model.loadSample` opens |

Serve `dist/` as it is, with the page. The declarations are in `types/`, one `.d.ts` beside each module; `package.json` gives each entry its own.

`npm run size` gives the gzip size of each entry with the chunks it loads at once. The main entry is about 16 kB and loads no IFC library and no GUI: ifcopenshell loads the first time an IFC file opens, and the GUI only with the shell.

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
