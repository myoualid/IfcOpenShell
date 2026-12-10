// This file was generated with the assistance of an AI coding tool.
//
// The built package runs in Node: its modules import ifcopenshell by name,
// and Node finds the copy in node_modules. The test builds the modules into
// .tmp-node/ and opens an IFC file in a new Node process, so Node resolves
// the imports, not Vitest.

import { execFileSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { afterAll, expect, it } from 'vitest';
// @ts-expect-error: a script with no types
import { codeOptions } from '../../scripts/build.mjs';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
const OUT = resolve( ROOT, '.tmp-node' );

afterAll( () => rm( OUT, { recursive: true, force: true } ) );

it( 'opens an IFC file in Node with the built package', async () => {

	await esbuild.build( { ...codeOptions( { out: OUT } ), logLevel: 'warning' } );
	const script = `
		import { readFileSync } from 'node:fs';
		const { openIfc, summarizeFile } = await import( ${ JSON.stringify( pathToFileURL( resolve( OUT, 'index.js' ) ).href ) } );
		const file = await openIfc( readFileSync( ${ JSON.stringify( resolve( ROOT, 'apps/files/ifc/window_wall.ifc' ) ) } ), 'window_wall.ifc' );
		console.log( JSON.stringify( await summarizeFile( file ) ) );
	`;
	const output = execFileSync( process.execPath, [ '--input-type=module', '-e', script ], { cwd: ROOT, encoding: 'utf8' } );
	const summary = JSON.parse( output.trim().split( '\n' ).at( - 1 )! );
	expect( summary ).toMatchObject( { schema: 'IFC4' } );
	expect( summary.products ).toBeGreaterThan( 0 );

}, 120_000 );
