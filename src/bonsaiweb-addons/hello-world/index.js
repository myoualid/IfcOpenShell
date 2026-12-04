// This file was generated with the assistance of an AI coding tool.
//
// Hello World: the plugin to start from. It shows the four ways a plugin
// works with Bonsai Web and with other plugins:
//
//   1. Import Bonsai Web as a package: `@aeco-dev/bonsaiweb` for operations and
//      tools, `@aeco-dev/bonsaiweb/full` for panels (see ui.js). The build
//      (npm run build:addons) points both at the bundle the page loads.
//   2. Change things with operations. An operation is the one way to change
//      the session: panels, scripts and agents run the same ones, and they
//      can be undone. Its arguments are named, in a JSDoc typedef; npm run
//      params writes them to params.js, and typed() gives them to the class.
//   3. An operation gets the session: execute( args, { tool, context, plugins } ).
//      Read and write IFC data with the tools: tool.Element, tool.Pset and
//      tool.Spatial take the entity or file they work on; tool.Ifc and
//      tool.Models say what is loaded. context.get() gives the selection.
//      What the plugin shows is state too: its working state is
//      plugins.context( id ), and its panel watches it (ui.js).
//   4. Use the tools of other plugins, when they are loaded:
//      tool.SelectionLog is undefined without that plugin. A plugin that
//      cannot work without another says so in `requires`.

import { Operation, definePlugin, typed } from '@aeco-dev/bonsaiweb';
import params from './params.js';

/**
 * @typedef {object} HelloGreetArgs
 * @property {string} [name='world'] who to greet
 */
class HelloGreet extends Operation {

	static id = 'helloWorld.greet';
	static label = 'Greet';
	static description = 'Say hello, with the number of models loaded and the active element.';

	/** @param {HelloGreetArgs} args */
	execute( { name }, { tool, plugins } ) {

		const models = tool.Models.list().length;
		const entity = tool.Ifc.entity();
		const element = entity ? `, and ${ tool.Element.displayName( entity ) } is selected` : '';
		// Another plugin, used when it is there.
		const recent = tool.SelectionLog?.recent();
		const history = recent?.length ? ` The last selections held ${ recent.join( ', ' ) } objects.` : '';
		const message = `Hello ${ name }, ${ models } model(s) loaded${ element }.${ history }`;
		plugins.setContext( 'hello-world', { message } );
		return message;

	}

}

export default definePlugin( {
	id: 'hello-world',
	name: 'Hello World',
	version: '1.1.0',
	description: 'An operation, working state, a panel and a ribbon button; it uses Selection Log when it is loaded.',
	operations: typed( [ HelloGreet ], params ),
	ui: () => import( './ui.js' ),
	ribbon: { tab: 'Addons', group: 'Hello', buttons: [ { operation: 'helloWorld.greet', icon: 'waving_hand' } ] },
} );
