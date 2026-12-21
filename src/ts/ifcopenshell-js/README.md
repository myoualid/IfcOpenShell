# ifcopenshell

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

A bundler copies every WASM file that the imported modules refer to. The
`ifcopenshell` entry refers to all packaged plugins, so a bundled app ships all
of them. Use `ifcopenshell/core` to ship only the plugins that your app imports.
This entry requires `wasmAssets`; `ifcopenshell` keeps zero-config
initialization.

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

Each plugin entry is `@ifcopenshell/wasm/plugins/<kind>/<id>`, with the kinds and
ids of `ifcopenshell_plugins.json`. Also put the plugins that an entry
`depends` on in the manifest: the `igs`, `stp`, `svg` and `ttl` geometry
serializers and both `tree` plugins need `kernel: { opencascade }`.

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

## Examples

[`examples/threejs.html`](./examples/threejs.html) and [`examples/babylon.html`](./examples/babylon.html) load `ifcopenshell` and `@ifcopenshell/wasm` from the jsDelivr CDN. Serve `src/ts` over HTTP and open either page.

[`examples/vite`](./examples/vite/main.js) and [`examples/webpack`](./examples/webpack/main.js) bundle a page with `ifcopenshell/core` and the IFC4 schema plugin; each build contains two WASM files. Build this package first, then run `npm install` and `npm run build` in the example folder. Serve `vite/dist` or the `webpack` folder over HTTP.

## Documentation

See [IfcOpenShell JS/TS documentation](https://docs.ifcopenshell.org/ifcopenshell-js.html)
