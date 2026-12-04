# Distribution

From a CDN, with no install and no import map:

```js
import { Bonsai, Shell } from "https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/bonsai-full.js";
```

Or from npm:

```sh
npm install @aeco-dev/bonsaiweb
```

| Import | File |
|--------|------|
| `@aeco-dev/bonsaiweb` | `dist/bonsai.js` (headless) |
| `@aeco-dev/bonsaiweb/full` | `dist/bonsai-full.js` (with `Shell`) |

Either way the bundle holds only Bonsai Web's own code. `npm run build` writes every import of a package dependency as a jsDelivr URL at the installed version, and the browser fetches it when it is needed:

| Dependency | URL file |
|------------|----------|
| `@aeco-dev/gui`, `@aeco-dev/layout` | `gui.js`, `layout.js` and their stylesheets, which `Shell` adds (full only) |
| `@aeco-dev/viewer` | `dist/IfcViewerWeb.js` and `dist/ifcviewer.js`, added as `<script>` tags |
| `ifcopenshell` and the `ifcopenshell/api/*`, `ifcopenshell/util/*` modules it imports | `dist/browser/...`, the build of ifcopenshell that loads `@ifcopenshell/wasm` by URL itself |

A bundler leaves those URL imports as they are, so a bundled app fetches the same files at runtime.

The bundles have no dev dependency of their own: the signal bus is `src/core/signals.js`.

`npm run build` writes one file per flavour into `dist/`, plus the files they load by URL: `convert-worker.js` and `window_wall.ifc`. Serve `dist/` with the page.

## Browsers

The viewer needs WebGPU, and a page served over `https` or from `localhost`. In a browser with no WebGPU, `bonsai.start()` rejects with a `BonsaiError` whose code is `NOT_SUPPORTED`, and the message says so: show it to the user.

| Browser | State |
| --- | --- |
| Microsoft Edge on Windows | Tested on each change: the browser tests (`npm run test:ui`, `npm run test:cdn`) run in it |
| Chrome on Windows, macOS and Linux | Expected to work: it is the same engine as Edge. The release workflow runs the browser tests in Chrome on Linux |
| Firefox, Safari | Not tested. They work only where the browser has WebGPU turned on |
| A phone or a tablet | Not tested |

A session with `viewport: false` has no viewer and needs no WebGPU: it runs in any of them, in a worker and in Node.
