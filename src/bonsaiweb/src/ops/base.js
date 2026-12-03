// This file was generated with the assistance of an AI coding tool.

// What the operations of several domains share.

import { Operation } from '../core/operations.js';

export const asList = ( value ) => ( value == null ? [] : Array.isArray( value ) ? [ ...value ] : [ value ] );

// true when the viewer is up, or the reason it cannot run.
export function viewerReady( tool ) {

	return tool.Viewer.api() ? true : 'the viewer is not ready';

}

export class ViewerOperation extends Operation {

	poll( args, { tool } ) {

		return viewerReady( tool );

	}

	// The ids given, or the selection.
	targets( tool, ids ) {

		const list = asList( ids );
		return list.length ? list : tool.Viewer.api().getSelection();

	}

}

// Sets a flag that the viewer can only flip: flips it when it differs.
export function setFlag( api, value, read, flip ) {

	if ( typeof value === 'boolean' && value !== Boolean( api[ read ]() ) ) api[ flip ]();

}
