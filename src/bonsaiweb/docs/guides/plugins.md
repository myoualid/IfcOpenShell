<!-- This file was generated with the assistance of an AI coding tool. -->

# Write a plugin

A plugin adds operations, panels, a ribbon group and data to the shell, from outside the library. It imports `@aeco-dev/bonsaiweb` as any page does. This guide builds one that writes the fire rating of a wall: the operation, its test, its data, its panel, and the page that loads it.

Three rules matter here ([philosophy.md](../philosophy.md) has all of them):

- A plugin is data. `definePlugin` checks a record and returns it; the shell reads it.
- The UI follows the data. An operation changes the context; a panel watches the context.
- A function takes the context first and keeps nothing at the top of its module: two projects on one page would share it, and no panel could watch it.

## 1. The operation

```ts
import { bonsaiError, defineOperation, editPset, findEntity } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

const activeWall = ( context: Context ) => {

	const guid = context.active?.guid;
	const found = guid ? findEntity( context, guid ) : null;
	return found?.entity.isA( 'IfcWall' ) ? found : null;

};

export const setFireRating = defineOperation( {
	id: 'setFireRating',
	label: 'Set Fire Rating',
	undoable: true,
	available: ( context ) => ( activeWall( context ) ? true : 'select a wall' ),
	run: async ( context: Context, rating: string ) => {

		const wall = activeWall( context );
		if ( ! wall ) throw bonsaiError( 'NOT_ALLOWED', 'select a wall' );
		await editPset( wall.entity, 'Pset_WallCommon', { FireRating: rating } );
		return rating;

	},
} );
```

- An operation is the function `run`, with the other fields on it. A script calls it, `await setFireRating( context, 'REI60' )`, or runs it, `await runOperation( context, setFireRating, 'REI60' )`. A ribbon button and a panel take the operation itself. TypeScript checks the arguments of each call.
- `id` is the name of the export. An error names the operation that failed. `label` is the text of its button and the name of its undo step.
- `available` says if the operation can run now: `true`, or the reason. `runOperation` asks it. When it cannot run, the run rejects with a `BonsaiError` whose code is `NOT_ALLOWED`, and a ribbon button shows the reason in the footer.
- `undoable: true` makes each run one step. The step marks the IFC file edited: a save writes it again, and the panels read it again. With undo attached, the step is an ifcopenshell transaction, so the change has undo with no more code.

## 2. Test it

An operation runs on a context in Node, with no engine and no browser:

<!-- docs-check:skip: imports the operation of step 1 from its own file -->
```ts
import { expect, it } from 'vitest';
import { createContext, runOperation } from '@aeco-dev/bonsaiweb';
import { setFireRating } from './fire.js';

it( 'refuses when no wall is active', async () => {

	await expect( runOperation( createContext(), setFireRating, 'REI60' ) ).rejects.toMatchObject( { code: 'NOT_ALLOWED' } );

} );
```

A test that calls `attachUndo` sees each undoable run as one step.

## 3. Plugin data

A plugin keeps its data in the context: `pluginData( context, plugin )` reads it, `setPluginData( context, plugin, data )` changes it. A save writes it in the `.bonsaiweb.json` at `plugins[ id ]`, an open puts it back, and each change is one undo step, as each change of the context is.

The plugin gives the first value of its data and a version: `data: { version, initial }`. A context written by another version gives `initial` back, so a plugin never reads data in a shape it does not know.

## 4. The panel, the plugin, and the page

A panel is `definePanel( { id, spec, mount } )`. `mount` gets `{ context, shell, run, watch, onCleanup }` and returns `{ root }`, an `HTMLElement` that the shell docks or puts in a dialog. Any DOM code makes it; the sample uses the gui widgets of the shell. A plugin lists its panels as loaders, so their code loads only when the shell mounts them:

```ts
import { Button, StackPanel, Text } from '@aeco-dev/gui';
import { defineOperation, definePanel, definePlugin, pluginData, setPluginData } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

export const fire = definePlugin( {
	id: 'fire',
	name: 'Fire',
	data: { version: 1, initial: { rating: 'REI60' } },
	panels: [ async () => ( { default: firePanel } ) ],
	ribbon: { tab: 'Review', group: 'Fire', buttons: [ { panel: 'fire', icon: 'local_fire_department' } ] },
} );

// the rating the next Set uses: saved in the context, one undo step
export const setFireDefault = defineOperation( {
	id: 'setFireDefault',
	label: 'Set Default Rating',
	undoable: true,
	run: ( context: Context, rating: string ) => setPluginData( context, fire, { rating } ),
} );

const firePanel = definePanel( {
	id: 'fire',
	spec: { position: 'right', label: 'Fire', icon: 'local_fire_department' },
	mount( { run, watch } ) {

		const text = new Text( 'REI60' );
		const ei30 = new Button( 'Use EI30' );
		ei30.dom.addEventListener( 'click', () => void run( setFireDefault, 'EI30' ) );
		watch( ( p ) => pluginData( p, fire ).rating, ( rating ) => void text.setValue( `Default: ${ rating }` ), { immediate: true } );
		return { root: new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( text, ei30 ).dom };

	},
} );
```

- `run` runs an operation from the UI: a failure goes to the user as a message, and the call resolves `undefined`.
- `watch( selector, fn, { immediate } )` is `subscribe` that stops when the panel goes. `onCleanup( fn )` adds what else to undo.
- The panel does not set its text after the click. The operation changes the context, and the panel shows the context: so the text is also right after undo, after an open, and when a script runs the operation.
- A ribbon button takes an `operation` (its label comes from the operation), a `panel` to show and hide, or an `action` of the shell (`open`, `save`, `undo`…).

The page gives the plugin to `showContext`:

<!-- docs-check:skip: imports the plugin from its own file -->
```ts
import { fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';
import { fire } from './fire.js';

await showContext( shell, context, { plugins: [ fire ], storage: fileSystemStorage() } );
```

## More keys

- `drop: { types, handle }` takes drops the shell does not open itself: a drag type and its parser, and `handle( payload, context )`, which returns true when the plugin took the drop.
- `setup( { context, shell } )` runs once the plugin's panels are up, and returns what undoes it.
- `tests/browser/ui/pages/counts.js` is a complete small plugin, which a browser test loads into the example app.
