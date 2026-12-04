// This file was generated with the assistance of an AI coding tool.
//
// npm test: the unit tests of the library, in Node. The browser tests are
// Playwright (tests/ui, tests/cdn).

import { defineConfig } from 'vitest/config';

export default defineConfig( {
	test: {
		environment: 'node',
		include: [ 'tests/**/*.test.ts' ],
		testTimeout: 60_000,
		hookTimeout: 60_000,
		server: {
			deps: {
				inline: [ /ifcopenshell/ ],
			},
		},
	},
} );
