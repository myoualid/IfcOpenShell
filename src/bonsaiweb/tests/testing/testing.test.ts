// This file was generated with the assistance of an AI coding tool.
//
// The testing entry: a project drawn by a fake viewer, and an operation run
// without the catalog.

import { expect, it } from 'vitest';
import { defineOperation, p } from '../../src/catalog/index.js';
import { setHidden } from '../../src/object/index.js';
import { isBonsaiError } from '../../src/project/index.js';
import { createTestProject, testOperation } from '../../src/testing/index.js';
import { attachUndo } from '../../src/undo/index.js';

it( 'draws a test project, and runs an operation with no catalog and no undo step', async () => {

	const { project, viewer } = await createTestProject( [ 'g1', 'g2' ] );
	await setHidden( project, [ 'g1' ] );
	expect( viewer.state() ).toEqual( { hidden: [ 1 ], colors: {} } );
	attachUndo( project );
	const hide = defineOperation( {
		id: 'test.hide',
		label: 'Hide',
		undoable: true,
		params: { guid: p.string() },
		available: ( project ) => project.current.models.length > 0 || 'no model',
		run: ( project, { guid } ) => setHidden( project, [ guid ] ),
	} );
	await testOperation( project, hide, { guid: 'g2' } );
	expect( viewer.state().hidden ).toEqual( [ 1, 2 ] );
	// each change is its own step: testOperation adds none of its own
	expect( project.current.undo.undo ).toBe( 1 );
	await expect( testOperation( project, hide, {} ) ).rejects.toSatisfy( ( error ) => isBonsaiError( error ) && error.code === 'INVALID_ARGUMENT' );

} );
