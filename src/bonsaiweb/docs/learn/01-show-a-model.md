<!-- This file was generated with the assistance of an AI coding tool. -->

# Show a model

The page made an engine with a viewer, and a context: `engine` and `context` are global names. A context is the record of what you see: the models, the selection, the colours, the camera. Each function of the library takes it first.

## Load a model

`loadModel` takes a URL, a `File` or bytes. It draws an `.ifc` and opens no live file: the viewer only needs the geometry.

```ts
import { loadModel } from '@aeco-dev/bonsaiweb';

const { modelIds } = await loadModel( context, '../../apps/files/ifc/window_wall.ifc' );
console.log( 'loaded', modelIds );
```

## Read the context

The models are in `context.models`. The context is plain data: read it as an object.

```ts
for ( const model of context.models ) console.log( model.name, 'drawn:', model.drawn, 'live:', model.live );
```

## Move the camera

The camera is part of the context too. `lookFrom` turns it to a side, `fitAll` frames all the models.

```ts
import { fitAll, lookFrom } from '@aeco-dev/bonsaiweb';

await lookFrom( context, 'TOP' );
await fitAll( context );
console.log( 'camera set' );
```
