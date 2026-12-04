// This file was generated with the assistance of an AI coding tool.

// BonsaiError: the one error an operation run rejects with.
//
//   try {
//       await bonsai.ops.run( 'model.export', { sourceId, format: 'ifc' } );
//   } catch ( error ) {
//       if ( error.name === 'AbortError' ) return;          // the user cancelled
//       if ( error.code === 'NOT_ALLOWED' ) showMessage( error.message );
//       else throw error;
//   }
//
// An operation throws a BonsaiError to fail. Any other error that execute()
// throws reaches the caller as FAILED, with the original as `cause`.

export const ERROR_CODES = Object.freeze( [
	'ABORTED', // the user cancelled, or the signal aborted
	'INVALID_ARGUMENT', // an argument does not agree with the params of the operation
	'NOT_FOUND', // no element, model, view or plugin has that id
	'NOT_ALLOWED', // the operation cannot run in this state
	'NO_TRANSACTION', // an IFC write outside an operation
	'NOT_SUPPORTED', // the browser cannot do it: no WebGPU for the viewer
	'UNKNOWN_OPERATION', // no operation has that id
	'FAILED', // any other error: `cause` has it
] );

export class BonsaiError extends Error {

	/**
	 * @param {string} code - one of ERROR_CODES
	 * @param {string} message
	 * @param {{ cause?: unknown, operation?: string | null }} [options]
	 */
	constructor( code, message, { cause, operation = null } = {} ) {

		if ( ! ERROR_CODES.includes( code ) ) throw new TypeError( `BonsaiError: unknown code "${ code }"` );
		super( message, cause === undefined ? undefined : { cause } );
		// fetch and showOpenFilePicker reject with an AbortError: a cancel reads the same here.
		this.name = code === 'ABORTED' ? 'AbortError' : 'BonsaiError';
		this.code = code;
		this.operation = operation;

	}

	// The error a run rejects with: a BonsaiError as it is (with the
	// operation id), an AbortError as ABORTED, anything else as FAILED with
	// the original as `cause`.
	static from( error, operation = null ) {

		if ( error instanceof BonsaiError ) {

			error.operation ??= operation;
			return error;

		}

		const message = error?.message ?? String( error );
		return new BonsaiError( error?.name === 'AbortError' ? 'ABORTED' : 'FAILED', message, { cause: error, operation } );

	}

	// Plain data, for an agent or a log.
	toJSON() {

		return { code: this.code, message: this.message, operation: this.operation };

	}

}
