// This file was generated with the assistance of an AI coding tool.
//
// The release build in a browser: what a user of the package gets.
//
//   npm run test:cdn
//
// The web server makes the release build (npm run build: each dependency is
// a jsDelivr URL at its locked version) and serves this package alone. So
// the page can load nothing from a checkout beside it: a dependency that is
// not on npm, or a version of one that lacks what the library calls, fails
// here and not at a user. The publish workflow runs this before it uploads.
//
// It needs the network, and a browser with WebGPU (tests/browser/ui has the notes).

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const port = Number( process.env.BONSAI_CDN_PORT || 8132 );
const packageDir = resolve( dirname( fileURLToPath( import.meta.url ) ), '../../..' );

const gpu = process.platform === 'linux'
	? [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--use-vulkan=swiftshader' ]
	: [ '--enable-unsafe-webgpu' ];

export default defineConfig( {
	testDir: '.',
	testMatch: '*.spec.mjs',
	timeout: 120_000,
	fullyParallel: false,
	workers: 1,
	reporter: [[ 'list' ]],
	webServer: {
		command: `npm run build && node scripts/serve.mjs ${ port } --root "${ packageDir }"`,
		cwd: packageDir,
		url: `http://127.0.0.1:${ port }/docs/examples/headless.html`,
		reuseExistingServer: false,
		timeout: 120_000,
	},
	use: {
		baseURL: `http://127.0.0.1:${ port }/`,
		channel: process.env.BONSAI_UI_CHANNEL || ( process.platform === 'win32' ? 'msedge' : 'chrome' ),
		headless: process.env.BONSAI_UI_HEADED ? false : true,
		viewport: { width: 1280, height: 800 },
		launchOptions: { args: gpu },
	},
} );
