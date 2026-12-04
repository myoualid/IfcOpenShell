<!-- This file was generated with the assistance of an AI coding tool. -->

# Write a plugin

A plugin adds operations, panels, a ribbon group and saved data to the shell, from outside the library. It imports `@aeco-dev/bonsaiweb` as any page does. This page builds one in five steps: an operation that writes the fire rating of a wall, its test, its saved data, its panel, and the page that loads it.

The rules are the same as for the built-in code, and [architecture.md](architecture.md) has them. The three that matter here:

- A plugin is data. `definePlugin` returns a record; the shell reads it.
- The UI follows the data. An operation changes the project, and a panel watches the project.
- A function takes the project first, and keeps nothing at the top of its module: two projects on one page would share it, and no panel could watch it.

## 1. The operation

`fire/operations.js`:

```js
import { findEntity, markFileEdited } from '@aeco-dev/bonsaiweb';
import { defineOperation } from '@aeco-dev/bonsaiweb/operations';
import { editPset } from '@aeco-dev/bonsaiweb/ifc';

const activeWall = ( project ) => {

	const guid = project.current.active?.guid;
	const found = guid ? findEntity( project, guid ) : null;
	return found?.entity.isA( 'IfcWall' ) ? found : null;

};

export const setRating = defineOperation( {
	id: 'fire.setRating',
	label: 'Set Fire Rating',
	undoable: true,
	available: ( project ) => ( activeWall( project ) ? true : 'select a wall' ),
	run( project, { rating } ) {   // in TypeScript: { rating }: { rating: string }

		const { modelId, file, entity } = activeWall( project );
		editPset( file, entity, 'Pset_WallCommon', { FireRating: rating } );
		markFileEdited( project, modelId );
		return { guid: entity.GlobalId, rating };

	},
} );

```

What each part does:

- An operation is a value. A ribbon button and a panel take the value itself, and a script runs it with `runOperation( project, setRating, { rating: 'REI60' } )`. In TypeScript, the type of `run` gives the type of the arguments that `runOperation` takes.
- `id` is `domain.verb`: an error says which operation failed. `label` is the text of its button and the name of its undo step.
- `available` says if the operation can run now: `true`, or the reason as text. The run then rejects with a `BonsaiError` whose code is `NOT_ALLOWED`, and a ribbon button shows the reason.
- `undoable: true` makes each run one undo step. A step is an ifcopenshell transaction, so the change to the IFC file has undo with no more code. `markFileEdited` says that the file changed: a save writes it again, and panels that show the model read it again.

## 2. Test it

An operation runs on a test project, with a fake viewer, in Node:

```js
import { expect, it } from 'vitest';
import { runOperation } from '@aeco-dev/bonsaiweb/operations';
import { createTestProject } from '@aeco-dev/bonsaiweb/testing';
import { setRating } from './fire/operations.js';

it( 'refuses when no wall is active', async () => {

	const { project } = await createTestProject();
	await expect( runOperation( project, setRating, { rating: 'REI60' } ) ).rejects.toMatchObject( { code: 'NOT_ALLOWED' } );

} );
```

`runOperation` asks `available`, calls `run`, and rejects with a `BonsaiError` on failure. A test that attaches undo (`attachUndo` from `@aeco-dev/bonsaiweb/undo`) sees each undoable run as one step. `addTestModel( project, viewer, name, guids, file )` adds a model with a live IFC file when a test needs one.

## 3. Saved data

A plugin has two places for what it knows, as the project has:

| | Read | Change | In the project file | Undo |
| --- | --- | --- | --- | --- |
| Saved data | `pluginSaved( project, plugin )` | `setPluginSaved( project, plugin, data )` | Yes, at `saved.plugins[ id ]` | Yes |
| Working data: what is current | `pluginCurrent( project, plugin, initial )` | `setPluginCurrent( project, plugin, data )` | No | No |

The plugin declares the first value of its saved data and a version. A project written by another version gives `initial` back, so a plugin never reads data in a shape it does not know.

```js
import { definePlugin, pluginSaved, setPluginSaved } from '@aeco-dev/bonsaiweb/shell';

export const fire = definePlugin( {
	id: 'fire',
	saved: { version: 1, initial: { rating: 'REI60' } },
	// …
} );

setPluginSaved( project, fire, { rating: 'EI30' } );   // in an operation, so it is one undo step
pluginSaved( project, fire ).rating;                         // 'EI30'
```

## 4. The panel

A panel is `definePanel( { id, spec, mount } )`. `mount` gets `{ project, shell, run, watch, onCleanup }` and returns the root control. `fire/panel.js`:

```js
import { Button, StackPanel, Text } from '@aeco-dev/gui';
import { definePanel, pluginSaved } from '@aeco-dev/bonsaiweb/shell';
import { fire } from './index.js';
import { setRating } from './operations.js';

export default definePanel( {
	id: 'fire',
	spec: { position: 'right', label: 'Fire', icon: 'local_fire_department' },
	mount( { project, run, watch } ) {

		const active = new Text( 'Select a wall.' );
		const apply = new Button( 'Set rating' );
		apply.dom.addEventListener( 'click', () => run( setRating, { rating: pluginSaved( project, fire ).rating } ) );

		watch( ( p ) => p.current.active, ( pick ) => active.setValue( pick?.name ?? 'Select a wall.' ), { immediate: true } );
		return { root: new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( active, apply ) };

	},
} );
```

- `run` runs an operation from the UI: a failure goes to the user as a message, and the call resolves `undefined`.
- `watch( selector, fn, { immediate } )` is `subscribe` that stops when the panel is destroyed. `onCleanup( fn )` adds what else to undo.
- The panel does not set its text after the click. The operation changes the project, and the panel shows the project: so the text is also right after undo, after a project opens, and when a script runs the operation.

## 5. The plugin, and the page that loads it

`fire/index.js`:

```js
import { definePlugin } from '@aeco-dev/bonsaiweb/shell';
import { setRating } from './operations.js';

export const fire = definePlugin( {
	id: 'fire',
	name: 'Fire',
	saved: { version: 1, initial: { rating: 'REI60' } },
	panels: [ () => import( './panel.js' ) ],
	ribbon: { tab: 'Review', group: 'Fire', buttons: [ { operation: setRating, args: { rating: 'REI60' }, icon: 'local_fire_department' }, { panel: 'fire' } ] },
} );
```

The panels are dynamic imports: the shell loads them when it shows the plugin, and a page without a shell never downloads them. A ribbon button takes an operation (its label comes from the operation), a panel (the button shows and hides it) or an action of the shell.

The page passes the plugin to `showProject`:

```js
await showProject( shell, project, { plugins: [ fire ], storage: fileSystemStorage() } );
```

Without a shell, a page runs the operations itself: `runOperation( project, setRating, { rating: 'EI30' } )`.

## Where to go next

- [architecture.md](architecture.md#plugins) has the other keys of `definePlugin`: `drop` (files that the plugin opens) and `setup` (code that runs once its panels are up).
- `tests/browser/ui/pages/counts.js` is a complete small plugin, which a browser test loads into the example app.
- [The reference](reference/README.md) has every function, operation and type that a plugin can use.
