<!-- This file was generated with the assistance of an AI coding tool. -->

# Scripts with no viewer

The IFC functions run with no viewer: in Node, in a worker, or in a test. They load IfcOpenShell on the first call.

## Read an IFC file in Node

Save this as `read.mjs`, and run `node read.mjs model.ifc`:

<!-- example: headless/read -->
```ts
import { readFile } from 'node:fs/promises';
import { openIfc, psetValues, spatialTree, summarizeFile } from '@aeco-dev/bonsaiweb';

const path = process.argv[ 2 ] ?? 'model.ifc';
const ifc = await openIfc( new Uint8Array( await readFile( path ) ), path );

console.log( await summarizeFile( ifc ) );        // the schema, the project, the counts of products and types
console.log( await spatialTree( ifc ) );          // site, building, storeys, spaces
for ( const wall of ifc.byType( 'IfcWall' ) ) console.log( wall.get( 'GlobalId' ), await psetValues( wall ) );
```

The [ifc reference](../reference/ifc.md) lists all IFC functions.

## A context with no viewer

`createEngine( null )` makes an engine with no viewer. It needs no browser and no WebGPU. It opens each model as a live file. Save this as `context.mjs`:

<!-- example: headless/context -->
```ts
import { readFile } from 'node:fs/promises';
import { createContext, createEngine, describeContext, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( null );
const context = createContext( engine );

const bytes = await readFile( 'model.ifc' );
await loadModel( context, new File( [ bytes ], 'model.ifc' ) );
console.log( await describeContext( context ) );
```

A function that needs the viewer, such as `fitAll`, throws a `BonsaiError` with the code `NOT_ALLOWED`.
