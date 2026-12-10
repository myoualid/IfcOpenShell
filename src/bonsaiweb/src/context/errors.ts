// This file was generated with the assistance of an AI coding tool.
//
// The one error the library throws: an Error with a code.
//
// A cancel is an AbortError, as fetch and showOpenFilePicker give it.

/** The codes of a BonsaiError: what went wrong, for a program to test. */
export const ERROR_CODES = /* @__PURE__ */ Object.freeze( [
	'ABORTED', // the user cancelled, or the signal aborted
	'INVALID_ARGUMENT', // an argument is wrong
	'NOT_FOUND', // no element, model, view or plugin has that id
	'NOT_ALLOWED', // it cannot run in this state
	'NOT_SUPPORTED', // the browser cannot do it: no WebGPU for the viewer
	'FAILED', // any other error: `cause` has it
] as const );

/** One of ERROR_CODES. */
export type ErrorCode = typeof ERROR_CODES[number];

/**
 * The error the library throws: an Error with a code and the operation that
 * failed.
 */
export interface BonsaiError extends Error {
	code: ErrorCode;
	/** the operation that failed, or null */
	operation: string | null;
}

/**
 * Makes a BonsaiError. A plugin throws one so the shell shows its message.
 */
export function bonsaiError( code: ErrorCode, message: string, { cause, operation = null }: { cause?: unknown, operation?: string | null } = {} ): BonsaiError {

	const error = new Error( message, cause === undefined ? undefined : { cause } );
	return Object.assign( error, { name: code === 'ABORTED' ? 'AbortError' : 'BonsaiError', code, operation } );

}

/** true for a BonsaiError, also one from another copy of the library. */
export function isBonsaiError( value: unknown ): value is BonsaiError {

	if ( ! ( value instanceof Error ) ) return false;
	const { code, operation } = value as Partial<BonsaiError>;
	return typeof code === 'string' && ( ERROR_CODES as readonly string[] ).includes( code ) && operation !== undefined;

}

/**
 * The error a caller gets: a BonsaiError as it is (with the operation when it
 * has none), an AbortError as ABORTED, anything else as FAILED with the
 * original as `cause`.
 */
export function toBonsaiError( value: unknown, operation: string | null = null ): BonsaiError {

	if ( isBonsaiError( value ) ) {

		value.operation ??= operation;
		return value;

	}

	const message = value instanceof Error ? value.message : String( value );
	const aborted = value instanceof Error && value.name === 'AbortError';
	return bonsaiError( aborted ? 'ABORTED' : 'FAILED', message, { cause: value, operation } );

}
