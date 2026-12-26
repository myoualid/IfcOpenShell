# IfcViewerWeb

Browser build of the native WGPU viewer (`ViewportCore`) on branch **`ifcviewer-wgpu`**.

IfcViewerWeb runs the **same render path as the desktop viewer** inside WASM via WebGPU (emdawnwebgpu). Model input is **`.ifcview` sidecar bytes** (tessellation is handled by [ifcopenshell-js](../ifcopenshell-js/README.md) or offline tooling).

| | **IfcViewerWeb** | **ifcopenshell-js** |
|---|---|---|
| Branch | `ifcviewer-wgpu` | `ifcopenshell-web` |
| Renderer | WebGPU (`ViewportCore`) | — (parse + tessellate) |
| IFC parse/tessellate | No (sidecar input) | Yes (`ifcweb-core.wasm`) |
| Model input | `.ifcview` sidecar | `.ifc` STEP bytes |

See also: [API-EXTENSION.md](./API-EXTENSION.md) for load paths, code snippets, and a proposed thin JS API.

---

## Repository layout

```text
src/ifcviewer-web/          ← separate Emscripten CMake root (this folder)
  main_web.cpp              ← entry: WebViewportHost + ViewportCore
  WebViewportHost.{h,cpp}   ← canvas / surface / RAF hooks
  shell.html                ← host page (#viewer-canvas, status overlay)
  sample.ifcview            ← embedded demo geometry (IFVW sidecar)
  CMakeLists.txt

src/ifcviewer/              ← IfcViewerCore (Qt-free subset used by web build)
  ViewportCore.{h,cpp}      ← scene, pipelines, load, render
```

The web build uses its **own** `CMakeLists.txt` so the desktop tree does not need `if (NOT EMSCRIPTEN)` around Qt, OpenCASCADE, and IfcGeom.

---

## Prerequisites

| Tool | Notes |
|------|--------|
| Git branch | `ifcviewer-wgpu` |
| Emscripten | Emscripten **4.0.10+** (emdawnwebgpu remote port). SDK at `toolchains/emsdk/` (repo root). |
| Eigen3 | Header-only. Built with ifcopenshell-js WASM deps: `build/Windows/wasm/install/eigen-install-3.4.0` |
| CMake + Ninja | Standard native build tools |
| Browser | Chrome/Edge 113+ or Firefox with WebGPU (`navigator.gpu` must exist) |

---

## Monorepo layout (worktrees)

IfcViewerWeb is built from the **`ifcopenshell-wgpu`** git worktree on branch `ifcviewer-wgpu`. Sibling folders under `ifcopenshell-project/` supply dependencies:

```text
ifcopenshell-project/
  ifcopenshell-wgpu/              ← build IfcViewerWeb here (ifcviewer-wgpu branch)
    src/ifcviewer-web/            ← Emscripten CMake root (this README)
    src/ifcviewer/                ← ViewportCore sources
    build-web/                    ← configure + build output (gitignored)
  ifcopenshell-web/               ← parse + geom WASM (@ifcopenshell/ifcopenshell-js)
    src/ifcopenshell-js/          ← ifcweb-core build root
  ifcopenshell-bonsai-web/        ← Bonsai Web app shell
  ifcopenshell-js-gui/            ← @ifcopenshell/gui
  IfcOpenShell/                   ← v0.8.0 stable (no ifcviewer-web)
  toolchains/emsdk/               ← Emscripten SDK (repo root)
  files/                          ← IFC fixtures (bonsai-web publicDir)
```

