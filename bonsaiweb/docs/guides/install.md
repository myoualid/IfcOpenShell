<!-- This file was generated with the assistance of an AI coding tool. -->

# Install

## The packages

| Package | Install it? | What it is |
| --- | --- | --- |
| `@aeco-dev/bonsaiweb` | Yes | This library |
| `@aeco-dev/ifcopenshell` | Yes | IfcOpenShell for the browser. It is a peer dependency: the app, the library and each plugin use one copy |
| `@aeco-dev/viewer`, `@aeco-dev/gui` | No | The viewer and the GUI. They are in the library |
| `@aeco-dev/frame3dd-wasm` | Only for Frame3DD | The Frame3DD solver for `analyseFrame3dd()`, as WebAssembly. GPL-3: an optional peer dependency, not in the library |

```sh
npm install @aeco-dev/bonsaiweb @aeco-dev/ifcopenshell
```

## With Vite

1. Copy the assets folder to `public/` after each install. Make `scripts/copy-assets.mjs`:

   ```js
   import { cpSync } from 'node:fs';

   cpSync( 'node_modules/@aeco-dev/bonsaiweb/dist/assets', 'public/bonsai', { recursive: true } );
   ```

2. Add the script to `package.json`, and run `npm install` one time:

   ```json
   "scripts": { "postinstall": "node scripts/copy-assets.mjs" }
   ```

3. Make `vite.config.js`:

   ```js
   export default {
       // the packages find their wasm files beside their code: Vite must not bundle them
       optimizeDeps: { exclude: [ '@aeco-dev/bonsaiweb', '@aeco-dev/ifcopenshell' ] },
       // the code uses top-level await
       build: { target: 'es2022' },
   };
   ```

4. Give the path of the folder to the engine:

   <!-- example: install/assets -->
   ```ts
   import { createEngine } from '@aeco-dev/bonsaiweb';

   const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
   ```

Vite copies the wasm files of `@aeco-dev/ifcopenshell` itself. `npm run dev` and `npm run build` both work with this setup.

## With no build tool

An import map gives the address of each package. This page loads the packages from a CDN. The assets stay beside `index.js`, so the engine needs no `assets` option.

```html
<!DOCTYPE html>
<html>
	<head>
		<meta charset="utf-8">
		<script type="importmap">
		{
			"imports": {
				"@aeco-dev/bonsaiweb": "https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.0.0-alpha.20261213/dist/index.js",
				"@aeco-dev/bonsaiweb/gui": "https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.0.0-alpha.20261213/dist/gui.js",
				"@aeco-dev/ifcopenshell": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/dist/index.js",
				"@aeco-dev/ifcopenshell/geom": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/dist/geom/index.js",
				"@aeco-dev/ifcopenshell/api/pset": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/dist/api/pset/index.js",
				"@aeco-dev/ifcopenshell/util/element": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/dist/util/element.js",
				"@aeco-dev/ifcopenshell/util/placement": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/dist/util/placement.js",
				"temporal-polyfill": "https://cdn.jsdelivr.net/npm/temporal-polyfill@1.0.8/+esm",
				"@aeco-dev/ifcopenshell/wasm": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/wasm/browser.js",
				"@aeco-dev/ifcopenshell/wasm/api": "https://cdn.jsdelivr.net/npm/@aeco-dev/ifcopenshell@0.0.0-alpha.20261213/wasm/wasm/ifcopenshell_api.mjs"
			}
		}
		</script>
	</head>
	<body style="margin: 0">
		<div id="viewer" style="position: relative; width: 100vw; height: 100vh"></div>
		<script type="module">
			import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

			const engine = await createEngine( document.getElementById( 'viewer' ) );
			const context = createContext( engine );
			await loadModel( context, './model.ifc' );
		</script>
	</body>
</html>
```

Use the same versions as in your `package.json`. [docs/examples/viewer.html](../examples/viewer.html) is the same page, with paths into `node_modules`.

## The assets folder

| File | What it is | When the page loads it |
| --- | --- | --- |
| `viewer/` | The viewer (1.4 MB) | With an engine that has a viewer |
| `ifc-worker.js` | The worker that makes the geometry of an `.ifc` | When an `.ifc` opens with no `.ifcview` |
| `wasm/` | The IfcOpenShell wasm of the worker: the core, the schemas and the geometry kernels | With the worker |

A page that opens only `.ifcview` and `.ifcfed` files does not load the worker. The library code itself loads in parts: IfcOpenShell loads when a page first reads IFC data, and the GUI loads with the first shell.

## Geometry kernels

The worker makes the geometry with manifold. For an element that manifold cannot convert, it uses OpenCASCADE. To set another order:

<!-- example: install/kernels -->
```ts
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

// OpenCASCADE makes the geometry of each element
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/', kernels: [ 'opencascade' ] } );
await loadModel( createContext( engine ), '/model.ifc' );
```

`wasm/` has only these two kernels. For another kernel, copy its wasm file from the IfcOpenShell build into `wasm/`.

## Browsers

The viewer needs WebGPU, and a page on `https` or `localhost`.

| Browser | State |
| --- | --- |
| Edge on Windows | Tested on each change |
| Chrome | Expected to work: same engine as Edge |
| Firefox, Safari | Not tested. They work only with WebGPU on |
| Phones and tablets | Not tested |

With no WebGPU, `createEngine` throws a `BonsaiError` with the code `NOT_SUPPORTED`. Show its message to the user. A headless engine, `createEngine( null )`, needs no WebGPU.
