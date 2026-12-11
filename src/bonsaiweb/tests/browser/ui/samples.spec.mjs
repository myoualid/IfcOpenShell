// This file was generated with the assistance of an AI coding tool.
//
// The samples of the docs (docs/examples, scripts/examples.mjs). A sample
// of headless/ runs in Node; each other sample runs in
// docs/examples/index.html. The test gives the files that a sample names:
// /model.ifc, the assets folder /bonsai/ and the tileset /tiles/. A sample passes when it ends
// with no error: its checks after the end tag throw when a result is wrong.
// The samples named *.test run in Vitest (npm test).

import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { samples } from '../../../scripts/examples.mjs';

const packageDir = resolve( dirname( fileURLToPath( import.meta.url ) ), '../../..' );
const model = join( packageDir, 'apps/files/ifc/window_wall.ifc' );
const assets = join( packageDir, 'dist/assets' );

for ( const sample of samples().filter( ( { name } ) => ! name.endsWith( '.test' ) ) ) {

	if ( sample.name.startsWith( 'headless/' ) ) {

		test( `${ sample.name } runs in Node`, () => {

			const cwd = mkdtempSync( join( tmpdir(), 'bonsai-sample-' ) );
			try {

				copyFileSync( model, join( cwd, 'model.ifc' ) );
				const run = spawnSync( process.execPath, [ sample.file.replace( /\.ts$/, '.js' ), 'model.ifc' ], { cwd, encoding: 'utf8', timeout: 120_000 } );
				expect( run.status, run.stderr ).toBe( 0 );

			} finally {

				rmSync( cwd, { recursive: true, force: true } );

			}

		} );
		continue;

	}

	test( `${ sample.name } runs in the browser`, async ( { page } ) => {

		test.setTimeout( 120_000 );
		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		page.on( 'console', ( message ) => {

			if ( message.type() === 'error' && ! /favicon/i.test( message.location().url ) ) errors.push( message.text() );

		} );
		await page.route( '**/model.ifc', ( route ) => route.fulfill( { path: model } ) );
		// the server answers the range requests of the viewer
		await page.route( '**/tiles/**', ( route ) => route.continue( { url: route.request().url().replace( /\/tiles\//, '/tests/fixtures/world/' ) } ) );
		await page.route( '**/bonsai/**', ( route ) => {

			const file = decodeURIComponent( new URL( route.request().url() ).pathname.replace( /^.*?\/bonsai\//, '' ) );
			return route.fulfill( { path: join( assets, file ) } );

		} );

		await page.goto( `/docs/examples/index.html?sample=${ sample.name }` );
		await page.waitForFunction( () => window.sampleResult, null, { timeout: 100_000 } );
		expect( await page.evaluate( () => window.sampleResult ) ).toBe( 'passed' );
		expect( errors ).toEqual( [] );

	} );

}
