// This file was generated with the assistance of an AI coding tool.
//
// A project drawn by a fake viewer, for the domain tests.
//
//   const { project, viewer, modelId } = await scene( [ 'a', 'b' ] );
//   const { project, file, walls } = await liveScene();   // with a live IFC4 file

import * as ifcopenshell from 'ifcopenshell';
import { createEngine } from '../../src/engine/index.js';
import { loadSchema } from '../../src/ifc/runtime.js';
import { createProject } from '../../src/project/index.js';
import { fakeViewer } from '../../src/testing/fake-viewer.js';
import { addFakeModel, createFakeScene } from '../../src/testing/test-project.js';

export const tick = (): Promise<void> => new Promise( ( done ) => setTimeout( done, 0 ) );

export const scene = createFakeScene;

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
	const { modelId, sourceId } = await addFakeModel( project, viewer, 'house.ifc', [ ...walls, window ].map( ( entity ) => String( entity.get( 'GlobalId' ) ) ), file );
	return { viewer, engine, project, modelId, sourceId, file, walls, window };

}
