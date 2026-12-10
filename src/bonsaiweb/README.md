# @aeco-dev/bonsaiweb

A browser library for BIM: open IFC models, draw them in a WebGPU viewer, and change them with IfcOpenShell. A context is plain data, and plain functions change it. A context saves as an `.ifcfed` federation that the desktop BonsaiViewer also opens. A GUI shell is optional.

```sh
npm install @aeco-dev/bonsaiweb ifcopenshell
```

```ts
import { attachUndo, createEngine, createContext, loadModel, selectByClass, setColor, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( container );    // the viewer fills this element
const context = createContext( engine );
attachUndo( context );

await loadModel( context, './house.ifc' );
await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );              // no ids: the selection
undo( context );
```

The package has one entry and no side effects: a bundler keeps only what a page imports. ifcopenshell (a peer dependency) loads the first time a page reads IFC data, and the GUI the first time it makes a shell. With no build tool, an import map in the page gives each dependency by its name ([distribution.md](docs/distribution.md#a-page-with-no-build-tool)).

## Docs

| Doc | For |
| --- | --- |
| [Welcome](docs/README.md) | What Bonsai Web is, and where to read next |
| [Getting started](docs/getting-started.md) | The four ideas, then a page that shows, changes, saves and undoes |
| [Philosophy](docs/philosophy.md) | The principles, in order, and the test that keeps each one |
| [Guides](docs/guides/plugins.md) | Write a plugin; save and open; read IFC data with no viewer; build an app with the shell |
| [Reference](docs/reference/README.md) | Every export, written from the code by TypeDoc |
| [Architecture](docs/architecture.md) | How the parts fit, for a contributor |

## Development

```sh
npm run build:local    # dist/ and types/, dependencies from node_modules and linked checkouts
npm run serve          # serve the folder that holds every checkout a local build points to
npm run check          # unit tests, types, lint, sizes, docs, browser tests
```

[docs/contributing.md](docs/contributing.md) has the rules of the code, the scripts, and how to link local dependencies.
