// This file was generated with the assistance of an AI coding tool.

// The models of the session. Each loaded model has one record in
// state.session.models, and nothing else holds a copy:
//
//   {
//     modelId,     the key: the document's id (doc.project.models)
//     sourceId,    the viewer's handle, or null; only the Viewer and Files tools read it
//     name,        the file name, .ifc or .ifcview
//     file,        the live ifcopenshell file, or null (an .ifcview only)
//     ifc,         { name, data } the .ifc bytes as loaded, or null
//     view,        { name, file } the .ifcview, or null
//     viewStale,   true once an edit redraws objects: the .ifcview is out of date
//     revision,    counts the edits of `file`
//     drawn,       true once the viewer has drawn it
//   }
//
// Each change writes a new array with a new record for the model that
// changed, so a panel that watches session.models redraws.

import { addLocalModel } from '../core/document.js';
import { SessionTool } from '../core/session-tool.js';

function dispose( file ) {

	try {

		file?.dispose?.();

	} catch { /* disposed already: nothing to release */ }

}

export class Models extends SessionTool {

	// Every record, in load order.
	static list() {

		return this.bonsai.state.get().session.models;

	}

	// The id of every model, in load order.
	static ids() {

		return this.list().map( ( record ) => record.modelId );

	}

	// The record of a model, or null.
	static get( modelId ) {

		return this.list().find( ( record ) => record.modelId === modelId ) ?? null;

	}

	// The record of a viewer source, or null. For the viewer side.
	static bySource( sourceId ) {

		return sourceId == null ? null : this.list().find( ( record ) => record.sourceId === sourceId ) ?? null;

	}

	static modelIdOf( sourceId ) {

		return this.bySource( sourceId )?.modelId ?? null;

	}

	// The record of the model with this file name: "house.ifc" and
	// "house.ifcview" are one model.
	static byName( name ) {

		const stem = ( value ) => String( value ).replace( /\.ifc(view)?$/i, '' ).toLowerCase();
		const want = stem( name );
		return this.list().find( ( record ) => stem( record.name ) === want ) ?? null;

	}

	// Adds a model: { name, modelId?, sourceId?, file?, ifc?, view? }. Without
	// a `modelId`, the model gets a new entry in the document; a model of an
	// opening project gives its own. `sourceId` is the viewer's handle, or
	// null for a model that the viewer does not draw (a session with no
	// viewport, a test). Returns the record.
	static add( { name, modelId = null, sourceId = null, file = null, ifc = null, view = null } ) {

		const record = { modelId, sourceId, name: name || '', file, ifc, view, viewStale: false, revision: 0, drawn: false };
		if ( ! record.modelId ) {

			this.bonsai.state.updateDoc( ( doc ) => {

				record.modelId = addLocalModel( doc, record.name || 'model.ifc' );

			} );

		}

		if ( this.get( record.modelId ) ) throw new Error( `models: "${ record.modelId }" is added twice` );
		this.write( [ ...this.list(), record ] );
		return record;

	}

	// Changes the record of a model: { name, file, ifc, view, viewStale,
	// drawn }. A new `file` disposes the previous one and starts the
	// revisions again. Returns the new record.
	static set( modelId, changes = {} ) {

		const old = this.get( modelId );
		if ( ! old ) throw new Error( `models: no model "${ modelId }"` );
		const record = { ...old };
		for ( const key of [ 'name', 'ifc', 'view', 'viewStale', 'drawn' ] ) if ( changes[ key ] !== undefined ) record[ key ] = changes[ key ];
		if ( changes.file && changes.file !== record.file ) {

			dispose( record.file );
			record.file = changes.file;
			record.revision = 0;

		}

		this.write( this.list().map( ( item ) => item === old ? record : item ) );
		return record;

	}

	static write( models ) {

		this.bonsai.state.setSession( { models } );

	}

	// The .ifc to save: the bytes as loaded while there is no edit, else the
	// live file written out. { name, data } or null.
	static ifcBytes( record ) {

		if ( record.ifc?.data && record.revision === 0 ) return record.ifc;
		if ( ! record.file?.toString ) return record.ifc?.data ? record.ifc : null;
		const data = new TextEncoder().encode( record.file.toString() );
		return { name: record.ifc?.name || record.name.replace( /\.ifcview$/i, '.ifc' ) || 'model.ifc', data };

	}

	// The .ifcview while it matches the live file. Edits that redraw objects
	// make it stale.
	static view( record ) {

		return record.view?.file && ! record.viewStale ? record.view : null;

	}

	// Removes every model and disposes its live file.
	static clear() {

		for ( const record of this.list() ) dispose( record.file );
		this.write( [] );

	}

}
