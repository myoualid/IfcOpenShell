<!-- This file was generated with the assistance of an AI coding tool. -->

# @aeco-dev/frame3dd-wasm

[Frame3DD](https://github.com/hpgavin/frame3dd), the static and dynamic analysis of 2D and 3D frames and trusses by Henri P. Gavin, as WebAssembly. It runs in the browser and in Node, with no server.

```js
import { runFrame3dd } from '@aeco-dev/frame3dd-wasm';

const { status, files, messages } = await runFrame3dd( input );   // the text of a .3dd input file
console.log( status, files[ 'model.out' ] );
```

`runFrame3dd( input )` runs the Frame3DD program as `frame3dd -i model.3dd -o model.out -q` does, in memory. It gives:

- `status`: the exit status of Frame3DD, 0 when the analysis ran
- `files`: the text of each file that Frame3DD writes: `model.out` (the results), `model.ifNN` (the internal forces of load case NN), and the others
- `messages`: the lines that Frame3DD printed

The input and output files are those of the [Frame3DD manual](https://github.com/hpgavin/frame3dd). Bonsai Web uses this package to analyse the structural analysis model of an IFC file.

## Licence and source

GPL-3.0-or-later, as Frame3DD and [HPGnumlib](https://github.com/hpgavin/HPGnumlib). A program that includes this package is a work under the GPL.

The package carries the whole source that makes the WebAssembly: `source/frame3dd` (Frame3DD, with its `LICENSE`), `source/HPGnumlib` (with its `LICENSE`), `build.mjs`, `index.js`. `node build.mjs` in the package builds `dist/` again from `source/`.

## This folder

This folder is in [myoualid/frame3dd](https://github.com/myoualid/frame3dd), a fork of [hpgavin/frame3dd](https://github.com/hpgavin/frame3dd). It adds only `wasm/` and `.github/workflows/wasm.yml`. The fork does not change the code of Frame3DD.

| File | What it is |
| --- | --- |
| `index.js`, `index.d.ts` | `runFrame3dd()` |
| `build.mjs` | Builds `dist/frame3dd.mjs` and `dist/frame3dd.wasm` from `../src` and `HPGnumlib/` |
| `HPGnumlib/` | The numerical library of Frame3DD, a git submodule at a fixed commit |
| `test/test.mjs` | Example B against its output in `../examples/exB_out.CSV` |

## Build and test

The build needs the [Emscripten SDK](https://emscripten.org): `emcc` on the PATH, or the folder of the SDK in `EMSDK`.

```sh
git submodule update --init
npm run build
npm test
```

The workflow `.github/workflows/wasm.yml` builds and tests each push with Emscripten 4.0.10. A manual run with `publish` puts the package on npm.
