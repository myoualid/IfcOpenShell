// This file was generated with the assistance of an AI coding tool.

// bonsai.models: one record per loaded model, holding what cannot go in the
// document: the live ifcopenshell file, the bytes it came from, the .ifcview,
// and the viewer source id.
//
//   {
//     sourceId,      the viewer's handle for this session (0, 1, 2, …)
//     modelId,       the document's id (doc.project.models), stable across saves
//     name,          the file name, .ifc or .ifcview
//     file,          the ifcopenshell file, or null while only the .ifcview is loaded
//     ifc,           { name, data } the .ifc bytes as loaded, or null
//     view,          { name, file } the .ifcview, or null
//     revision,      counts edits of `file`; savedRevision is the one last saved
//   }
//
// An IFC write goes through edit(), so a save knows the bytes as loaded are
// out of date and writes the live file instead.

function dispose( file ) {

	try {

		file?.dispose?.();

	} catch { /* already disposed */ }

}

const stem = ( name ) => String( name ).replace( /\.(ifc(view)?|glb|gltf)$/i, '' ).toLowerCase();

export class Models {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this.records = [];

	}

	list() {

		return this.records;

	}

	bySource( sourceId ) {

		return this.records.find( ( record ) => record.sourceId === sourceId ) ?? null;

	}

	byModelId( modelId ) {

		return this.records.find( ( record ) => record.modelId === modelId ) ?? null;

	}

	modelIdOf( sourceId ) {

		return this.bySource( sourceId )?.modelId ?? null;

	}

	sourceIdOf( modelId ) {

		return this.byModelId( modelId )?.sourceId ?? null;

	}

	// The record of the model with this file name: "house", "house.ifc" and
	// "house.ifcview" are one model. The latest wins.
	byName( name ) {

		const want = stem( name );
		return this.records.findLast( ( record ) => stem( record.name ) === want ) ?? null;

	}

	// The record for a key: a source id, a file name, or nothing for the last
	// model with a live file.
	find( key ) {

		if ( key === undefined || key === null ) return this.records.findLast( ( record ) => record.file ) ?? null;
		if ( typeof key === 'object' ) return this.records.includes( key ) ? key : null;
		if ( typeof key === 'number' ) return this.bySource( key );
		if ( typeof key === 'string' ) return this.byModelId( key ) ?? this.byName( key );
		return null;

	}

	// The live ifcopenshell file for a key (see find), or null.
	file( key ) {

		return this.find( key )?.file ?? null;

	}

	// Adds or updates the record of a source. Passing a file replaces and
	// disposes the previous one.
	set( sourceId, { name, file, modelId } = {} ) {

		let record = this.bySource( sourceId );
		if ( ! record ) {

			record = { sourceId, modelId: null, name: name ?? '', file: null, ifc: null, view: null, revision: 0, savedRevision: 0 };
			this.records.push( record );

		}

		if ( name ) record.name = name;
		if ( modelId ) record.modelId = modelId;
		if ( file != null && file !== record.file ) {

			dispose( record.file );
			record.file = file;

		}

		return record;

	}

	// Runs `fn( file, record )` on a model's live file and counts it as an
	// edit. Returns what fn returns.
	edit( key, fn ) {

		const record = this.find( key );
		if ( ! record?.file ) throw new Error( 'models: that model has no live IFC file' );
		const result = fn( record.file, record );
		this.touch( record );
		return result;

	}

	// Counts an edit of a model's live file that was made without edit().
	touch( key ) {

		const record = this.find( key );
		if ( ! record ) return;
		record.revision += 1;
		this.bonsai.emit( 'modelEdited', { sourceId: record.sourceId, revision: record.revision } );
		this.bonsai.state.setSession( { modelRevision: this.bonsai.state.get().session.modelRevision + 1 } );

	}

	// The .ifc to save: the bytes as loaded while there is no edit, else the
	// live file written out. { name, data } or null.
	ifcBytes( key ) {

		const record = this.find( key );
		if ( ! record ) return null;
		if ( record.ifc?.data && record.revision === 0 ) return record.ifc;
		if ( ! record.file?.toString ) return record.ifc?.data ? record.ifc : null;
		const data = new TextEncoder().encode( record.file.toString() );
		return { name: record.ifc?.name || record.name?.replace( /\.ifcview$/i, '.ifc' ) || 'model.ifc', data };

	}

	// True when the .ifcview no longer matches the live file. Edits do not
	// change geometry today, so the sidecar stays valid; a geometry edit
	// sets `record.viewStale`.
	viewBytesValid( record ) {

		return Boolean( record?.view?.file ) && ! record.viewStale;

	}

	get dirty() {

		return this.records.some( ( record ) => record.revision !== record.savedRevision );

	}

	markSaved() {

		for ( const record of this.records ) record.savedRevision = record.revision;

	}

	clear() {

		for ( const record of this.records ) dispose( record.file );
		this.records = [];

	}

}
