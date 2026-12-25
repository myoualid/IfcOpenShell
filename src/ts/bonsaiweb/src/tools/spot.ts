// This file was generated with the assistance of an AI coding tool.

import type { App, Tool, ToolEvent } from '../core/feature.js';

/** One click is one thing. For columns, and for doors and windows, which go where the click hits a wall. */
export const spotTool = ( id: string, words: string, finish: ( app: App, spot: ToolEvent ) => unknown ): Tool<null, ToolEvent> => ( {
	id,
	start: null,
	next: ( state, event ) => ( { state, ...( event.type === 'click' && { done: event } ) } ),
	line: () => [],
	say: () => words,
	finish,
} );
