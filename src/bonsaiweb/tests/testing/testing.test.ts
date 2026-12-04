// This file was generated with the assistance of an AI coding tool.
//
// The testing entry: a project drawn by a fake viewer, in Node.

import { expect, it } from 'vitest';
import { setHidden } from '../../src/object/index.js';
import { addTestModel, createTestProject } from '../../src/testing/index.js';

it( 'draws a test project, and adds a model to it', async () => {

	const { project, viewer } = await createTestProject( [ 'g1', 'g2' ] );
	await setHidden( project, [ 'g1' ] );
	expect( viewer.state() ).toEqual( { hidden: [ 1 ], colors: {} } );
	await addTestModel( project, viewer, 'more.ifcview', [ 'm1' ] );
	expect( project.current.models.map( ( model ) => model.name ) ).toEqual( [ 'house.ifcview', 'more.ifcview' ] );

} );