If you previously built from `IfcOpenShell/build-web`, delete that stale cache before reconfiguring in `ifcopenshell-wgpu/` (see [Stale CMake cache](#stale-cmake-cache-after-moving-worktrees) below).

---

## Build (Windows)

All commands run from the **`ifcopenshell-wgpu`** repo root.

### Step 0 — activate Emscripten

Reuse the same EMSDK as `ifcopenshell-js` (must be active in **every** new shell):

```powershell
cd ifcopenshell-wgpu
. src\ifcopenshell-js\scripts\ifcweb-wasm-env.ps1
```

### Step 1 — configure (once, or after CMake changes)

**Configure** generates Ninja rules in `build-web/` (`CMakeCache.txt`, `build.ninja`). It does **not** fully compile the viewer — it records *how* to compile (Emscripten toolchain, source paths, flags, Eigen location).

Use an **absolute** path for `Eigen3_DIR` (relative paths can fail on reconfigure):

```powershell
$eigen = Resolve-Path "build/Windows/wasm/install/eigen-install-3.4.0/share/eigen3/cmake"
emcmake cmake -S src/ifcviewer-web -B build-web -G Ninja "-DEigen3_DIR=$eigen"
```

| Flag / wrapper | Purpose |
|----------------|---------|
| `emcmake` | Prepends Emscripten's toolchain file so output is `.wasm`, not a native `.exe` |
| `-S src/ifcviewer-web` | CMake source directory (this folder's `CMakeLists.txt`) |
| `-B build-web` | Out-of-tree build directory (artifacts + cache) |
| `-G Ninja` | Generate Ninja build files (fast incremental builds) |
| `-DEigen3_DIR=...` | Header-only linear algebra (required by `ViewportCore`) |

### Step 2 — build (compile + link)

**Build** runs the generated Ninja rules and produces the browser artifacts:

```powershell
cmake --build build-web
```

Equivalent: `ninja -C build-web`.

Run **step 2 only** after editing `.cpp` / `.h` files. Re-run **step 1** when `CMakeLists.txt`, embed files, or toolchain options change.

### Configure vs build (quick reference)

| Situation | What to run |
|-----------|-------------|
| First build, or deleted `build-web/` | Configure **then** build |
| Changed `ViewportCore.cpp`, `main_web.cpp`, etc. | **Build only** |
| Changed `CMakeLists.txt` or `--embed-file` | Configure **then** build |
| CMake cache points at wrong folder (see below) | Delete `build-web/`, configure **then** build |

### Output artifacts

```text
build-web/
  IfcViewerWeb.html    ← shell page (loads .js)
  IfcViewerWeb.js      ← Emscripten glue (~280 KB)
  IfcViewerWeb.wasm    ← viewer core (~1.3 MB)
```

Bonsai Web serves these at `/ifcviewer-web/` via `src/bonsai-web/vite.config.ts` (`../../build-web` relative to the bonsai-web folder).

### Stale CMake cache after moving worktrees

**Symptom:** `cmake --build build-web` fails with paths like `IfcOpenShell/build-web` or `IfcOpenShell/src/ifcviewer-web does not exist`.

**Cause:** `build-web/CMakeCache.txt` was created when the repo lived under a different worktree path.

**Fix:** close anything locking `build-web/` (IDE, terminal, antivirus), then:

```powershell
cd ifcopenshell-wgpu
Remove-Item -Recurse -Force build-web
. src\ifcopenshell-js\scripts\ifcweb-wasm-env.ps1
$eigen = Resolve-Path "build/Windows/wasm/install/eigen-install-3.4.0/share/eigen3/cmake"
emcmake cmake -S src/ifcviewer-web -B build-web -G Ninja "-DEigen3_DIR=$eigen"
cmake --build build-web
```

If delete is blocked, configure into a fresh folder and point bonsai-web at it temporarily:

```powershell
emcmake cmake -S src/ifcviewer-web -B build-web-fresh -G Ninja "-DEigen3_DIR=$eigen"
cmake --build build-web-fresh
```

Then update `src/bonsai-web/vite.config.ts` (`ifcviewerWebRoot`) or copy artifacts into `build-web/`.

### First-build gotcha: emdawnwebgpu download

The first compile fetches the **emdawnwebgpu** port from GitHub. Some Windows environments fail SSL verification (Python `urllib` or schannel revocation checks).

**Symptom:** `SSL: CERTIFICATE_VERIFY_FAILED` or `CRYPT_E_NO_REVOCATION_CHECK` during `em++`.

**Workaround — manual port seed:**

```powershell
$ports = "toolchains/emsdk/upstream/emscripten/cache/ports"
$zipUrl = "https://github.com/google/dawn/releases/download/v20251002.162335/emdawnwebgpu_pkg-v20251002.162335.zip"
$zip = "$ports\emdawnwebgpu.zip"
curl.exe -L --ssl-no-revoke -o $zip $zipUrl
Expand-Archive -Path $zip -DestinationPath "$ports\emdawnwebgpu" -Force
Set-Content "$ports\emdawnwebgpu\.emscripten_url" $zipUrl -NoNewline
ninja -C build-web
```

---

## Run the example

WASM and WebGPU require an **HTTP origin** — do not open the HTML via `file://`.

```powershell
cd build-web
python -m http.server 8080
```

Open in a WebGPU-capable browser:

**http://127.0.0.1:8080/IfcViewerWeb.html**

### Expected behaviour

1. Status overlay: `wasm loaded — waiting for WebGPU`
2. WebGPU init (adapter → device) via async callbacks
3. Pipelines build (main, HiZ, edge, pick)
4. Embedded `/sample.ifcview` loads from MEMFS
5. Canvas shows the sample model; camera auto-frames (`viewAll`)

If WebGPU is unavailable, the overlay shows: `navigator.gpu is missing`.

### Boot architecture (why RAF is in `shell.html`)

```text
shell.html
  Module.noExitRuntime = true     ← keep WASM alive after main() returns
  onRuntimeInitialized → RAF loop → Module._raf_tick_c(app_ptr)

main_web.cpp
  initWgpuAsyncWeb(callback)      ← no spin-wait; nested WGPU callbacks
  → buildPipelines / HiZ / edge / pick
  → loadSidecarFromPath("/sample.ifcview")
  → Module._app_ptr = app

raf_tick_c()
  configureSurface on resize
  core.render() when frame requested
```

The RAF loop **must** live in JavaScript, not inside Dawn-web's promise chain — otherwise the device callback stalls (especially in Firefox).

---

## Rebuild after source changes

```powershell
cd ifcopenshell-wgpu
. src\ifcopenshell-js\scripts\ifcweb-wasm-env.ps1
cmake --build build-web
# refresh browser (hard refresh if .js/.wasm cached)
```

Re-run the [configure step](#step-1--configure-once-or-after-cmake-changes) only when `CMakeLists.txt` or toolchain flags change.

---

## Embed a different sidecar at build time

In `CMakeLists.txt`, change the `--embed-file` line:

```cmake
"--embed-file=${CMAKE_CURRENT_SOURCE_DIR}/my-model.ifcview@/my-model.ifcview"
```

Then load it in `main_web.cpp`:

```cpp
g_app->core.loadSidecarFromPath("/my-model.ifcview");
```

Reconfigure and rebuild.

---

## Relationship to other viewers

```text
Desktop (Qt)          ifcviewer-wgpu branch
  ViewportWindow  →     ViewportCore  ←── shared
  wgpu-native           emdawnwebgpu (browser)

ifcopenshell-js (WASM)  →  parse + tessellate → .ifcview sidecar
IfcViewerWeb (browser)  →  load sidecar → ViewportCore
```

Long-term integration options:

1. **Sidecar-first** — tessellate on desktop or CI, serve `.ifcview` to the browser (fastest path today).
2. **Direct mesh feed** — tessellate with `ifcopenshell-js`, push `MeshChunk` / `InstanceChunk` into `ViewportCore` (API exists; web glue pending).
3. **Remote streaming** — `emscripten_fetch` + HTTP Range on `.ifcview` (planned; `-sFETCH=1` already enabled).

---

## ifcweb-core WASM (parse + tessellate)

Built from the sibling **`ifcopenshell-web`** worktree (`src/ifcopenshell-js/`). Bonsai Web serves it at `/wasm/`.

### Configure vs build

Same split as IfcViewerWeb above: **configure** writes Ninja rules; **build** compiles/links artifacts.

| Situation | What to run |
|-----------|-------------|
| First build, or deleted `build-ifcweb-wasm/` | `build_wasm.ps1 -BuildModular` (configure + build) |
| Changed C++ under `ifcopenshell-js/cpp/` or IfcGeom | **Build only** — `build_wasm.ps1 -BuildModular` (skips configure if cached) |
| Changed `CMakeLists.txt` or kernel flags | `build_wasm.ps1 -BuildModular -Reconfigure` |
| Need browser/V8-safe binary (IFC upload in bonsai-web) | **Link-only optimize** — see below |

### Fast vs browser-ready links

Default `build_wasm.ps1` uses **link `-O0`** for fast incremental builds (~seconds to relink). That produces a WASM module that **does not compile in Chrome/V8** (`local count too large` on unoptimized OCCT/CGAL).

For **browser use**, run a **slow link** once (objects already compiled; only the final emcc link runs wasm-opt):

```powershell
cd ifcopenshell-bonsai-web
.\scripts\build-ifcweb-core.ps1 -Browser -Reconfigure
# or: cd ifcopenshell-web\src\ifcopenshell-js
#     .\build_wasm.ps1 -BuildModular -LinkOptimize 2 -Reconfigure
```

Expect **tens of minutes to over an hour** on Windows with no console output during the link step — this is normal, not a hang. Do **not** run post-hoc `wasm-opt` on the `.wasm`; it fixes compile but breaks runtime (`memory access out of bounds`).

Quick headless check after any build:

```powershell
cd ifcopenshell-bonsai-web\src\bonsai-web
npm run test:wasm
```

### Output artifacts

```text
ifcopenshell-web/src/ifcopenshell-js/wasm/
  ifcweb-core.js
  ifcweb-core.wasm    # ~20 MB when link-optimized for browser
  manifest.json
```

Prebuilt copies may exist under `ifcopenshell-bonsai-web/src/bonsai-web/docs/embed/wasm/` for docs/smoke tests.

---

## Status

Experimental. Not merged to `v0.8.0` at time of writing. See project release notes in `ifcopenshell-project/03_comms/Articles/`.
