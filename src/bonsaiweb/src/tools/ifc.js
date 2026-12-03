// This file was generated with the assistance of an AI coding tool.

// The live ifcopenshell files of the models. A model is named by its
// document model id, and only by it. What an entity or a file is comes
// from the pure tools; Ifc only knows which file to look in. A pick is
// { objectId?, guid, modelId }; without one, the active object
// (state.session.active) is used.

import { initIfcOpenShell } from '../runtime.js';
import { SessionTool } from '../core/session-tool.js';
import { Element } from './element.js';
import { Project } from './project.js';

// ifcopenshell raises for an id or GlobalId that is not in the file, as in
// Python. Here "not in the file" becomes null, as
// ifcopenshell.api.project.append_asset's by_guid does.
function inFile( find ) {

	try {

		return find();

	} catch {

		return null;

	}

}

export class Ifc extends SessionTool {

	static activePick() {

		return this.bonsai.state.get().session.active;

	}

	// The live file of a model, or null.
	static get( modelId ) {

		return this.bonsai.tool.Models.get( modelId )?.file ?? null;

	}

	// The model id when exactly one model has a live file, else null. A page
	// with one model needs no model id; with two it must give one.
	static only() {

		const live = this.bonsai.tool.Models.list().filter( ( record ) => record.file );
		return live.length === 1 ? live[ 0 ].modelId : null;

	}

	// An entity of a model's live file by STEP id, or null when there is no
	// file, no such id, or it is not an `ifcClass` (when given).
	static byId( modelId, id, ifcClass ) {

		const file = this.get( modelId );
		if ( ! file || ! Number.isInteger( id ) ) return null;
		const entity = inFile( () => file.byId( id ) );
		return entity && ( ! ifcClass || entity.isA( ifcClass ) ) ? entity : null;

	}

	// An entity of a model's live file by GlobalId, or null.
	static byGuid( modelId, guid ) {

		const file = this.get( modelId );
		return file && guid ? inFile( () => file.byGuid( guid ) ) : null;

	}

	// Every entity of one class in a model's live file. `Window` is `IfcWindow`.
	static byType( modelId, ifcClass ) {

		const name = this.className( ifcClass );
		const file = this.get( modelId );
		return name && file ? file.byType( name ) : [];

	}

	// The entity with this GlobalId in any live file, and the model it is in, or null.
	static find( guid ) {

		if ( ! guid ) return null;
		for ( const model of this.bonsai.tool.Models.list() ) {

			const entity = model.file ? inFile( () => model.file.byGuid( guid ) ) : null;
			if ( entity ) return { entity, model };

		}

		return null;

	}

	// The live entity of a pick, or of the active element; null in a model
	// with no live file.
	static entity( pick = this.activePick() ) {

		return pick?.guid && pick.modelId ? this.byGuid( pick.modelId, pick.guid ) : null;

	}

	// GlobalId of a pick, or of the active element.
	static globalId( pick = this.activePick() ) {

		return pick?.guid || null;

	}

	// What the properties panel shows of a pick: Element.describe of its live
	// entity, or, with no live file, what the viewer knows (class, name).
	static describe( pick = this.activePick() ) {

		if ( ! pick?.objectId && ! pick?.guid ) {

			return { entity: { entity_class: 'No item selected', predefined_type: '' }, attributes: [], relationships: [], property_sets: [], quantity_sets: [] };

		}

		const entity = this.entity( pick );
		const state = entity ? Element.describe( entity ) : {
			// A click alone has no name until the viewer's element table is read.
			entity: { entity_class: pick.type || 'IfcProduct', predefined_type: 'N/A' },
			attributes: pick.name ? [ { key: 'Name', value: pick.name } ] : [],
			relationships: [],
			property_sets: [],
			quantity_sets: [],
		};
		if ( pick.guid && ! state.attributes.some( ( attribute ) => attribute.key === 'GlobalId' ) ) state.attributes.unshift( { key: 'GlobalId', value: pick.guid } );
		return state;

	}

	// What a model holds (Project.summary), with its id.
	static summary( record ) {

		return {
			modelId: record.modelId,
			name: record.name,
			...( record.file ? Project.summary( record.file ) : { schema: null, project: null, products: null, types: null } ),
		};

	}

	// 'window' → 'IfcWindow'; an empty name gives ''.
	static className( value ) {

		const raw = String( value ?? '' ).trim();
		if ( ! raw ) return '';
		return /^ifc/i.test( raw ) ? raw : `Ifc${ raw[ 0 ].toUpperCase() }${ raw.slice( 1 ) }`;

	}

	// A blank IFC4 file (Project.blank), once the IFC4 schema is loaded. The
	// caller registers it with Models.set or Models.add.
	static async createBlank( name = 'Project' ) {

		const runtime = await initIfcOpenShell();
		if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) await runtime.loadPlugin( 'schema', 'ifc4' );
		return Project.blank( name );

	}

	// Counts an edit of a model's live file: its record gets the next
	// `revision`, so the panels that show the model read it again and a
	// save writes the live file.
	static changed( modelId ) {

		const { Models } = this.bonsai.tool;
		const record = Models.get( modelId );
		if ( record ) Models.write( Models.list().map( ( item ) => item === record ? { ...record, revision: record.revision + 1 } : item ) );

	}

}
