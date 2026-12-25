// This file was generated with the assistance of an AI coding tool.

import { defineConfig } from 'vitest/config';

export default defineConfig( {
	base: './',
	build: { target: 'es2024' },
	optimizeDeps: { exclude: [ 'ifcopenshell', 'ui-kit' ] }, // the wasm files are beside their modules
	server: { fs: { allow: [ '..' ] } },
	test: { include: [ 'tests/**/*.test.ts' ], testTimeout: 60_000, server: { deps: { external: [ /aeco-ifcopenshell.*js$/ ] } } },
} );
