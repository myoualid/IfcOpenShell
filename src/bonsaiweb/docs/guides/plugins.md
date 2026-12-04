<!-- This file was generated with the assistance of an AI coding tool. -->

# Write a plugin

A plugin adds operations, panels, a ribbon group and saved data to the shell, from outside the library. It imports `@aeco-dev/bonsaiweb` as any page does. This guide builds one that writes the fire rating of a wall: the operation, its test, its saved data, its panel, and the page that loads it.

Three rules matter here ([philosophy.md](../philosophy.md) has all of them):

- A plugin is data. `definePlugin` checks a record and returns it; the shell reads it.
- The UI follows the data. An operation changes the project; a panel watches the project.
- A function takes the project first and keeps nothing at the top of its module: two projects on one page would share it, and no panel could watch it.

## 1. The operation

```ts
import { bonsaiError, defineOperation, editPset, findEntity, markFileEdited } from '@aeco-dev/bonsaiweb';
import type { Project } from '@aeco-dev/bonsaiweb';

const activeWall = ( project: Project ) => {

	const guid = project.current.active?.guid;
	const found = guid ? findEntity( project, guid ) : null;
	return found?.entity.isA( 'IfcWall' ) ? found : null;

};

export const fireSetRating = defineOperation( {
	id: 'fire.setRating',
	label: 'Set Fire Rating',
	undoable: true,
	available: ( project ) => ( activeWall( project ) ? true : 'select a wall' ),
	async run( project, { rating }: { rating: string } ) {

		const wall = activeWall( project );
		if ( ! wall ) throw bonsaiError( 'NOT_ALLOWED', 'select a wall' );
		await editPset( wall.file, wall.entity, 'Pset_WallCommon', { FireRating: rating } );
		markFileEdited( project, wall.modelId );
		return rating;

	},
} );
```

- An operation is a value. A ribbon button and a panel take the value itself, and a script runs it: `runOperation( project, fireSetRating, { rating: 'REI60' } )`. The type of `run` gives the type of the arguments, so TypeScript checks each call.
- `id` is `domain.verb`; the export name is the id without the dot. An error names the operation that failed. `label` is the text of its button and the name of its undo step.
- `available` says if the operation can run now: `true`, or the reason. When it cannot, the run rejects with a `BonsaiError` whose code is `NOT_ALLOWED`, and a ribbon button shows the reason in the footer.
- `undoable: true` makes each run one undo step. A step is an ifcopenshell transaction, so the change to the IFC file has undo with no more code. `markFileEdited` says the file changed: a save writes it again, and the panels read it again.

## 2. Test it

An operation runs on a test project in Node, with a fake viewer and no browser:

<!-- docs-check:skip: imports the operation of step 1 from its own file -->
```ts
import { expect, it } from 'vitest';
import { createTestProject, runOperation } from '@aeco-dev/bonsaiweb';
import { fireSetRating } from './fire.js';

it( 'refuses when no wall is active', async () => {

	const { project } = await createTestProject( [ 'wall-guid' ] );
	await expect( runOperation( project, fireSetRating, { rating: 'REI60' } ) ).rejects.toMatchObject( { code: 'NOT_ALLOWED' } );

} );
```

`createTestProject( guids )` gives `{ project, engine, modelId }`: one drawn model with those elements. `addTestModel( project, name, guids, file )` adds another, with a live IFC file when the test needs one. A test that calls `attachUndo` sees each undoable run as one step.

## 3. Saved data

A plugin has two places for what it knows, as the project has:

| | Read | Change | In the project file | Undo |
| --- | --- | --- | --- | --- |
| Saved data | `pluginSaved( project, plugin )` | `setPluginSaved( project, plugin, data )` | Yes, at `saved.plugins[ id ]` | Yes |
| Current data | `pluginCurrent( project, plugin, initial )` | `setPluginCurrent( project, plugin, data )` | No | No |

The plugin gives the first value of its saved data and a version. A project written by another version gives `initial` back, so a plugin never reads data in a shape it does not know.

## 4. The panel, the plugin, and the page

A panel is `definePanel( { id, spec, mount } )`. `mount` gets `{ project, shell, run, watch, onCleanup }` and returns the root control. A plugin lists its panels as loaders, so their code loads only when the shell mounts them:

```ts
import { Button, StackPanel, Text } from '@aeco-dev/gui';
import { defineOperation, definePanel, definePlugin, pluginSaved, setPluginSaved } from '@aeco-dev/bonsaiweb';

export const fire = definePlugin( {
	id: 'fire',
	name: 'Fire',
	saved: { version: 1, initial: { rating: 'REI60' } },
	panels: [ async () => ( { default: firePanel } ) ],
	ribbon: { tab: 'Review', group: 'Fire', buttons: [ { panel: 'fire', icon: 'local_fire_department' } ] },
} );

// the rating the next Set uses: saved in the project, one undo step
export const fireSetDefault = defineOperation( {
	id: 'fire.setDefault',
	label: 'Set Default Rating',
	undoable: true,
	run: ( project, { rating }: { rating: string } ) => setPluginSaved( project, fire, { rating } ),
} );

const firePanel = definePanel( {
	id: 'fire',
	spec: { position: 'right', label: 'Fire', icon: 'local_fire_department' },
	mount( { run, watch } ) {

		const text = new Text( 'REI60' );
		const ei30 = new Button( 'Use EI30' );
		ei30.dom.addEventListener( 'click', () => void run( fireSetDefault, { rating: 'EI30' } ) );
		watch( ( p ) => pluginSaved( p, fire ).rating, ( rating ) => void text.setValue( `Default: ${ rating }` ), { immediate: true } );
		return { root: new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( text, ei30 ) };

	},
} );
```

- `run` runs an operation from the UI: a failure goes to the user as a message, and the call resolves `undefined`.
- `watch( selector, fn, { immediate } )` is `subscribe` that stops when the panel goes. `onCleanup( fn )` adds what else to undo.
- The panel does not set its text after the click. The operation changes the project, and the panel shows the project: so the text is also right after undo, after an open, and when a script runs the operation.
- A ribbon button takes an `operation` (its label comes from the operation), a `panel` to show and hide, or an `action` of the shell (`open`, `save`, `undo`…).

The page gives the plugin to `showProject`:

<!-- docs-check:skip: imports the plugin from its own file -->
```ts
import { fileSystemStorage, showProject } from '@aeco-dev/bonsaiweb';
import { fire } from './fire.js';

await showProject( shell, project, { plugins: [ fire ], storage: fileSystemStorage() } );
```

## More keys

- `drop: { types, handle }` takes drops the shell does not open itself: a drag type and its parser, and `handle( payload, project )`, which returns true when the plugin took the drop.
- `setup( { project, shell } )` runs once the plugin's panels are up, and returns what undoes it.
- `tests/browser/ui/pages/counts.js` is a complete small plugin, which a browser test loads into the example app.
