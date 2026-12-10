<!-- This file was generated with the assistance of an AI coding tool. -->

# Distribution

With a bundler (Vite, webpack) or in Node:

```sh
npm install @aeco-dev/bonsaiweb @aeco-dev/ifcopenshell
```

`@aeco-dev/ifcopenshell` (IfcOpenShell with its wasm, and features that upstream does not have yet) is a peer dependency: the app installs it, so the app, Bonsai Web and each plugin use one copy. The viewer (`@aeco-dev/viewer`) and the gui (`@aeco-dev/gui`) are built into the package: the app does not install them. A plugin or an app that makes its own panels imports the gui from `@aeco-dev/bonsaiweb/gui`, which is the copy that the shell uses.

With no build tool, an import map gives each dependency by its name: see [A page with no build tool](#a-page-with-no-build-tool).

## The files

The package has one entry, `@aeco-dev/bonsaiweb`, and the gui at `@aeco-dev/bonsaiweb/gui`. `npm run build` writes `dist/`:

| File | What it is |
| --- | --- |
| `index.js` | The entry: everything the package exports |
| `gui.js` | The gui of the shell (`@aeco-dev/bonsaiweb/gui`) |
| `chunk-*.js` | What `index.js` loads by dynamic import on first use: the IFC layer, the shell and the gui, each built-in panel, zip code |
| `assets/viewer/` | The scripts and the wasm of the viewer (`@aeco-dev/viewer`) |
| `assets/ifc-worker.js` | The worker that makes the geometry of an `.ifc`. It holds its own copy of the ifcopenshell code, because a worker does not see the import map of its page |
| `assets/wasm/` | The wasm that the worker loads: the core, each schema and its mapping, and the kernels manifold and OpenCASCADE |

`index.js` and the chunks import `@aeco-dev/ifcopenshell` by its name. The package carries only its own code and the files of `assets/`, which only it has. The declarations are in `types/`; `types/index.d.ts` is the entry, and `types/gui/` holds those of the gui. The styles of the shell and the gui are in the shell's chunk as text, and `createShell` adds them to the page: there is no stylesheet to link.

## The assets folder

`createEngine` finds the viewer and the worker in `dist/assets/`, beside `index.js`. An app that bundles the package copies that folder to its server and gives its URL:

```ts
import { createEngine } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.body, { assets: '/bonsaiweb-assets/' } );
```

A page that reads only `.ifcview` files never loads the worker or its wasm.

## The kernels

The worker makes the geometry of an `.ifc` with manifold, and with OpenCASCADE for each element that manifold cannot convert. The `kernels` option of `createEngine` gives another list, in order:

```ts
import { createEngine } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.body, { kernels: [ 'opencascade' ] } );
```

The build copies only the default kernels to `assets/wasm/`. For another kernel, copy its wasm file from the wasm build into that folder: `ifcopenshell_plugins.json` of the build gives the name of the file.

## What loads when

| Part | When it loads |
| --- | --- |
| `index.js` and its static chunks | With the page. They hold no ifcopenshell and no GUI |
| `@aeco-dev/ifcopenshell` and its wasm | The first time the page opens an IFC file as a live file. The `@aeco-dev/ifcopenshell/wasm` of the app finds its own wasm files: the bundler copies them, Node reads them from disk, an import map points to them |
| The gui | With the shell |
| `assets/viewer/` | With an engine that has a container |
| `assets/ifc-worker.js`, `assets/wasm/` | The first time an `.ifc` streams to the viewer |

A bundler keeps only what a page imports, since no module has a side effect. `npm run size` checks the entry: what a page downloads at once, gzipped, stays within one budget and holds no dependency, no IFC layer, no shell and no panel.

## Which file for which use

An app copies to its server only the files of its use. The JavaScript of the package (`index.js`, `gui.js`, `chunk-*.js`, about 240 kB, 31 kB gzip at once) is always there; a bundler keeps only what the app imports. The sizes are those of the current build.

| Use | Files of `dist/assets/` | Files of `@aeco-dev/ifcopenshell` |
| --- | --- | --- |
| Headless in Node: open, read and edit IFC files | None | The core wasm, and the schema plugin of each file. Node reads them from `node_modules` |
| View `.ifcview` and `.ifcfed` files (Zero) | `viewer/` (1.4 MB) | None: the page loads none of its files |
| Draw an `.ifc` (Zero, Rabbit) | `viewer/`, `ifc-worker.js` (6.5 MB), and in `wasm/`: `ifcopenshell_wasm.wasm` (5.4 MB), the schema plugin of the file (2.4 to 3.2 MB), its mapping plugin (0.7 to 1.1 MB), and each kernel: manifold (0.5 MB), OpenCASCADE (29 MB) | None |
| Open the live file of a model: properties, the spatial tree, edits (Rabbit) | As above | `dist/` of the package, the core wasm and the schema plugin of the file, from its `wasm/` |
| Edit with `@aeco-dev/ifcopenshell/api` | As above | Also the modules of each `@aeco-dev/ifcopenshell/api/*` that the app imports |
| An app in a CDE (Exchange) | As Zero; `ifc-worker.js` and `wasm/` only for an `.ifc` that has no `.ifcview` in the CDE | None |

To leave out a schema, do not copy its plugins: a file of that schema then fails to open. To leave out OpenCASCADE, give `kernels: [ 'manifold' ]` ([The kernels](#the-kernels)) and do not copy its plugin: an element that manifold cannot convert then has no geometry.

## A page with no build tool

The import map gives each name that the code imports. Each path points to the files of that package, on a CDN or on your server. Give the CDN address of each package at the same version as your `package.json`:

```html
<script type="importmap">
{
	"imports": {
		"@aeco-dev/bonsaiweb": "https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/index.js",
		"@aeco-dev/bonsaiweb/gui": "https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/gui.js",
		"@aeco-dev/ifcopenshell": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/dist/index.js",
		"@aeco-dev/ifcopenshell/geom": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/dist/geom/index.js",
		"@aeco-dev/ifcopenshell/api/pset": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/dist/python/api/pset/index.js",
		"@aeco-dev/ifcopenshell/util/element": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/dist/python/util/element.js",
		"@aeco-dev/ifcopenshell/util/placement": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/dist/python/util/placement.js",
		"@aeco-dev/ifcopenshell/wasm": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/wasm/browser.js",
		"@aeco-dev/ifcopenshell/wasm/api": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.1.0/wasm/wasm/ifcopenshell_api.mjs"
	}
}
</script>
<script type="module">
	import { createEngine, createContext } from '@aeco-dev/bonsaiweb';
</script>
```

The assets stay beside `index.js`, so `createEngine` needs no option. `docs/examples/viewer.html` is such a page, with the paths into `node_modules`; `npm run test:ui` opens it.

## Browsers

The viewer needs WebGPU, and a page served over `https` or from `localhost`. In a browser with no WebGPU, `createEngine` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`, and the message says so: show it to the user.

| Browser | State |
| --- | --- |
| Microsoft Edge on Windows | Tested on each change: the browser tests (`npm run test:ui`) run in it |
| Chrome on Windows, macOS and Linux | Expected to work: it is the same engine as Edge |
| Firefox, Safari | Not tested. They work only where the browser has WebGPU turned on |
| A phone or a tablet | Not tested |

A headless engine (`createEngine( null )`) has no viewer and needs no WebGPU: it runs in any of them, in a worker and in Node. `tests/package/node.test.ts` opens an IFC file with the built package in Node.
