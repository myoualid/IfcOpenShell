// This file was generated with the assistance of an AI coding tool.
//
// UI tests: the example app (app/index.html) in a browser with WebGPU.
// They are separate from the Node tests (npm test): they need a browser and
// a GPU, and they test what a person sees and clicks.
//
//   npm run test:ui
//
// The web server builds the bundles with --local (no CDN) and serves the
// folder that holds every checkout such a build points to, as
// scripts/serve.mjs does for development. The address of the app comes from
// where this package is in that folder, so the tests run in any checkout.
//
// The browser is Microsoft Edge on Windows (no browser download, and WebGPU
// works) and Chrome elsewhere. BONSAI_UI_CHANNEL names another one.

import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const port = Number( process.env.BONSAI_UI_PORT || 8131 );
const packageDir = resolve( dirname( fileURLToPath( import.meta.url ) ), '../../..' );
// The same folder as the default of scripts/serve.mjs.
const root = resolve( packageDir, '../../../..' );
const app = `http://127.0.0.1:${ port }/${ relative( root, packageDir ).replaceAll( '\\', '/' ) }/app/`;

// WebGPU in a browser with no window. Linux has no GPU on a build machine:
// Vulkan there is the software one.
const gpu = process.platform === 'linux'
	? [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--use-vulkan=swiftshader' ]
	: [ '--enable-unsafe-webgpu' ];

export default defineConfig( {
	testDir: '.',
	testMatch: '*.spec.mjs',
	timeout: 60_000,
	expect: { timeout: 15_000 },
	fullyParallel: false,
	workers: 1,
	reporter: [[ 'list' ]],
	webServer: {
		command: `npm run build:local && node scripts/serve.mjs ${ port } --root "${ root }"`,
		cwd: packageDir,
		url: `${ app }index.html`,
		reuseExistingServer: ! process.env.CI,
		timeout: 120_000,
	},
	use: {
		baseURL: app,
		channel: process.env.BONSAI_UI_CHANNEL || ( process.platform === 'win32' ? 'msedge' : 'chrome' ),
		headless: process.env.BONSAI_UI_HEADED ? false : true,
		viewport: { width: 1440, height: 900 },
		launchOptions: { args: gpu },
		trace: 'retain-on-failure',
	},
} );
