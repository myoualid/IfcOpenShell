# @aeco-dev/bonsaiweb

Browser BIM library. A session loads IFC models, draws them in a WebGPU viewer, changes them through operations, and saves them as a project that the desktop BonsaiViewer also opens. A gui shell is optional.

```sh
npm install @aeco-dev/bonsaiweb
```

Or load it straight from a CDN, with no install and no import map:

```html
<script type="module">
  import { Bonsai, Shell } from "https://cdn.jsdelivr.net/npm/@aeco-dev/bonsaiweb@0.1.0/dist/bonsai-full.js";
</script>
```

The bundles hold only Bonsai Web's own code. They import `ifcopenshell`, `@aeco-dev/gui`, `@aeco-dev/layout` and `@aeco-dev/viewer` by URL, pinned to the versions the build was made with, and the browser fetches each one when it is needed.

## Two flavours

| Import | File | Contents |
| --- | --- | --- |
| `@aeco-dev/bonsaiweb` | `dist/bonsai.js` | Headless: `Bonsai`, its operations, the viewer, save and open |
| `@aeco-dev/bonsaiweb/full` | `dist/bonsai-full.js` | All of the above, plus the gui `Shell` and `Panel` |

Everything stateful hangs from a `Bonsai` instance, so two sessions on a page share nothing, and a plugin can import classes from the bundle without making a second one. Only the full flavour imports `@aeco-dev/gui` and `@aeco-dev/layout`. ifcopenshell is a dependency, imported as any package. The tools (`tool.Element`, `tool.Pset`, `tool.Spatial`, `tool.Ifc` and the others) are classes of static methods that modules, plugins and pages share. The add-ons (planning, costing, review, library, Dropbox, profiler, terminal) are in `../bonsaiweb-addons/`, import `@aeco-dev/bonsaiweb` like any user, and are not part of the package or of the first release.

`dist/` also holds the files the flavours load by URL: `convert-worker.js` and `window_wall.ifc` (the sample model). Keep them next to the bundle.

## Headless

```js
import { createBonsai } from "@aeco-dev/bonsaiweb";

const bonsai = await createBonsai( { container: document.body } );
await bonsai.ops.run( 'model.load', { source: file } );
await bonsai.ops.object.setHidden();                           // hide the selection; undo with bonsai.ops.history.undo()
const { files } = await bonsai.tool.Federation.save();              // .ifcfed, .bonsaiweb.json, the models
```

`bonsai.ops.describe()` lists every operation. `bonsai.ops.agentTools()` gives them as tools for an agent. See [docs/getting-started.md](docs/getting-started.md) and [docs/reference/](docs/reference/README.md).

## Full

```js
import { Bonsai, Shell, fileSystemStorage, loadPlugins } from "@aeco-dev/bonsaiweb/full";

const plugins = await loadPlugins( [ "./plugins/my-plugin.js" ] );
const bonsai = new Bonsai( { container: document.body, plugins, storage: fileSystemStorage() } );
new Shell( bonsai, { ui, ribbon } );
await bonsai.start();
```

The shell adds the gui and layout stylesheets, builds its layout in the container, and moves `bonsai.viewport` into it. It needs `ui` and `ribbon`; the example is `app/configuration/config.js`, and `app/boot-bonsai.js` is the example page.

## How dependencies load

`scripts/build.mjs` turns each import of a package dependency into a URL (see `../ts/build/browser-imports.mjs`). It picks the package file through the package's `exports`, and prefers a `cdn` condition: a build of that package whose own imports are URLs too. ifcopenshell has one, `dist/browser/`, so it loads `@ifcopenshell/wasm` by itself.

The viewer's two scripts are classic scripts: the build gives their URLs too (`import url from '...?url'`), and the host adds them as `<script>` tags. The convert worker imports the same URLs as the page, so the browser reuses the cached modules.

## Examples

`app/index.html` uses the full flavour. It imports `../dist/` and has no import map. [docs/getting-started.md](docs/getting-started.md) has a headless page. For a local build (below), serve a folder that holds every checkout it points to: `src/` for ifcopenshell alone, the parent of this repo and drawUI once those are linked.

## Build

```sh
npm run build              # dist/, dependencies on jsDelivr: what gets published
npm run build:local        # dist/, dependencies from node_modules and linked checkouts
npm run dev                # build:local on every change, with source maps
npm run build -- --sourcemap
```

A local build uses whatever `node_modules` holds: the npm copies, or local checkouts you link in. `ifcopenshell` is always linked to `../ts/ifcopenshell-js`; build its browser copy there with `npm run build:browser:local`. To also use a local viewer and gui, build them, then link all of them in one operation (a second `npm link` drops the first one's links, and `npm install` drops them all):

```sh
npm link ../ifcviewer-web/npm <drawUI>/packages/gui <drawUI>/packages/layout
```

`../ifcviewer-web/npm/dist/` is filled by the viewer's CMake build when it is configured with `-DIFCVIEWERWEB_BONSAIWEB_VENDOR_DIR=<this repo>/src/ifcviewer-web/npm/dist`. `<drawUI>/packages/*` are filled by `npm run build` in drawUI.

`npm run build` takes each version from `package-lock.json`, so links never leak into a release build. It warns for a linked package with no locked npm version (`ifcopenshell`): its URL then names the version in that checkout's `package.json`, which must be on npm.
