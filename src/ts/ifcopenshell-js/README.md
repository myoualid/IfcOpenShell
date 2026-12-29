# ifcopenshell

> **This is part of IfcOpenShell JS (HorsePower), a community build of IfcOpenShell.** It is not an official release, and parts of it are experimental. On npm it is `@aeco-dev/ifcopenshell`; `ifcopenshell` is the official package.
>
> Compared with v0.9.0, it has:
>
> - `util` and `api`, translated from the Python code ([PR 9968](https://github.com/IfcOpenShell/IfcOpenShell/pull/9968), open);
> - a lazy open ([PR 10427](https://github.com/IfcOpenShell/IfcOpenShell/pull/10427), open);
> - undo and redo, with the transactions of the C++ library (the C++ is in upstream, [PR 10592](https://github.com/IfcOpenShell/IfcOpenShell/pull/10592), merged; no PR yet for the methods in TypeScript);
> - `.ifcdata` files of [Bloody IFC](https://github.com/myoualid/bloody-ifc), read with the plugin `format/ifcdata` (no PR yet);
> - `toolkit`, with functions for building and infrastructure apps, and a viewer and editor page (no PR yet).
>
> [All parts, and all that is different](https://github.com/myoualid/IfcOpenShell/tree/faster-horsepower#horsepower).

TypeScript/JavaScript bindings for the IfcOpenShell WASM runtime.

IFC (Industry Foundation Classes) is the main open standard to encode our built environment in multi-faceted information models. A discipline called BIM (Building Information Modelling) that enables many novel use cases such as 3D coordination, scheduling, define handover information requirements and advanced spatial and programmatic analysis.

IfcOpenShell is the oldest and most mature open source IFC library available. It’s developed since 2011 by a community of hundreds of developers and trusted to deliver many AEC technologies that power our industry. IfcOpenShell is also taught in numerous universities and cited in hundreds of academic publications.

```ts
import * as ifcopenshell from 'ifcopenshell';
import * as ifcopenshell_geom from 'ifcopenshell/geom';

const runtime = await ifcopenshell.init();
await runtime.loadPlugin('schema', 'ifc4');
using model = new ifcopenshell.File('IFC4');
const wall = model.create('IfcWall', { Name: 'Example' });
console.log(wall.id(), wall.Name);
wall.Name = 'Updated';
```

## Bundled apps with selected plugins

Use `ifcopenshell/core` to include only the WASM plugins your app loads. This
entry requires `wasmAssets`; `ifcopenshell` keeps zero-config initialization.
Include any dependencies listed by the selected plugin entries in the manifest.

```ts
import { init } from 'ifcopenshell/core';
import * as core from '@ifcopenshell/wasm/core';
import ifc4 from '@ifcopenshell/wasm/plugins/schema/ifc4';
import ifc4Mapping from '@ifcopenshell/wasm/plugins/mapping/ifc4';
import manifold from '@ifcopenshell/wasm/plugins/kernel/manifold';

const runtime = await init({
  wasmAssets: {
    ...core,
    manifest: {
      schema: { ifc4 },
      mapping: { ifc4: ifc4Mapping },
      kernel: { manifold },
    },
  },
});
await runtime.loadPlugin('schema', 'ifc4');
await runtime.loadPlugin('mapping', 'ifc4');
await runtime.loadPlugin('kernel', 'manifold');
```

For externally served assets, import `resolveUrls` from
`@ifcopenshell/wasm/core` and pass `await resolveUrls(baseUrl)` as `wasmAssets`.
Both initialization entries share the runtime used by classes, geometry and
serializers.

## Geometry

```ts
await runtime.loadPlugin('mapping', 'ifc4');
await runtime.loadPlugin('kernel', 'manifold');
const settings = new ifcopenshell_geom.Settings();
settings.set('weld-vertices', false);
using iterator = new ifcopenshell_geom.Iterator(settings, model, {
  geometryLibrary: 'manifold',
});
if (iterator.initialize()) do {
  const shape = iterator.get()!;
  // Read shape.asTriangulationElement().geometry() here.
} while (iterator.next());
```

## ifcopenshell.util and ifcopenshell.api (experimental)

`ifcopenshell/util/<module>` and `ifcopenshell/api/<package>` are transpiled from the
Python `ifcopenshell.util` and `ifcopenshell.api` by `src/transpiler`, when the package
is built after `npm run generate`. Names are camelCase, and optional Python parameters go
into a trailing options object:

```ts
import { getProjectUnit } from 'ifcopenshell/util/unit';
import { createEntity } from 'ifcopenshell/api/root';

const unit = getProjectUnit(file, 'LENGTHUNIT');
const wall = createEntity(file, { ifcClass: 'IfcWall', name: 'Wall' });
```

`ifcopenshell/api` and `ifcopenshell/util` also give every package and module at once, as
namespaces named as in Python (`ifcopenshell/util` keeps its hand-written helpers too):

```ts
import * as api from 'ifcopenshell/api';
import * as util from 'ifcopenshell/util';

const file = api.project.createFile();
const wall = api.root.createEntity(file, { ifcClass: 'IfcWall' });
api.geometry.editObjectPlacement(file, wall, { matrix: util.placement.a2p([1, 0, 0], [0, 0, 1], [1, 0, 0]) });
const builder = new util.shape_builder.ShapeBuilder(file);
```

`src/util` and `src/api` hold the generated code (not committed). `src/helpers` holds its hand-written runtime.
See `src/transpiler/README.md` for how it is generated and tested.

## ifcopenshell/toolkit (experimental)

Functions for building and infrastructure apps, on top of `api` and `util`. Each module is its own
import, and none of them needs a page:

| Module | What it does |
| --- | --- |
| `toolkit/model` | Walls, slabs, doors, windows, beams, columns and their types, with 3D and plan shapes |
| `toolkit/placement` | Storeys, frames and the place on the map |
| `toolkit/structural` | Structural analysis models, loads, combinations and results |
| `toolkit/quantify` | Quantities from geometry, by the rules of ifc5d |
| `toolkit/cost` | Cost items with rates and totals, cash flow and earned value |
| `toolkit/schedule` | Tasks with their links and calendars, and what is built on a day |
| `toolkit/resource` | People, equipment and material, and what they cost |
| `toolkit/clash` | Clashes between elements, as IfcClash finds them |
| `toolkit/bcf` | Issues in BCF 3.0 files |
| `toolkit/diff` | What changed between two files, as ifcdiff finds it |
| `toolkit/federation` | Projects of several files: the `.ifcfed` file of Bonsai Viewer, and where each model stands |
| `toolkit/sync` | Costs, tasks and other files that follow the elements of another model |

```ts
import { quantify, editQtos, IFC4QtoBaseQuantities } from 'ifcopenshell/toolkit/quantify';

editQtos(file, quantify(file, file.byType('IfcWall'), IFC4QtoBaseQuantities));
```

## Examples

[`examples/threejs.html`](./examples/threejs.html) and [`examples/babylon.html`](./examples/babylon.html) load `ifcopenshell` and `@ifcopenshell/wasm` from the jsDelivr CDN. Serve `src/ts` over HTTP and open either page.

[`examples/ifcviewer`](./examples/ifcviewer) is a full viewer and editor. It imports its packages by name, and its `deps.js` says where they are: in `vendor/build`, which has links to the folders where the builds are made, so the page always has the last builds. `examples/ifcviewer-npm` is the same page with the packages of npm. `node scripts/link-ifcviewer.mjs` makes the links, once, and `node scripts/serve.mjs` opens the first page. For a web host, `node scripts/link-ifcviewer.mjs ship` writes both pages with their builds to `examples/ship`.

Look › Look settings has the looks of that page: Plain, Shaded, Sharp edges, Technical, Clay, Daylight and Showroom. Each option of a look can be changed there.

## Documentation

See [IfcOpenShell JS/TS documentation](https://docs.ifcopenshell.org/ifcopenshell-js.html)
