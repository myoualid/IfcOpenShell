// This file was generated with the assistance of an AI coding tool.
//
// UI tests: the example app (app/index.html) in Microsoft Edge with WebGPU.
// They are separate from the Node tests (npm test): they need a browser and
// a GPU, and they test what a person sees and clicks.
//
//   npm run test:ui
//
// The web server builds the bundles with --local (no CDN) and serves the
// 002_Projects tree, as scripts/serve.mjs does for development. Edge, not
// Playwright's Chromium: no browser download, and WebGPU works on Windows.
// Set BONSAI_UI_CHANNEL=chrome to use Chrome.

import { defineConfig } from '@playwright/test';

const port = Number( process.env.BONSAI_UI_PORT || 8131 );

export default defineConfig( {
	testDir: '.',
	testMatch: '*.spec.mjs',
	timeout: 60_000,
	expect: { timeout: 15_000 },
	fullyParallel: false,
	workers: 1,
	reporter: [ [ 'list' ] ],
	webServer: {
		command: `npm run build:local && node scripts/serve.mjs ${ port }`,
		cwd: '../..',
		url: `http://127.0.0.1:${ port }/AECGeeks/ifcopenshell-fork/src/bonsaiweb/app/index.html`,
		reuseExistingServer: ! process.env.CI,
		timeout: 120_000,
	},
	use: {
		baseURL: `http://127.0.0.1:${ port }/AECGeeks/ifcopenshell-fork/src/bonsaiweb/app/`,
		channel: process.env.BONSAI_UI_CHANNEL || 'msedge',
		headless: process.env.BONSAI_UI_HEADED ? false : true,
		viewport: { width: 1440, height: 900 },
		launchOptions: { args: [ '--enable-unsafe-webgpu' ] },
		trace: 'retain-on-failure',
	},
} );
