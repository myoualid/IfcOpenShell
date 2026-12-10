// This file was generated with the assistance of an AI coding tool.
//
// A context drawn by a fake viewer, for the tests.
//
//   const { context, viewer, modelId } = await scene( [ 'a', 'b' ] );
//   const { context, file, walls } = await liveScene();   // with a live IFC4 file

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import type { File as IfcFile } from '@aeco-dev/ifcopenshell';
import { createEngine, trackModel, whenSettled } from '../../src/engine/engine.js';
import { loadSchema } from '../../src/ifc/runtime.js';
import { createContext, update } from '../../src/context/context.js';
import { addLocalModel } from '../../src/model/load.js';
import type { Context } from '../../src/context/types.js';
import { fakeViewer } from './fake-viewer.js';
import type { FakeViewer } from './fake-viewer.js';

export const tick = (): Promise<void> => new Promise( ( done ) => setTimeout( done, 0 ) );

/** Adds a model that the fake viewer draws with these GlobalIds. */
export async function addFakeModel( context: Context, viewer: FakeViewer, name: string, guids: string[], file: IfcFile | null = null ): Promise<{ modelId: string, sourceId: number }> {

	const sourceId = await viewer.addFile( { name } as File );
	let modelId = '';
	update( context, ( draft ) => {

		modelId = addLocalModel( draft, name );

	} );
	trackModel( context, { modelId, name, sourceId, file } );
	viewer.arrive( sourceId, guids );
	await whenSettled( context.engine! );
	return { modelId, sourceId };

}

/** A context on a fake viewer, with one model of these GlobalIds. */
export async function scene( guids: string[] = [ 'a', 'b', 'c' ] ) {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer } );
	const context = createContext( engine );
	const { modelId, sourceId } = await addFakeModel( context, viewer, 'house.ifcview', guids );
	return { context, engine, viewer, modelId, sourceId };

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
	const context = createContext( engine );
	const { modelId, sourceId } = await addFakeModel( context, viewer, 'house.ifc', [ ...walls, window ].map( ( entity ) => String( entity.get( 'GlobalId' ) ) ), file );
	return { viewer, engine, context, modelId, sourceId, file, walls, window };

}
