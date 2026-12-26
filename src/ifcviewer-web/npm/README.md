# @aeco-dev/viewer

> **This is IfcViewer (HorsePower), a community build of IfcViewer and part of the HorsePower Pack.** It is not an official release, and parts of it are experimental. Compared with v0.9.0, the web viewer has:
>
> - grids, fog, axes and marks for the origin and the survey point ([PR 9977](https://github.com/IfcOpenShell/IfcOpenShell/pull/9977), open);
> - more ways to draw, with materials, shadows, a sky and path tracing (no PR yet);
> - surface patterns, shadows that get softer with the distance, haze, and the colour of the sun, contrast and saturation (no PR yet);
> - many objects placed in one call, shapes from the page with smooth normals, and a lower resolution for more speed (no PR yet);
> - measuring, snapping, section planes, moves, assemblies, images and touch (no PR yet);
> - fixes for depth, section faces, large selections and the canvas size (no PR yet).
>
> [All that is different in the viewer](https://github.com/myoualid/IfcOpenShell/tree/ifcviewer-horsepower#ifcviewer-horsepower).

<!-- This file was generated with the assistance of an AI coding tool. -->

WebGPU IFC viewer for the browser. It is the WebAssembly build of the IfcViewer
core from [myoualid/IfcOpenShell](https://github.com/myoualid/IfcOpenShell)
(`src/ifcviewer-web`), and it shows `.ifcview` files. This package can have
viewer features that are not in
[IfcOpenShell/IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell) yet.

```sh
npm install @aeco-dev/viewer
```

## Usage

`IfcViewerWeb.js` requests `IfcViewerWeb.wasm` from the same URL directory, so
serve `dist/` as static files and do not bundle `IfcViewerWeb.js`. Load
`ifcviewer.js` after it.

```html
<canvas id="viewer-canvas"></canvas>
<script src="./node_modules/@aeco-dev/viewer/dist/IfcViewerWeb.js"></script>
<script src="./node_modules/@aeco-dev/viewer/dist/ifcviewer.js"></script>
<script type="module">
  const build = await fetch('./node_modules/@aeco-dev/viewer/dist/build.json').then((r) => r.json());
  const viewer = await IfcViewer.create({
    canvas: document.querySelector('#viewer-canvas'),
    sidecarFormatVersion: build.sidecarFormatVersion,
  });
  await viewer.ready;
  await viewer.addUrl('/model.ifcview');
</script>
```

The browser must support WebGPU. The comments in `dist/ifcviewer.js` describe
the full API.

jsDelivr serves the same files:

```html
<script src="https://cdn.jsdelivr.net/npm/@aeco-dev/viewer@0.0.1-horsepower/dist/IfcViewerWeb.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@aeco-dev/viewer@0.0.1-horsepower/dist/ifcviewer.js"></script>
```

## What the viewer draws

The viewer starts empty and draws only the models. `create` takes these options
to draw more; each is off when it is not given:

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

## The look

`ids` is a list of object ids or GlobalIds:

```js
viewer.setShading({ linear: true, toneMap: 'agx', keyColor: '#fff1dc', contrast: 1.1, saturation: 1.15 });
viewer.setShadows({ enabled: true, sunRadius: 0.5 }); // degrees: softer with the distance a shadow falls
viewer.setSky({ enabled: true, haze: 400 });          // metres: far surfaces fade to the horizon
viewer.setMaterial(ids, { pattern: 'grass' });        // or asphalt, concrete, earth, foliage, gravel
viewer.setDetail({ resolution: 0.75 });               // fewer pixels, more speed; picking stays exact
```

Patterns, haze, contrast and saturation need `linear: true`. `setRenderMode`
sets a light of its own, so call it before `setShading`. The rendered mode does
not draw the patterns, the haze and these colours yet.

## Many objects that move

`setPoses` places many objects in one call, for example for each frame of an
animation:

```js
viewer.setPoses(new Uint32Array(objectIds), matrices); // a Float32Array, 16 numbers per object
viewer.clearPoses();                                   // all back in their place
```

A matrix is column-major, in metres, and comes on top of the place of the object
in the model. Call `setFalseOrigin` first, so that the page knows the
coordinates that the matrices are in. `setOffset` and `setRotation` do the same
for one move of many objects.

A shape for `streamShapes` can have `normals`, a Float32Array with one normal per
vertex. With `setShading({ smoothNormals: true })` round shapes then look round.

## The rendered mode

`viewer.setRenderMode('rendered')` shows the model path traced: the light of the
sun and the sky, and what each surface passes on. The view is drawn as usual
while it moves. The picture comes a moment after it holds still and gets finer
up to a number of samples:

```js
viewer.setRenderMode('rendered');
viewer.setPathTracing({ samples: 256, bounces: 4, denoise: true, exposure: 1 }); // the defaults
viewer.pathTracingState(); // { on, preparing, samples, done, triangles, objects, leftOut }
```

This mode loads `pathtracer.js` and `pathtracer.wasm` on its first use, from the
directory of `ifcviewer.js`. A copy of the package needs these two files beside
the others.

## .ifcview format version

`dist/build.json` records the commit of the fork and `sidecarFormatVersion`. The
viewer refuses a `.ifcview` file that was made with a different format version.

## License

LGPL-3.0-or-later. `COPYING` and `COPYING.LESSER` from IfcOpenShell are in the
package.
