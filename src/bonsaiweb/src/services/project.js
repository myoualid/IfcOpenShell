// This file was generated with the assistance of an AI coding tool.

// bonsai.project: save and open.
//
//   const { files, warnings } = await bonsai.project.save();   // [ { name, data } ], nothing written
//   const zip = await bonsai.project.saveZip();                // a File
//   await bonsai.project.write();                              // to options.storage
//   await bonsai.project.open( fileOrUrlOrEntries );
//   bonsai.project.toJSON();                                   // the document, no bytes
//   bonsai.project.dirty                                       // changed since the last save or open
//
// The library never decides where bytes go. `options.storage` does, with
// write( { filename, blob, files } ) and read() (persistence/storage.js).

import { writeStoredZip } from '../pipeline/zip.js';
import { writeProject } from '../persistence/project.js';
import { createLogger } from '../util/log.js';

const log = createLogger( 'project' );

export class Project {

	constructor( bonsai ) {

		this.bonsai = bonsai;

	}

	get name() {

		return this.bonsai.state.get().doc.project.name;

	}

	get dirty() {

		const { revision, session } = this.bonsai.state.get();
		return revision !== session.savedRevision || session.modelRevision !== session.savedModelRevision;

	}

	toJSON() {

		return structuredClone( this.bonsai.state.get().doc );

	}

	// Reads what the document cannot follow as it happens (the camera, the
	// false origin the viewer may have guessed, the section planes) into it.
	capture() {

		const { camera, origin, sections } = this.bonsai.viewer.capture();
		if ( ! camera ) return;
		this.bonsai.state.updateDoc( ( doc ) => {

			doc.project.homeView = {
				target: [ ...camera.target ],
				distance: Number( camera.distance ) || 50,
				yaw: Number( camera.yaw ) || 0,
				pitch: Number( camera.pitch ) || 0,
			};
			if ( origin ) doc.project.origin = { xyz: [ ...( origin.xyz ?? [ 0, 0, 0 ] ) ], rzDeg: Number( origin.rzDeg ) || 0 };
			doc.sections = sections ?? null;

		} );

	}

	// The bytes of each model: the .ifc (the live file when it was edited)
	// and the .ifcview while it still matches.
	async _payload() {

		const payload = new Map();
		for ( const record of this.bonsai.models.list() ) {

			if ( ! record.modelId ) continue;
			const ifc = this.bonsai.models.ifcBytes( record );
			let view = null;
			if ( this.bonsai.models.viewBytesValid( record ) ) {

				view = { name: record.view.name, data: new Uint8Array( await record.view.file.arrayBuffer() ) };

			}

			payload.set( record.modelId, { ifc, view } );

		}

		return payload;

	}

	// The project as files. Marks it saved.
	async save() {

		this.capture();
		const written = writeProject( this.bonsai.state.get().doc, await this._payload() );
		// The model paths are now the entry names. Not an undo step.
		this.bonsai.state.replaceDoc( written.doc );
		this.markSaved();
		if ( written.warnings.length ) log.warn( written.warnings.join( '\n' ) );
		this.bonsai.emit( 'projectSaved', { name: written.stem, warnings: written.warnings } );
		return { name: written.stem, files: written.files, warnings: written.warnings };

	}

	async saveZip() {

		const { name, files, warnings } = await this.save();
		return { file: new File( [ writeStoredZip( files ) ], `${ name }.zip`, { type: 'application/zip' } ), warnings };

	}

	// Saves to options.storage (or the storage given). Resolves with the
	// file name and the warnings, or null when the storage was cancelled.
	async write( storage = this.bonsai.options.storage ) {

		if ( ! storage ) throw new Error( 'project: no storage; pass options.storage, or call save()' );
		const { file, warnings } = await this.saveZip();
		const written = await storage.write( { filename: file.name, blob: file } );
		return written === false ? null : { filename: file.name, warnings };

	}

	markSaved() {

		const { revision, session } = this.bonsai.state.get();
		this.bonsai.models.markSaved();
		this.bonsai.state.setSession( { savedRevision: revision, savedModelRevision: session.modelRevision } );

	}

	// A File (any model or project type), a URL, or project entries
	// [ { path, bytes } ]. A project replaces the scene; a model is added.
	async open( source, options = {} ) {

		await this.bonsai.viewer.ready();
		if ( Array.isArray( source ) ) return this.bonsai.loader.openBag( source, options, options.label );
		if ( typeof source === 'string' ) return this.bonsai.loader.loadUrl( source, options );
		return this.bonsai.loader.loadFile( source, options );

	}

	// Reads storage and opens what it returns.
	async read( storage = this.bonsai.options.storage, options = {} ) {

		const source = await storage?.read?.();
		return source ? this.open( source, options ) : null;

	}

}
