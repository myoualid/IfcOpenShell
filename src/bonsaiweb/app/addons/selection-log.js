// This file was generated with the assistance of an AI coding tool.
//
// A plugin with no panel: it follows the selection in setup() and gives a
// command that prints it. setup() returns its cleanup.

import { Command, definePlugin } from '../../dist/bonsai-full.js';

class SelectionLogPrint extends Command {

	static id = 'selectionLog.print';
	static label = 'Print selection';
	static description = 'Print the selected objectIds on the console and return them.';
	static kind = 'query';

	execute() {

		const ids = this.bonsai.state.get().session.selection;
		console.log( '[selection-log] selection:', ids );
		return ids;

	}

}

export default definePlugin( {
	id: 'selection-log',
	name: 'Selection Log',
	version: '1.0.0',
	description: 'Logs each selection change, and a ribbon button that prints the current one.',
	commands: [ SelectionLogPrint ],
	setup( bonsai ) {

		return bonsai.state.subscribe( ( state ) => state.session.selection, ( ids ) => console.log( `[selection-log] ${ ids.length } selected` ) );

	},
	ribbon: { tab: 'Addons', group: 'Selection', buttons: [ { command: 'selectionLog.print', icon: 'checklist' } ] },
} );
