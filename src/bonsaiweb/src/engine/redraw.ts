// This file was generated with the assistance of an AI coding tool.
//
// Drawing again what an edit of a live IFC file changed, and nothing else.
//
//   wall.set( 'ObjectPlacement', moved );
//   markEdited( project, modelId );
//   await redrawObjects( project, modelId, [ wall.id() ] );
//
// The products stream again from the live file into the model's viewer
// source, then the objects drawn before go, so nothing blinks. The
// project's visibility and colours apply to the new objects, and the
// selection follows them. The .ifcview no longer matches the model, so a
// save writes none.

import { update } from '../project/index.js';
import type { Project } from '../project/index.js';
import { objectIdsOfModel } from './access.js';
import { settled } from './engine.js';
import { loadIfcLayer } from './ifc.js';
import type { Shape } from './viewer-api.js';

// `ids` are the entity ids of the products in the live file; `removed` the
// GlobalIds of the products the edit deleted.
export async function redrawObjects( project: Project, modelId: string, ids: number[], removed: string[] = [] ): Promise<void> {

	const engine = project.engine;
	const model = engine?.models.get( modelId );
	const api = engine?.viewer;
	if ( ! engine || ! api || ! model?.file || model.sourceId == null ) throw new Error( 'redrawObjects: that model is not drawn from a live IFC file' );
	const file = model.file;
	const guids = [ ...removed, ...ids.map( ( id ) => file.byId( id ).get( 'GlobalId' ) ).filter( ( guid ): guid is string => typeof guid === 'string' && !! guid ) ];
	if ( ! guids.length ) return;
	update( project, ( draft ) => {

		const record = draft.current.models.find( ( item ) => item.id === modelId );
		if ( record ) record.viewStale = true;

	} );
	const stale = new Set( await objectIdsOfModel( project, modelId, guids ) );
	const selected = api.getSelectedObjects().filter( ( row ) => stale.has( row.objectId ) ).map( ( row ) => row.guid );
	let shapeCount = 0;
	if ( ids.length ) {

		const { sessionModelId } = api.streamBegin( { sourceId: model.sourceId } );
		const shapes: Shape[] = [];
		try {

			const result = await ( await loadIfcLayer() ).streamShapes( file, { only: ids, onShape: ( shape ) => void shapes.push( shape ) } );
			if ( shapes.length ) api.streamShapes( sessionModelId, shapes );
			// the viewer reports the source drawn: the project applies to the new objects
			await api.streamEnd( sessionModelId, { georef: result.georef } );
			shapeCount = shapes.length;

		} catch ( error ) {

			api.streamCancel( sessionModelId );
			throw error;

		}

	}

	if ( stale.size ) api.removeObjects( [ ...stale ] );
	if ( shapeCount ) {

		await settled( engine );
		const again = await objectIdsOfModel( project, modelId, selected );
		if ( again.length ) api.addToSelection( again );

	}

	api.requestRedraw();

}
