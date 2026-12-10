<!-- This file was generated with the assistance of an AI coding tool. -->

# Write a plugin

A plugin adds operations, panels and ribbon buttons to the shell. This guide makes a plugin that writes the fire rating of a wall. It has two files: `src/fire.ts` (the plugin) and `src/main.ts` (the app).

## The rules

- An **operation** changes the context or the IFC data. A button or a script runs it.
- A **panel** shows the context, and runs operations. It does not change its own text after a click. It watches the context, so it is correct after undo and after an open too.
- The **data of the plugin** is in the context. A save writes it, and undo covers it.

## 1. The plugin: `src/fire.ts`

```ts
import { bonsaiError, defineOperation, definePanel, definePlugin, editPset, findEntity, pluginData, setPluginData } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

// the active element, when it is a wall in an open live file
function activeWall( context: Context ) {

	const guid = context.active?.guid;
	const found = guid ? findEntity( context, guid ) : null;
	return found?.entity.isA( 'IfcWall' ) ? found.entity : null;

}

// writes the rating of the plugin data into the property set of the wall
export const setFireRating = defineOperation( {
	id: 'setFireRating',
	label: 'Set Fire Rating',                                   // the button text, and the name of the undo step
	undoable: true,                                             // one undo step, with the IFC edit in it
	available: ( context ) => ( activeWall( context ) ? true : 'select a wall' ),
	run: async ( context: Context ) => {

		const wall = activeWall( context );
		if ( ! wall ) throw bonsaiError( 'NOT_ALLOWED', 'select a wall' );
		await editPset( wall, 'Pset_WallCommon', { FireRating: pluginData( context, fire ).rating } );

	},
} );

// changes the plugin data
export const setRating = defineOperation( {
	id: 'setRating',
	label: 'Set Rating',
	undoable: true,
	run: ( context: Context, rating: string ) => setPluginData( context, fire, { rating } ),
} );

const firePanel = definePanel( {
	id: 'fire',
	spec: { position: 'right', label: 'Fire', icon: 'local_fire_department' },
	mount( { run, watch } ) {

		const label = document.createElement( 'p' );
		const write = document.createElement( 'button' );
		write.textContent = 'Write to the wall';
		write.onclick = () => void run( setFireRating );
		const change = document.createElement( 'button' );
		change.textContent = 'Use EI30';
		change.onclick = () => void run( setRating, 'EI30' );

		// the text follows the context
		watch( ( context ) => pluginData( context, fire ).rating, ( rating ) => {

			label.textContent = `Rating: ${ rating }`;

		}, { immediate: true } );

		const root = document.createElement( 'div' );
		root.append( label, write, change );
		return { root };

	},
} );

export const fire = definePlugin( {
	id: 'fire',
	name: 'Fire',
	data: { version: 1, initial: { rating: 'REI60' } },
	panels: [ async () => ( { default: firePanel } ) ],
	ribbon: { tab: 'Review', group: 'Fire', buttons: [ { panel: 'fire', icon: 'local_fire_department', label: 'Fire' } ] },
} );
```

| Field | Meaning |
| --- | --- |
| `available` | Can the operation run now? `true`, or the reason. When it is a reason, the run throws `NOT_ALLOWED`, and the button shows the reason |
| `undoable` | Each run is one undo step. An IFC edit in the run is in the step too |
| `run` (panel tool) | Runs an operation from the panel. A failure goes to the user as a message |
| `watch` (panel tool) | Like `subscribe`. It stops when the panel closes |
| `data` | The first value of the plugin data, and its version. Data of another version gives `initial` |
| `panels` | Functions that load each panel. The panel code loads when the shell shows it |

## 2. The app: `src/main.ts`

<!-- docs-check:skip: imports the plugin of step 1 from its file -->
```ts
import { attachUndo, createContext, createEngine, createShell, showContext } from '@aeco-dev/bonsaiweb';
import { fire } from './fire.js';

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
attachUndo( context );
await showContext( shell, context, { plugins: [ fire ] } );
```

Open an IFC file. Open its live file (the button of its row in the Context panel). Click a wall. On the **Review** tab, click **Fire**, then **Write to the wall**. The Properties panel shows `FireRating`. Ctrl+Z removes it.

## 3. Test the operation

An operation runs with no browser and no viewer. This test uses Vitest:

<!-- docs-check:skip: imports the plugin of step 1 from its file -->
```ts
import { expect, it } from 'vitest';
import { createContext, runOperation } from '@aeco-dev/bonsaiweb';
import { setFireRating } from './fire.js';

it( 'refuses when no wall is active', async () => {

	await expect( runOperation( createContext(), setFireRating ) ).rejects.toMatchObject( { code: 'NOT_ALLOWED' } );

} );
```

## Other fields of a plugin

| Field | Meaning |
| --- | --- |
| `drop: { types, handle }` | Takes a drop that the shell does not open. `handle( payload, context )` returns `true` when it took the drop |
| `setup( { context, shell } )` | Runs once, after the panels show. It returns a function that undoes it |

`tests/browser/ui/pages/counts.js` is a complete small plugin.
