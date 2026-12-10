// This file was generated with the assistance of an AI coding tool.
//
// The one error the library throws: an Error with a code.
//
// A cancel is an AbortError, as fetch and showOpenFilePicker give it.

/**
 * The codes of a BonsaiError: what went wrong, for a program to test.
 *
 * @example
 * ```ts
 * import { ERROR_CODES } from '@aeco-dev/bonsaiweb';
 *
 * console.log( ERROR_CODES );   // [ 'ABORTED', 'INVALID_ARGUMENT', 'NOT_FOUND', 'NOT_ALLOWED', 'NOT_SUPPORTED', 'FAILED' ]
 * ```
 */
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
 * Makes a BonsaiError. When a plugin throws one, the shell shows its message to
 * the user.
 *
 * @param code - what went wrong: one of ERROR_CODES
 * @param message - the text for the user
 * @param options - `cause`: the original error; `operation`: the operation that failed
 *
 * @example
 * ```ts
 * import { bonsaiError, isBonsaiError } from '@aeco-dev/bonsaiweb';
 *
 * try {
 *
 * 	throw bonsaiError( 'NOT_FOUND', 'no wall has this GlobalId', { operation: 'paintWall' } );
 *
 * } catch ( error ) {
 *
 * 	if ( isBonsaiError( error ) ) console.log( error.code, error.operation, error.message );
 *
 * }
 * ```
 */
export function bonsaiError( code: ErrorCode, message: string, { cause, operation = null }: { cause?: unknown, operation?: string | null } = {} ): BonsaiError {

	const error = new Error( message, cause === undefined ? undefined : { cause } );
	return Object.assign( error, { name: code === 'ABORTED' ? 'AbortError' : 'BonsaiError', code, operation } );

}

/**
 * Returns true for a BonsaiError, also for one that another copy of the library
 * made.
 *
 * @example
 * ```ts
 * import { createEngine, isBonsaiError } from '@aeco-dev/bonsaiweb';
 *
 * try {
 *
 * 	await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 *
 * } catch ( error ) {
 *
 * 	if ( isBonsaiError( error ) && error.code === 'NOT_SUPPORTED' ) console.log( 'This browser has no WebGPU' );
 * 	else throw error;
 *
 * }
 * ```
 */
export function isBonsaiError( value: unknown ): value is BonsaiError {

	if ( ! ( value instanceof Error ) ) return false;
	const { code, operation } = value as Partial<BonsaiError>;
	return typeof code === 'string' && ( ERROR_CODES as readonly string[] ).includes( code ) && operation !== undefined;

}

/**
 * Converts an error for the caller. A BonsaiError stays as it is, and gets the
 * operation when it has none. An AbortError becomes ABORTED. Any other error
 * becomes FAILED, with the original error as `cause`.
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
