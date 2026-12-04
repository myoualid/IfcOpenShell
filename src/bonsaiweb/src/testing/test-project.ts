// This file was generated with the assistance of an AI coding tool.
//
// A project drawn by a fake viewer, in Node, with no WebGPU and no wasm.
// createTestProject and addTestModel are public; the scene functions give
// the library's own tests the fake viewer too.

import type { File as IfcFile } from 'ifcopenshell';
import { createEngine, trackModel, whenSettled } from '../engine/engine.js';
import type { Engine } from '../engine/types.js';
import { bonsaiError } from '../project/errors.js';
import { addLocalModel } from '../project/saved.js';
import { createProject, update } from '../project/project.js';
import type { Project } from '../project/types.js';
import { fakeViewer } from './fake-viewer.js';
import type { FakeViewer } from './fake-viewer.js';

/** Adds a model that the fake viewer draws with these GlobalIds. */
export async function addFakeModel( project: Project, viewer: FakeViewer, name: string, guids: string[], file: IfcFile | null = null ): Promise<{ modelId: string, sourceId: number }> {

	const sourceId = await viewer.addFile( { name } as File );
	let modelId = '';
	update( project, ( draft ) => {

		modelId = addLocalModel( draft.saved, name );

	} );
	trackModel( project, { modelId, name, sourceId, file } );
	viewer.arrive( sourceId, guids );
	await whenSettled( project.engine! );
	return { modelId, sourceId };

}

/** A project on a fake viewer, with one model of these GlobalIds. */
export async function createFakeScene( guids: string[] = [ 'a', 'b', 'c' ] ): Promise<{ project: Project, engine: Engine, viewer: FakeViewer, modelId: string, sourceId: number }> {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer } );
	const project = createProject( engine );
	const { modelId, sourceId } = await addFakeModel( project, viewer, 'house.ifcview', guids );
	return { project, engine, viewer, modelId, sourceId };

}

/**
 * A project on a fake viewer, with one model, `house.ifcview`, whose
 * elements have these GlobalIds. The functions that need the viewer work
 * on it: select, hide, colour, the camera.
 */
export async function createTestProject( guids: string[] = [ 'a', 'b', 'c' ] ): Promise<{ project: Project, engine: Engine, modelId: string }> {

	const { project, engine, modelId } = await createFakeScene( guids );
	return { project, engine, modelId };

}

/**
 * Adds a model to a test project: its elements have these GlobalIds, and
 * `file` is its live IFC file when a test needs one. Returns its model id.
 */
export async function addTestModel( project: Project, name: string, guids: string[], file: IfcFile | null = null ): Promise<string> {

	const viewer = project.engine?.viewer as FakeViewer | null | undefined;
	if ( ! viewer?.arrive ) throw bonsaiError( 'NOT_ALLOWED', 'addTestModel takes a project of createTestProject' );
	return ( await addFakeModel( project, viewer, name, guids, file ) ).modelId;

}
