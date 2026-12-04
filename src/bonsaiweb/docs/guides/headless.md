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

## A project with no viewer

```ts
import { createEngine, createProject, describeProject, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( null );          // no viewer, no DOM, no WebGPU
const headless = createProject( engine );
await loadModel( headless, file );
console.log( await describeProject( headless ) );
```

A headless engine opens IFC files as live files and draws nothing. A function that needs the viewer, such as `fitAll`, throws a `BonsaiError` with the code `NOT_ALLOWED`. `createProject()` with no engine is the data alone.

## Test your own code

`createTestProject( guids )` gives a project with one drawn model on a fake viewer, in Node:

```ts
import { expect, it } from 'vitest';
import { attachUndo, createTestProject, setHidden, undo } from '@aeco-dev/bonsaiweb';

it( 'hides a wall, and undo shows it', async () => {

	const { project, modelId } = await createTestProject( [ 'wall-guid', 'door-guid' ] );
	attachUndo( project );
	await setHidden( project, [ 'wall-guid' ] );
	expect( project.saved.objects[ modelId ]?.except ).toEqual( [ 'wall-guid' ] );
	undo( project );
	expect( project.saved.objects[ modelId ] ).toBeUndefined();   // as before the hide

} );
```

`addTestModel( project, name, guids, file )` adds another model, with a live ifcopenshell file (`blankIfc`, `openIfc`) when the test reads IFC data.
