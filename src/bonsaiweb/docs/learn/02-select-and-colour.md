<!-- This file was generated with the assistance of an AI coding tool. -->

# Select and colour

The page attached undo to the context. An element is known by its GlobalId in every model. First, load the sample model and frame it.

```ts
import { fitAll, loadModel } from '@aeco-dev/bonsaiweb';

await loadModel( context, '../../apps/files/ifc/window_wall.ifc' );
await fitAll( context );
console.log( context.models.length, 'model' );
```

## List the elements

`listObjects` gives one row for each element that the viewer draws: its GlobalId, its name and its IFC class.

```ts
import { listObjects } from '@aeco-dev/bonsaiweb';

for ( const row of await listObjects( context ) ) console.log( row.type, row.name, row.guid );
```

## Select by class

`selectByClass` selects each element of a class and of its subclasses. The selection is a list of GlobalIds in the context.

```ts
import { selectByClass } from '@aeco-dev/bonsaiweb';

console.log( await selectByClass( context, 'IfcWall' ) );
console.log( 'selected', context.selection );
```

## Colour the selection

`setColor` paints the selected elements. The colour goes into the context, so a save keeps it.

```ts
import { setColor } from '@aeco-dev/bonsaiweb';

await setColor( context, '#e05a2b' );
console.log( 'painted', context.selection.length );
```

## Undo

Each change of the context is one undo step, the selection too. `undo` goes back one step.

```ts
import { undo } from '@aeco-dev/bonsaiweb';

console.log( 'undone:', undo( context ) );
```
