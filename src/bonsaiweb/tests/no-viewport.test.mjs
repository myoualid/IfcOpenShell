// This file was generated with the assistance of an AI coding tool.
//
// A session with no viewport (viewport: false): no viewer and no DOM, in
// plain Node. IFC files open as live files; viewer operations cancel.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { createBonsai } = await import( '../src/index.js' );

test( 'a session with no viewport opens and saves IFC without a DOM', async () => {

	assert.equal( typeof globalThis.document, 'undefined', 'this test runs with no DOM' );
	const bonsai = await createBonsai( { viewport: false } );
	try {

		assert.equal( bonsai.viewport, null );
		assert.equal( bonsai.tool.Viewer.api(), null );
		assert.equal( await bonsai.tool.Viewer.ready(), null );

		const bytes = await readFile( new URL( './window_wall.ifc', import.meta.url ) );
		await bonsai.ops.run( 'model.load', { source: new File( [ bytes ], 'window_wall.ifc' ) } );
		const [ model ] = bonsai.tool.Models.list();
		assert.ok( model?.file, 'the model is a live file' );

		await assert.rejects( bonsai.ops.run( 'view.fit' ), { code: 'NOT_ALLOWED' } );
		const { files } = await bonsai.tool.Federation.save();
		assert.deepEqual( files.map( ( file ) => file.name ).sort(), [ 'project.bonsaiweb.json', 'project.ifcfed', 'window_wall.ifc' ] );

	} finally {

		bonsai.destroy();

	}

} );
