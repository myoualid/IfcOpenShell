// This file was generated with the assistance of an AI coding tool.
//
// npm test: the unit tests of the library and the tests of the samples of
// the docs, in Node. The browser tests are Playwright (tests/browser).

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig( {
	// a sample imports the package by its name, as an app does
	resolve: { alias: { '@aeco-dev/bonsaiweb': fileURLToPath( new URL( './src/index.ts', import.meta.url ) ) } },
	test: {
		environment: 'node',
		include: [ 'tests/**/*.test.ts', 'docs/examples/**/*.test.ts' ],
		// the stylesheets of the drawings come in as text (?raw): Vitest gives them, not an empty module
		css: { include: [ /assets\/default\.css/, /drawing\/drawing\.css/ ] },
		testTimeout: 60_000,
		hookTimeout: 60_000,
		server: {
			deps: {
				inline: [ /ifcopenshell/ ],
			},
		},
	},
} );
