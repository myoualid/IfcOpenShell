// This file was generated with the assistance of an AI coding tool.
//
// The checks after the end tag of a sample: a check that fails throws, and
// the sample fails.

export function check( condition: unknown, message: string ): asserts condition {

	if ( ! condition ) throw new Error( `check failed: ${ message }` );

}
