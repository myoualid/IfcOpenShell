// This file was generated with the assistance of an AI coding tool.
//
// The types of scripts/examples.mjs, for tests/package/docs.test.ts.

export interface Sample {
	/** the path in docs/examples/, with no extension */
	name: string;
	file: string;
	/** the lines between // tag::example and // end::example */
	code: string;
}

export function pages(): string[];
export function samples(): Sample[];
export function syncExamples( options?: { write?: boolean } ): string[];
