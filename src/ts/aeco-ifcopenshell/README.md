<!-- This file was generated with the assistance of an AI coding tool. -->

# @aeco-dev/ifcopenshell

IfcOpenShell for JavaScript, in Node and in the browser: the `ifcopenshell` JS wrapper and its WebAssembly build, in one package. It has features that the upstream packages (`ifcopenshell` and `@ifcopenshell/wasm`) do not have yet. When upstream has them, use upstream.

```sh
npm install @aeco-dev/ifcopenshell@horsepower
```

```js
import * as ifcopenshell from '@aeco-dev/ifcopenshell';

const runtime = await ifcopenshell.init();
await runtime.loadPlugin( 'schema', 'ifc4' );
const file = ifcopenshell.open( bytes, 'model.ifc' );
```

## Not in upstream

| Feature | Use | Upstream |
| --- | --- | --- |
| Lazy open | `open( bytes, name, { lazy: true } )` reads an entity when the code asks for it. For reading and editing large files: geometry on a lazily opened file throws, so open in full for geometry | PR #10427, open |
| Split schema | Each schema loads in about 85 ms and 119 MB, not 1.4 s and 1.1 GB | PR #10439, open |
| Parallel parse | A large file is parsed on several threads (threaded wasm and native) | PR #10625, open |
| Threaded wasm | `wasm-threads/`: geometry and parse on up to 16 threads | Not proposed |
| Faster geometry setup | Mapped representations in a set, mapping by a table per schema, entity filter result kept per declaration | Not proposed |

## The wasm files are gzipped

Each wasm file in the package is a `.wasm.gz` file. `init()` and `loadPlugin()` unpack it, in Node and in the browser, so a server needs no compression settings for these files. If the server sends them with `Content-Encoding: gzip`, that works too. The JavaScript files are not gzipped, because a browser cannot import a gzipped module: let the server compress them.

## Two wasm builds

`init()` uses the non-threaded wasm, which runs everywhere. The threaded wasm is faster for geometry and for the parse of large files, but needs shared memory: Node, or a browser page that is cross-origin isolated (served with the headers `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`).

```js
import * as ifcopenshell from '@aeco-dev/ifcopenshell';

const threads = globalThis.crossOriginIsolated || typeof process !== 'undefined';
const wasmAssets = threads ? await ( await import( '@aeco-dev/ifcopenshell/wasm-threads' ) ).resolveWasmAssets() : undefined;
const runtime = await ifcopenshell.init( wasmAssets ? { wasmAssets } : {} );
```

Then give the iterator its threads: `new Iterator( settings, file, { numThreads: 16 } )`. Both builds share one generated API, so the rest of the code is the same.

## The entries

| Import | What it is |
| --- | --- |
| `@aeco-dev/ifcopenshell` | Open, read, write and query IFC files |
| `@aeco-dev/ifcopenshell/geom` | Geometry settings and the iterator |
| `@aeco-dev/ifcopenshell/serializers` | Writers of other formats |
| `@aeco-dev/ifcopenshell/util`, `/util/<module>` | `ifcopenshell.util`, transpiled from Python |
| `@aeco-dev/ifcopenshell/api`, `/api/<module>` | `ifcopenshell.api`, transpiled from Python |
| `@aeco-dev/ifcopenshell/wasm` | The non-threaded wasm files and their URLs |
| `@aeco-dev/ifcopenshell/wasm/api` | The generated low-level API of the wasm |
| `@aeco-dev/ifcopenshell/wasm-threads` | The threaded wasm files and their URLs |

A page with no build tool maps each entry that it uses to its file (see `exports` in `package.json`):

```html
<script type="importmap">
{ "imports": {
	"@aeco-dev/ifcopenshell": "/node_modules/@aeco-dev/ifcopenshell/dist/index.js",
	"@aeco-dev/ifcopenshell/geom": "/node_modules/@aeco-dev/ifcopenshell/dist/geom/index.js",
	"@aeco-dev/ifcopenshell/wasm": "/node_modules/@aeco-dev/ifcopenshell/wasm/browser.js",
	"@aeco-dev/ifcopenshell/wasm/api": "/node_modules/@aeco-dev/ifcopenshell/wasm/wasm/ifcopenshell_api.mjs",
	"@aeco-dev/ifcopenshell/wasm-threads": "/node_modules/@aeco-dev/ifcopenshell/wasm-threads/browser.js"
} }
</script>
```

`util` and `api` also need `temporal-polyfill` and its dependency in the map:

```json
"temporal-polyfill": "/node_modules/temporal-polyfill/index.js",
"temporal-utils": "/node_modules/temporal-utils/dist/index.js",
"temporal-utils/protected": "/node_modules/temporal-utils/dist/protected.js",
"temporal-utils/protected-error-messages": "/node_modules/temporal-utils/dist/protected-error-messages.js"
```

## How it is made

The only source of this package is `wasm-entry/`, the files that load the gzipped wasm. `npm run assemble` in `src/ts/aeco-ifcopenshell` of [the repository](https://github.com/myoualid/IfcOpenShell) writes it into `package/` from `src/ts/ifcopenshell-js` (its `dist`) and `src/ts/ifcopenshell-wasm` (its staged `wasm`); with `AECO_WASM_THREADS_DIR` set to a threaded build, it adds `wasm-threads/`. Publish from `package/`. The workflow "Build @aeco-dev/ifcopenshell" does all of this in CI.

License: LGPL-3.0-or-later, as IfcOpenShell.
