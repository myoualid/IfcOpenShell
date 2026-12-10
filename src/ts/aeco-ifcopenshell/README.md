<!-- This file was generated with the assistance of an AI coding tool. -->

# @aeco-dev/ifcopenshell

IfcOpenShell for JavaScript, in Node and in the browser: the `ifcopenshell` JS wrapper and its WebAssembly build, in one package. It has features that the upstream packages (`ifcopenshell` and `@ifcopenshell/wasm` 0.9.0) do not have yet. When upstream has them, use upstream.

```sh
npm install @aeco-dev/ifcopenshell
```

```js
import * as ifcopenshell from '@aeco-dev/ifcopenshell';

const runtime = await ifcopenshell.init();
await runtime.loadPlugin( 'schema', 'ifc4' );
const file = ifcopenshell.open( bytes, 'model.ifc', { lazy: true } );
```

## Not in upstream

| Feature | Use | Upstream |
| --- | --- | --- |
| Lazy open | `open( bytes, name, { lazy: true } )` reads an entity when the code asks for it | PR #10427, open |
| Split schema | Each schema loads in about 85 ms and 119 MB, not 1.4 s and 1.1 GB | PR #10439, open |
| Representation id of a triangulation | `geometry.id()`: shapes that share a representation have the same id | Not proposed |
| `footprint_area` | The binding selects the overload with three numbers | Not proposed |
| Python API and utilities in JS | `@aeco-dev/ifcopenshell/api/<module>` and `/util/<module>`, made from the Python code | Not proposed |

The wasm is a non-threaded build with the geometry kernels manifold and OpenCASCADE.

## The entries

| Import | What it is |
| --- | --- |
| `@aeco-dev/ifcopenshell` | Open, read, write and query IFC files |
| `@aeco-dev/ifcopenshell/geom` | Geometry settings and the iterator |
| `@aeco-dev/ifcopenshell/serializers` | Writers of other formats |
| `@aeco-dev/ifcopenshell/api/<module>` | The Python `ifcopenshell.api` modules |
| `@aeco-dev/ifcopenshell/util/<module>` | The Python `ifcopenshell.util` modules |
| `@aeco-dev/ifcopenshell/wasm` | The wasm files and their URLs |
| `@aeco-dev/ifcopenshell/wasm/api` | The generated low-level API of the wasm |

A page with no build tool maps each entry that it uses to its file (see `exports` in `package.json`):

```html
<script type="importmap">
{ "imports": {
	"@aeco-dev/ifcopenshell": "/node_modules/@aeco-dev/ifcopenshell/dist/index.js",
	"@aeco-dev/ifcopenshell/geom": "/node_modules/@aeco-dev/ifcopenshell/dist/geom/index.js",
	"@aeco-dev/ifcopenshell/wasm": "/node_modules/@aeco-dev/ifcopenshell/wasm/browser.js",
	"@aeco-dev/ifcopenshell/wasm/api": "/node_modules/@aeco-dev/ifcopenshell/wasm/wasm/ifcopenshell_api.mjs"
} }
</script>
```

## How it is made

This package has no source of its own. `npm run assemble` in `src/ts/aeco-ifcopenshell` of [the repository](https://github.com/myoualid/IfcOpenShell) writes it into `package/` from `src/ts/ifcopenshell-js` (its `dist`) and `src/ts/ifcopenshell-wasm` (its staged `wasm`). Publish from `package/`.

License: LGPL-3.0-or-later, as IfcOpenShell.
