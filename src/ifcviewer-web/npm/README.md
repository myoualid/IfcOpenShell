# @aeco-dev/viewer

WebAssembly build of the IfcViewer core from [myoualid/IfcOpenShell](https://github.com/myoualid/IfcOpenShell). This package can include viewer features that are not in [IfcOpenShell/IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell) yet.

`dist/build.json` records the fork commit and `sidecarFormatVersion`. The wasm and the `.ifcview` baker are a pair: a file baked at a different format version will be refused.

Load the Emscripten glue with a script tag so it can request `IfcViewerWeb.wasm` from the same URL directory. Leave `IfcViewerWeb.js` unbundled. Load `ifcviewer.js` after it.

```html
<script src="./node_modules/@aeco-dev/viewer/dist/IfcViewerWeb.js"></script>
<script src="./node_modules/@aeco-dev/viewer/dist/ifcviewer.js"></script>
<script>
  const build = await fetch(new URL('./node_modules/@aeco-dev/viewer/dist/build.json', import.meta.url)).then(r => r.json());
  const viewer = await IfcViewer.create({
    canvas: document.querySelector('#viewer-canvas'),
    sidecarFormatVersion: build.sidecarFormatVersion,
  });
</script>
```

The canvas element must have `id="viewer-canvas"`.

The viewer starts empty and draws only the models. `create` takes these options to draw more; each is off when it is not given:

| Option | Value | Draws |
| --- | --- | --- |
| `showSample` | `true` or `'sample'`, or `'bunny'` | A model in the wasm: the sample (a slab, a wall and a beam), or the bunny mascot |
| `grid` | `true` | The floor grid |
| `fog` | `true` or the object of `setFog` | The fade of the grid and the axes |
| `cornerAxis` | `true` | The X/Y/Z gizmo in the corner |
| `originAxes` | `true` or the object of `setOriginAxes` | The X and Y floor axes |
| `sky`, `shadows`, `ground` | `true` or the object of `setSky`, `setShadows`, `setGround` | The gradient sky, the sun shadows, the shadow ground |
| `sun` | `{ latitude, longitude, date, trueNorth }` | The key light aimed at the sun, as `setSun` does |

The setters of the same names change them later.

`viewer.setRenderMode('rendered')` shows the model path traced: the light of the sun and the sky, and what each surface passes on. The view is drawn as usual while it moves. The picture comes a moment after it holds still and gets finer up to a number of samples:

```js
viewer.setRenderMode('rendered');
viewer.setPathTracing({ samples: 256, bounces: 4, denoise: true, exposure: 1 }); // the defaults
viewer.pathTracingState(); // { on, preparing, samples, done, triangles, objects, leftOut }
```

This mode loads `pathtracer.js` and `pathtracer.wasm` on its first use, from the directory of `ifcviewer.js`. A copy of the package needs these two files beside the others.

jsDelivr serves the same pair when the version in the URL matches the published package:

```html
<script src="https://cdn.jsdelivr.net/npm/@aeco-dev/viewer@0.0.0-alpha.20261225/dist/IfcViewerWeb.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@aeco-dev/viewer@0.0.0-alpha.20261225/dist/ifcviewer.js"></script>
```

The viewer is licensed under the GNU LGPL version 3. `COPYING` and `COPYING.LESSER` from IfcOpenShell are included in the package.
