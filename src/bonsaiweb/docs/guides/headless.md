<!-- This file was generated with the assistance of an AI coding tool. -->

# IFC data with no viewer

Bonsai Web runs without a viewer: in a worker, in Node, or in a test. The IFC helpers load ifcopenshell the first time they are called.

## Read an IFC file

```ts
import { openIfc, psetValues, spatialTree, summarizeFile } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await file.arrayBuffer() ), file.name );
console.log( await summarizeFile( ifc ) );          // { schema, project, products, types }
console.log( await spatialTree( ifc ) );            // site, building, storeys, spaces
for ( const wall of ifc.byType( 'IfcWall' ) ) console.log( await psetValues( wall ) );
```

The helpers take ifcopenshell files and entities. [The reference](../reference/ifc.md) lists them: elements, property sets, the spatial tree, georeferencing.

## A context with no viewer

```ts
import { createEngine, createContext, describeContext, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( null );          // no viewer, no DOM, no WebGPU
const headless = createContext( engine );
await loadModel( headless, file );
console.log( await describeContext( headless ) );
```

A headless engine opens IFC files as live files and draws nothing. A function that needs the viewer, such as `fitAll`, throws a `BonsaiError` with the code `NOT_ALLOWED`. `createContext()` with no engine is the data alone.
