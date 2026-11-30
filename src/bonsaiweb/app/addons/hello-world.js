// This file was generated with the assistance of an AI coding tool.
//
// The smallest plugin with a command, a panel and a ribbon button. A plugin
// loaded by URL imports what it needs from the bundle the page loaded:
// importing it again is the same module, and the module holds no state.

import { Command, definePlugin } from '../../dist/bonsai-full.js';

class HelloGreet extends Command {

	static id = 'hello.greet';
	static label = 'Greet';
	static description = 'Say hello, with the number of models loaded.';
	static params = [ { name: 'name', type: 'string', default: 'world', description: 'who to greet' } ];

	execute() {

		const message = `Hello ${ this.name }, ${ this.bonsai.models.list().length } model(s) loaded.`;
		this.bonsai.emit( 'hello', { message } );
		return message;

	}

}

export default definePlugin( {
	id: 'hello-world',
	name: 'Hello World',
	version: '1.0.0',
	description: 'A command, a panel and a ribbon button.',
	commands: [ HelloGreet ],
	events: { hello: '{ message }: hello.greet said something' },
	ui: () => import( './hello-world-ui.js' ),
	ribbon: { tab: 'Addons', group: 'Hello', buttons: [ { command: 'hello.greet', icon: 'waving_hand' } ] },
} );
