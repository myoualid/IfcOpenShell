<!-- This file was generated with the assistance of an AI coding tool. -->

# ifcviewer-web

> **This is IfcViewer (HorsePower), a community build of IfcViewer and part of the HorsePower Pack.** It is not an official release, and parts of it are experimental. Compared with v0.9.0, the web viewer has:
>
> - grids, fog, axes and marks for the origin and the survey point ([PR 9977](https://github.com/IfcOpenShell/IfcOpenShell/pull/9977), open);
> - more ways to draw, with materials, shadows, a sky and path tracing (no PR yet);
> - surface patterns, shadows that get softer with the distance, haze, and the colour of the sun, contrast and saturation (no PR yet);
> - many objects placed in one call, shapes from the page with smooth normals, and a lower resolution for more speed (no PR yet);
> - speed: what you cannot see is not drawn while the view moves, up to 8 times as fast as `0.0.3-horsepower` ([measured](npm/README.md#speed), no PR yet);
> - measuring, snapping, section planes, moves, assemblies, images and touch (no PR yet);
> - fixes for depth, section faces, large selections and the canvas size (no PR yet).
>
> `npm install @aeco-dev/viewer` gives the version of this branch, `0.0.4-horsepower`.
>
> [All that is different in the viewer](https://github.com/myoualid/IfcOpenShell/tree/ifcviewer-horsepower#ifcviewer-horsepower).

WebAssembly build of the IfcViewer core. Emscripten compiles `IfcViewerCore` into `IfcViewerWeb.js` and `IfcViewerWeb.wasm`. `web/ifcviewer.js` is plain JavaScript: the build copies it next to those files. It is not compiled.

The result is a static site. Serve the build directory over `http://localhost` (WebGPU needs a secure context) and open it in Chrome or Edge.

This build is separate from `@ifcopenshell/wasm`. It does not use `nix/build-all.py`.

## How geometry works

The web viewer does not tessellate IFC. OpenCASCADE and IfcGeom stay in the desktop build. What wasm loads is a baked sidecar, a `.ifcview` (format version 19, `src/ifcviewer/IfcViewFormat.h`). The page checks the first 12 bytes (`magic`, version, endian) and refuses a file from another version. `web/ifcviewer.js` passes that version as `sidecarFormatVersion`.

Baking happens once, on the desktop. The geometry iterator emits one mesh per unique shape and one instance per placed product. Vertices are stored in the mesh's local coordinates and quantized to 12 bytes:

| Bytes | Field |
|---|---|
| 0–5 | Position, three `uint16` values in `[0, 1]` across that mesh's local AABB |
| 6–7 | Normal, two `int8` values, octahedral encoding |
| 8–11 | Color, four `uint8` values |

The vertex shader expands the position with the mesh AABB and decodes the normal. A mesh used many times is stored once; each placement is an instance. On disk an instance is a mesh id, an object id, a `double` translation, and a `float` 3×3 linear part. The full float matrix is built at load, after the federation false origin, the model transform, and the model's `IfcMapConversion` have been applied, so large survey coordinates stay exact until they are cancelled down to viewport size.

Meshes above 500 triangles also get a second index list, LOD1, from meshoptimizer (about a quarter of the triangles, stopped if the error passes 20% of the mesh size), drawn when the object is under 30 pixels in radius. LOD1 reuses the same vertices. A mesh with no LOD1 is drawn at full resolution at every distance.

Before the file is written, meshes are sorted by a 3D Morton code of their centroids and packed into chunks of at most 4 MB of vertex bytes (`ChunkPlanner`). That order is stored in a chunk table of contents. The loader must not recompute it: the float Morton codes are not bit-identical between the x86 baker and the wasm loader, and a recomputed plan would split a chunk across the file. Each chunk is then two independent zstd frames, vertices and indices, so one HTTP Range (or one `Blob.slice`) fetches one chunk.

The file, after the 12-byte header and a `uint64` geometry-section length, is:

1. Geometry section. One pair of zstd frames per chunk.
2. Geometry metadata, one zstd frame: mesh dictionary, instances, coordinate operation, chunk table. The loader finishes this before it can request any chunk, and it is what first paint waits on.
3. Element metadata, one zstd frame: element table and string table (id, GlobalId, name, type). Used for picking and the object list, never for drawing. The web loader fetches it lazily, per model, the first time something asks for objects.

At runtime `load_ifcview_from_source_c` never copies the file into the wasm heap. `web/ifcviewer.js` reads ranges from a picked `File` or from a remote URL. Metadata sets up instances, AABBs, and culling immediately. Each frame the camera asks for the chunks it can see; at most six are in flight, so the first ones finish and paint instead of the connection being split across the whole model. A finished chunk is decompressed and uploaded into a GPU buffer pool. Chunks that fall out of view can be evicted and fetched again. `addUrl(url, { cache: true })` writes those same ranges into the origin private file system, so a later visit that already has the bytes issues no geometry requests.

What is drawn is chosen on the CPU for each frame (`cullModelCpuCompute`). An object is left out when it is off screen, too small, or cut away by a section plane. While the camera moves, it is also left out when something hides it: a depth picture of a frame just before, 640 pixels wide, is read back for that (HiZ). When the camera rests, all is drawn again, so nothing that this gets wrong stays away.

A mesh of 2,048 triangles or more is tested in pieces. When its chunk arrives, `makePieces` puts its triangles in an order in which each 512 lie close together, and keeps their boxes. Only the pieces that show are drawn. An object of 100 triangles or more gets indexed calls of its own (`drawChunk`), so the GPU computes the corners that its triangles share once. The smaller ones of a chunk go together in one call. The looks with lines fill the picture that they find their lines in (ids, normals and depth) while the model is drawn, not in a second pass.

The link step embeds `sample.ifcview` and `bunny.ifcview`. The viewer starts empty; `create( { showSample: true } )` or `loadSample()` draws the sample, and `create( { showSample: 'bunny' } )` or `loadSample( 'bunny' )` draws the bunny. `sampleFile( name )` gives one as a File, for a host that adds models itself. `bunny.ifcview` is made from `bunny.ifc` by the viewer itself: open the IFC in Bonsai Web and keep the `.ifcview` that the viewer writes. Regenerate the sample with `python make_sample.py` from this directory. The script writes a small IFC (a slab, a wall, and a beam) and a georeferenced pair, then runs the desktop `sidecar_bake` tool. Point `SIDECAR_BAKE` at that binary when it is not at `build-viewer/ifcviewer/sidecar_bake`. Changing `sample.ifcview` relinks the wasm.

## What you get

After a successful build, `build-web/` contains:

| File | Role |
|---|---|
| `IfcViewerWeb.js` | Emscripten module. Defines `createIfcViewer`. |
| `IfcViewerWeb.wasm` | The viewer. |
| `ifcviewer.js` | Copy of `web/ifcviewer.js`. Load this after `IfcViewerWeb.js`. |
| `index.html`, `embedded.html`, `scripting.html`, `IfcViewerWeb.html` | Example pages. |

## Prerequisites

- CMake 3.21 or newer, Ninja, and Git (CMake fetches zstd and meshoptimizer on the first configure).
- An activated Emscripten SDK. A checkout that has already built the IfcOpenShell wasm toolchain has one at `build/Windows/wasm/emsdk`.
- Eigen 3.3.9 or newer, header-only. Point CMake at `Eigen3Config.cmake` with `-DEigen3_DIR=...`. The wasm dependency tree ships it at `build/Windows/wasm/install/eigen-install-3.4.0/share/eigen3/cmake`.
- `sample.ifcview` in this directory. The link step embeds it. Regenerate it with `python make_sample.py` when it is missing. That script needs the Python `ifcopenshell` package and the desktop `sidecar_bake` tool.

## Windows

From the repository root, in PowerShell. `emsdk_env.sh` is not usable here: its `PATH` is POSIX-only and will not launch `emcmake.bat`.

`EMSDK_PYTHON` has to be the SDK's `python.exe`. If MSYS2 is earlier on `PATH`, `emcmake.bat` otherwise calls that `python`, which rewrites the Windows path to `emcmake.py` and CMake never starts.

The first configure also clones zstd and meshoptimizer. CMake records the first `git` it finds, and `C:\msys64\usr\bin\git.exe` cannot clone HTTPS when CMake launches it (`remote helper 'https' aborted session`). Git for Windows and the non-MSYS CMake have to come before MSYS on `PATH`. `-DGIT_EXECUTABLE` replaces a cache entry that already points at the MSYS git.

```powershell
$root = (Get-Location).Path
$emsdk = Join-Path $root "build\Windows\wasm\emsdk"
$emscripten = Join-Path $emsdk "upstream\emscripten"
$env:PATH = "C:\Program Files\Git\cmd;C:\Program Files\CMake\bin;$emsdk;$emscripten;$(Join-Path $emsdk 'upstream\bin');" + $env:PATH
$env:EMSDK = $emsdk
$env:EMSCRIPTEN = $emscripten
$env:EMSDK_PYTHON = (Get-ChildItem (Join-Path $emsdk "python\*_64bit\python.exe") | Select-Object -First 1).FullName

$eigen = Join-Path $root "build\Windows\wasm\install\eigen-install-3.4.0\share\eigen3\cmake"
emcmake.bat cmake -S src/ifcviewer-web -B build-web -G Ninja "-DEigen3_DIR=$eigen" "-DGIT_EXECUTABLE=C:/Program Files/Git/cmd/git.exe"
ninja -C build-web
```

Later edits to C++ only need `ninja -C build-web`. An edit to `web/ifcviewer.js` or an example page is copied on the next ninja run and does not relink the wasm.

That same ninja run publishes the linked module. `IfcViewerWeb.js` and `IfcViewerWeb.wasm` are copied into `src/ifcviewer-web/web/`. When the bonsaiweb checkout sits next to this repo, the same two files plus `ifcviewer.js` are copied into `IfcOpenShell-bonsaiweb/src/bonsaiweb/vendor/@ifcopenshell/viewer`. A missing vendor directory is skipped. Reconfigure with `-DIFCVIEWERWEB_BONSAIWEB_VENDOR_DIR=` to turn that copy off, or point it somewhere else.

## Examples

The pages under `web/` load `IfcViewerWeb.js` from that same folder. After `ninja -C build-web` the module is already there:

```powershell
python -m http.server --directory src\ifcviewer-web\web 8080
```

Open `http://localhost:8080/`. `IfcViewerWeb.js` and `IfcViewerWeb.wasm` are build output and are gitignored.

## Linux and macOS

```bash
source /path/to/emsdk_env.sh
emcmake cmake -S src/ifcviewer-web -B build-web -G Ninja \
    -DEigen3_DIR=/path/to/eigen3/cmake
ninja -C build-web
```

Configure through `emcmake`. A non-Emscripten toolchain stops with an error.

## Serve the build directory

`build-web/` is the same site, with the pages copied next to the wasm. Use it when you do not want the module inside `web/`:

```powershell
python -m http.server --directory build-web 8080
```

Open `http://localhost:8080/`.

## Tests

The Playwright smoke tests serve `build-web` and need a system Chrome.

```powershell
Set-Location src\ifcviewer-web\tests
npm install
npm test
```

`npm test` runs only the specs that your change can affect (`affected.mjs`):

- A changed spec runs.
- A file with its own specs runs them. The map is `AREAS` in `affected.mjs`. For example, the render passes run `features`, `snapshot` and `background`.
- A change in `ifcviewer.js`, `main_web.cpp` or `ViewportCore` runs the specs that call the API it reaches: C++ function, then C export, then `ifcviewer.js` member, then the specs that call that member.
- `smoke.spec` always runs.
- All specs run when the script cannot tell. Examples are a change in the render loop, in a helper that no API member names, in the test server, or in a file that is not in the map. The script prints the reason.

When to run all specs:

- `npm run test:all` runs every spec. Run it before you open or update a pull request, and after a rebase.
- `npm run test:branch` runs the specs for all the changes on the branch.
- `node affected.mjs --dry` shows the selection and runs nothing.
- Arguments after `--` go to Playwright.

When you add a spec for a file that has no spec yet, add the file to `AREAS`.

`WEB_BUILD_DIR` overrides the build directory. The default is `build-web` at the repository root.
