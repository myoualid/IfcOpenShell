<!-- This file was generated with the assistance of an AI coding tool. -->

# Write a plugin

A plugin adds operations, working state, saved state and panels to a session, from outside the library. It imports `@aeco-dev/bonsaiweb` as any page does. This page builds one in five steps: an operation that writes the fire rating of a wall, its test, its state, and its panel.

The rules are the same as for the built-in code, and [architecture.md](architecture.md) has them. The three that matter here:

- An operation is the one way to change something. A panel, a script and an agent run the same operation.
- The UI follows the state. An operation changes the state, and a panel watches the state.
- An operation gets the session as its second argument. It imports no session and keeps nothing.

## 1. The operation

`fire/index.js`:

```js
import { Operation, definePlugin, typed } from '@aeco-dev/bonsaiweb';

/**
 * @typedef {object} FireSetRatingArgs
 * @property {string} rating for example REI60
 */
class FireSetRating extends Operation {

	static id = 'fire.setRating';
	static label = 'Set Fire Rating';
	static description = 'Write Pset_WallCommon.FireRating on the active wall.';

	/** @param {FireSetRatingArgs} args */
	poll( args, { tool } ) {

		return tool.Ifc.entity()?.isA( 'IfcWall' ) ? true : 'select a wall';

	}

	/**
	 * @param {FireSetRatingArgs} args
	 * @returns {{ guid: string, rating: string }} the wall and its rating
	 */
	execute( { rating }, { tool, plugins } ) {

		const { modelId, guid } = tool.Ifc.activePick();
		tool.Pset.edit( tool.Ifc.get( modelId ), tool.Ifc.entity(), 'Pset_WallCommon', { FireRating: rating } );
		tool.Ifc.changed( modelId );
		plugins.setContext( 'fire', { last: { guid, rating } } );
		return { guid, rating };

	}

}

const params = { 'fire.setRating': [ { name: 'rating', type: 'string', description: 'for example REI60' } ] };

export default definePlugin( {
	id: 'fire',
	name: 'Fire',
	version: '1.0.0',
	description: 'Set the fire rating of a wall.',
	operations: typed( [ FireSetRating ], params ),
	ui: () => import( './ui.js' ),
	ribbon: { tab: 'Addons', group: 'Fire', buttons: [ { panel: 'fire-panel', label: 'Fire', icon: 'local_fire_department' } ] },
} );
```

What each part does:

- `static id` is `domain.verb`. The operation is then `bonsai.ops.run( 'fire.setRating', { rating } )` and `bonsai.ops.fire.setRating( { rating } )`, and it is in `bonsai.ops.describe()` and `bonsai.ops.agentTools()`.
- `poll` says if the operation can run now: `true`, or the reason as text. The run then rejects with a `BonsaiError` whose code is `NOT_ALLOWED`.
- `execute` does the work with the tools. The run is an ifcopenshell transaction, so the change to the IFC file has undo with no more code. `tool.Ifc.changed( modelId )` says that the file changed.
- `params` gives the arguments to the runner, which checks them and fills the defaults. `typed( classes, params )` puts them on the classes. In this repository, the build writes that table from the typedef (`params.js` beside `index.js`); outside it, write the table as above.

## 2. Load it

```js
import { createBonsai, loadPlugins } from '@aeco-dev/bonsaiweb';

const plugins = await loadPlugins( [ './fire/index.js' ] );
const bonsai = await createBonsai( { container: document.getElementById( 'app' ), plugins } );
await bonsai.ops.fire.setRating( { rating: 'REI60' } );
```

A page that imports the plugin itself passes it the same way: `plugins: [ fire ]`. A plugin that needs another one names it: `requires: [ 'other-id' ]`.

## 3. Test it

An operation is a function of its arguments and its tools, so a test gives it fake tools and needs no session, no browser and no IFC file.

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeTools, testOperation } from '@aeco-dev/bonsaiweb/testing';
import fire from './fire/index.js';

const [ FireSetRating ] = fire.operations;

test( 'it refuses when no wall is active', async () => {

	const tool = fakeTools( { Ifc: { entity: () => null } } );
	await assert.rejects( testOperation( FireSetRating, { rating: 'REI60' }, { tool } ), { code: 'NOT_ALLOWED' } );

} );

test( 'it refuses an argument that it does not have', async () => {

	await assert.rejects( testOperation( FireSetRating, { ratting: 'REI60' } ), { code: 'INVALID_ARGUMENT' } );

} );
```

`testOperation` does what `bonsai.ops.run` does for one operation: the arguments with their defaults, `poll`, `execute`, and a `BonsaiError` on failure. `fakeTools` records each call in `tool.calls`.

## 4. State

A plugin has two places for what it knows, as the session has:

| | Read | Change | Saved in the project | Undo |
| --- | --- | --- | --- | --- |
| Working state: what is current | `plugins.context( id )` | `plugins.setContext( id, patch )` | No | No |
| Saved state | `plugins.state( id )` | `plugins.setState( id, recipe )` | Yes, at `state.plugins[ id ]` | Yes, in an operation with `static undoable = true` |

The operation above keeps the last rating in the working state. To save something in the project, give the plugin its first value, and change it in an operation:

```js
import { Operation, definePlugin } from '@aeco-dev/bonsaiweb';

class FireSetDefault extends Operation {

	static id = 'fire.setDefault';
	static label = 'Set Default Fire Rating';
	static description = 'The rating that the panel proposes.';
	static undoable = true;

	execute( { rating }, { plugins } ) {

		plugins.setState( 'fire', ( state ) => ( { ...state, rating } ) );

	}

}

export default definePlugin( {
	id: 'fire',
	state: { version: 1, initial: { rating: 'REI60' } },
	operations: [ FireSetDefault ],
} );
```

Keep nothing in a variable of the module: two sessions on one page would share it, and no panel could watch it.

## 5. The panel

Only a shell loads `ui.js`, so a headless page never downloads it. `fire/ui.js`:

```js
import { gui, Panel } from '@aeco-dev/bonsaiweb/full';

const { Button, StackPanel, Text } = gui;

class FirePanel extends Panel {

	static id = 'fire';
	static spec = { group: 'fire', position: 'right', id: 'fire-panel', label: 'Fire', icon: 'local_fire_department', title: 'Fire' };

	constructor( options ) {

		super( options );
		this.last = new Text( 'Select a wall.' );
		const apply = new Button( 'Set REI60' );
		apply.dom.addEventListener( 'click', () => this.run( 'fire.setRating', { rating: 'REI60' } ) );
		this.root = new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( this.last, apply );

		this.watch( ( { context } ) => context.plugins.fire?.last, ( last ) => last && this.last.setValue( `${ last.guid }: ${ last.rating }` ) );

	}

}

export default [ FirePanel ];
```

- `this.run` runs an operation from the UI: a failure goes to the user as a message, not to the console.
- `this.watch( selector, listener )` calls the listener when that part of the state changes. `destroy()` ends it. The selector gets `{ state, context }`.
- The panel does not set its text after the click. The operation changes the state, and the panel shows the state: so the text is also right after undo, after a project opens, and when an agent runs the operation.

## Where to go next

- `../bonsaiweb-addons/hello-world/` is this plugin's shape as files in the repository, and `selection-log/` gives a tool to other plugins.
- [architecture.md](architecture.md#plugins) has each key of `definePlugin`: `signals`, `setup`, `drop` and `ribbon`.
- [The API explorer](explorer.html ':ignore') searches the operations, the tools, the signals and the state that a plugin can use.
