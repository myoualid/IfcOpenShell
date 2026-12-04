// This file was generated with the assistance of an AI coding tool.
//
// For the tests of a page or an add-on: a project drawn by a fake viewer,
// in Node, with no WebGPU and no wasm.
//
//   import { createTestProject, testOperation } from '@aeco-dev/bonsaiweb/testing';
//
//   const { project, viewer } = await createTestProject( [ 'g1', 'g2' ] );
//   await setHidden( project, [ 'g1' ] );
//   viewer.state();                                   // { hidden: [ 1 ], colors: {} }
//   await testOperation( project, countsTotal, {} );  // an operation not in the catalog

import { createEngine, whenSettled, trackModel } from '../engine/engine.js';
import type { Engine } from '../engine/types.js';
import type { File as IfcFile } from 'ifcopenshell';
import { addLocalModel } from '../project/saved.js';
import { createProject, update } from '../project/project.js';
import type { Project } from '../project/types.js';
import { runOperation } from '../catalog/catalog.js';
import type { Operation } from '../catalog/operation.js';
import { fakeViewer } from './fake-viewer.js';
import type { FakeViewer } from './fake-viewer.js';

export { fakeViewer };
export type { FakeViewer };

// Adds a drawn model with these GlobalIds, and its live file when given.
export async function addTestModel( project: Project, viewer: FakeViewer, name: string, guids: string[], file: IfcFile | null = null ): Promise<{ modelId: string, sourceId: number }> {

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

// A project with one drawn model, house.ifcview, of these GlobalIds.
export async function createTestProject( guids: string[] = [ 'a', 'b', 'c' ] ): Promise<{ project: Project, engine: Engine, viewer: FakeViewer, modelId: string, sourceId: number }> {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer } );
	const project = createProject( engine );
	const { modelId, sourceId } = await addTestModel( project, viewer, 'house.ifcview', guids );
	return { project, engine, viewer, modelId, sourceId };

}

// Runs an operation as run() does, without the catalog and without an undo step.
export function testOperation( project: Project, operation: Operation, args: Record<string, unknown> = {} ): Promise<unknown> {

	return runOperation( project, operation, args, { step: false } );

}
