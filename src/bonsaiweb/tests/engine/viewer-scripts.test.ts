// This file was generated with the assistance of an AI coding tool.
//
// The viewer scripts the build copies to dist/viewer keep the patch that
// drops the per-frame '[info] [frame] … fps' line: a viewer build without
// it floods the console.

import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';

it( 'ifcviewer.js filters the frame heartbeat', async () => {

	const source = await readFile( new URL( '../../node_modules/@aeco-dev/viewer/dist/ifcviewer.js', import.meta.url ), 'utf8' );
	expect( source ).toMatch( /verboseFrames/ );
	expect( source ).toMatch( /startsWith\(\s*['"`]\[info\] \[frame\]['"`]\s*\)/ );

} );
