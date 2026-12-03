// This file was generated with the assistance of an AI coding tool.
//
// Selection Log: a plugin with no panel. It follows the selection in setup()
// (setup returns its cleanup), keeps the last selections in its working
// state, and gives other plugins a tool to read them: tool.SelectionLog.
// Hello World uses it when this plugin is loaded.

import { Operation, definePlugin, typed } from '@aeco-dev/bonsaiweb';
import params from './params.js';
import { SelectionLog } from './tool.js';

const KEEP = 20;

class SelectionLogPrint extends Operation {

	static id = 'selectionLog.print';
	static label = 'Print selection';
	static description = 'Print the selected objectIds on the console and return them.';
	static kind = 'query';

	execute( args, { state } ) {

		const ids = state.get().session.selection;
		console.log( '[selection-log] selection:', ids );
		return ids;

	}

}

export default definePlugin( {
	id: 'selection-log',
	name: 'Selection Log',
	version: '1.1.0',
	description: 'Logs each selection change, keeps the last ones, and a ribbon button that prints the current one.',
	operations: typed( [ SelectionLogPrint ], params ),
	tools: { SelectionLog },
	setup( bonsai ) {

		return bonsai.state.subscribe( ( state ) => state.session.selection, ( ids ) => {

			bonsai.plugins.setSession( 'selection-log', ( { recent = [] } ) => ( { recent: [ ids.length, ...recent ].slice( 0, KEEP ) } ) );
			console.log( `[selection-log] ${ ids.length } selected` );

		} );

	},
	ribbon: { tab: 'Addons', group: 'Selection', buttons: [ { operation: 'selectionLog.print', icon: 'checklist' } ] },
} );
