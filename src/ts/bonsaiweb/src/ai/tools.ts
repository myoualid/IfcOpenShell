// This file was generated with the assistance of an AI coding tool.

import type { App } from '../core/feature.js';

/** The actions that an AI may use, in the form that Claude and MCP know. All that one request changes is one step of undo. */
export function toolsOf( app: App, request: string ) {

	const group = { name: request };
	return app.actions.filter( ( { about } ) => about ).map( ( { id, about, input = {} } ) => ( {
		name: id,
		description: about!,
		inputSchema: {
			type: 'object' as const,
			properties: Object.fromEntries( Object.entries( input ).map( ( [ name, { optional, ...field } ] ) => [ name, field ] ) ),
			required: Object.keys( input ).filter( ( name ) => ! input[ name ].optional ),
		},
		execute: ( values: Record<string, unknown> = {} ) => app.session.together( group, () => app.run( id, values ) ) ?? 'done',
	} ) );

}
