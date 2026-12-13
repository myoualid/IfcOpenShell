# @aeco-dev/bonsaiweb

A browser library for BIM. It shows IFC models in a WebGPU viewer and changes them with IfcOpenShell.

```sh
npm install @aeco-dev/bonsaiweb @aeco-dev/ifcopenshell
```

<!-- example: readme -->
```ts
import { createContext, createEngine, loadModel, selectByClass, setColor } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await loadModel( context, '/model.ifc' );
await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );
```

[Getting started](docs/getting-started.md) shows the complete setup, step by step.

## Docs

| Page | Contents |
| --- | --- |
| [What it does](docs/README.md#what-each-layer-does) | The layers, from IfcOpenShell and the viewer to the apps, and the problem that each one solves |
| [Getting started](docs/getting-started.md) | Make a page that shows a model, changes it and saves it |
| [Concepts](docs/concepts.md) | The words of the library, and the functions for each task |
| [Guides](docs/README.md#guides) | Install, the shell, plugins, save and open, scripts with no viewer |
| [Reference](docs/reference/README.md) | Each export, from the code |

## Development

```sh
npm run build    # write dist/
npm run serve    # serve the docs and the apps
npm run check    # all tests and checks
```

[Contributing](docs/contributing.md) gives the rules and the local dependencies. [RELEASE.md](RELEASE.md) gives the release and the workflows.

## Licence

GPL-3.0-or-later, as Bonsai: the drawings use the stylesheet, patterns, markers and symbols of Bonsai. See [COPYING](COPYING).
