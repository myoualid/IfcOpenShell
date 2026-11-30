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

The bundles have no dev dependency of their own: the event bus is `src/core/events.js`.

`npm run build` writes one file per flavour into `dist/`, plus the files they load by URL: `convert-worker.js`, `wasm/`, and `window_wall.ifc`. Serve `dist/` with the page.
