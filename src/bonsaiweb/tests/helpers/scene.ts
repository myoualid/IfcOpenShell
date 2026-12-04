// This file was generated with the assistance of an AI coding tool.
//
// A project drawn by a fake viewer, for the domain tests.
//
//   const { project, viewer, modelId } = await scene( [ 'a', 'b' ] );
//   const { project, file, walls } = await liveScene();   // with a live IFC4 file

import * as ifcopenshell from 'ifcopenshell';
import { createEngine, settled, trackModel } from '../../src/engine/index.js';
import { loadSchema } from '../../src/ifc/index.js';
import { addLocalModel, createProject, update } from '../../src/project/index.js';
import type { Project } from '../../src/project/index.js';
import { fakeViewer } from './fake-viewer.js';
import type { FakeViewer } from './fake-viewer.js';

export const tick = (): Promise<void> => new Promise( ( done ) => setTimeout( done, 0 ) );

// Adds a drawn model with these GlobalIds to a project.
export async function addDrawn( project: Project, viewer: FakeViewer, name: string, guids: string[], file: ifcopenshell.File | null = null ): Promise<{ modelId: string, sourceId: number }> {

	const sourceId = await viewer.addFile( { name } as File );
	let modelId = '';
	update( project, ( draft ) => {

		modelId = addLocalModel( draft.saved, name );

	} );
	trackModel( project, { modelId, name, sourceId, file } );
	viewer.arrive( sourceId, guids );
	await settled( project.engine! );
	return { modelId, sourceId };

}

export async function scene( guids = [ 'a', 'b', 'c' ] ) {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer } );
	const project = createProject( engine );
	const { modelId, sourceId } = await addDrawn( project, viewer, 'house.ifcview', guids );
	return { viewer, engine, project, modelId, sourceId };

}

// A live IFC4 file of two walls and a window, drawn by the fake viewer.
export async function liveScene() {

	await loadSchema( 'ifc4' );
	const file = new ifcopenshell.File( 'IFC4' );
	file.create( 'IfcProject', { GlobalId: ifcopenshell.guid.new(), Name: 'House' } );
	const walls = [ '0WALL00000000000000001', '0WALL00000000000000002' ].map( ( guid, i ) => file.create( 'IfcWall', { GlobalId: guid, Name: `W${ i + 1 }` } ) );
	const window = file.create( 'IfcWindow', { GlobalId: '0WIND00000000000000001', Name: 'Win' } );
	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer } );
	const project = createProject( engine );
	const { modelId, sourceId } = await addDrawn( project, viewer, 'house.ifc', [ ...walls, window ].map( ( entity ) => String( entity.get( 'GlobalId' ) ) ), file );
	return { viewer, engine, project, modelId, sourceId, file, walls, window };

}
