<!-- This file was generated with the assistance of an AI coding tool. -->

# Read the properties

This lesson has no viewer: the page made the engine with `createEngine( null )`, so it runs with no WebGPU, as in Node. With no viewer, `loadModel` opens the live file of an `.ifc`: the ifcopenshell file that holds all the IFC data.

```ts
import { loadModel } from '@aeco-dev/bonsaiweb';

await loadModel( context, '../../apps/files/ifc/window_wall.ifc' );
console.log( context.models.map( ( model ) => ( { name: model.name, live: model.live } ) ) );
```

## The live file

`liveFile` gives the ifcopenshell file of a model. `byType` finds the entities of a class.

```ts
import { liveFile } from '@aeco-dev/bonsaiweb';

const [ model ] = context.models;
const file = model ? liveFile( context, model.id ) : null;
for ( const wall of file?.byType( 'IfcWall' ) ?? [] ) console.log( wall.get( 'GlobalId' ), wall.get( 'Name' ) );
```

## One element

`findEntity` finds an entity by its GlobalId in any model. `describeElement` gives its main fields, and `psetValues` its property sets.

```ts
import { describeElement, findEntity, liveFile, psetValues } from '@aeco-dev/bonsaiweb';

const [ model ] = context.models;
const wall = model ? liveFile( context, model.id )?.byType( 'IfcWall' )[ 0 ] : undefined;
const found = wall ? findEntity( context, String( wall.get( 'GlobalId' ) ) ) : null;
if ( found ) console.log( await describeElement( found.entity ), await psetValues( found.entity ) );
```
