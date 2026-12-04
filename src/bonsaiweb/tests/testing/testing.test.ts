// This file was generated with the assistance of an AI coding tool.
//
// The testing part: a project drawn by a fake viewer, in Node.

import { expect, it } from 'vitest';
import { setHidden } from '../../src/object/visibility.js';
import { addTestModel, createTestProject } from '../../src/testing/test-project.js';

it( 'draws a test project, and adds a model to it', async () => {

	const { project, modelId } = await createTestProject( [ 'g1', 'g2' ] );
	await setHidden( project, [ 'g1' ] );
	expect( project.saved.objects[ modelId ] ).toMatchObject( { except: [ 'g1' ] } );
	const added = await addTestModel( project, 'more.ifcview', [ 'm1' ] );
	expect( project.current.models.map( ( model ) => [ model.id, model.name ] ) ).toEqual( [[ modelId, 'house.ifcview' ], [ added, 'more.ifcview' ]] );

} );
