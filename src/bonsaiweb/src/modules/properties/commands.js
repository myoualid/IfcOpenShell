// This file was generated with the assistance of an AI coding tool.

import { Command, cancelled } from '../../core/commands.js';
import { getContainer, getPredefinedType, getType } from 'ifcopenshell/util/element';
import { Element } from './element.js';
import { Pset } from './pset.js';

function rowsFromSet( sets ) {

	const result = [];
	for ( const [ title, properties ] of Object.entries( sets ) ) {

		const rows = [];
		for ( const [ key, value ] of Object.entries( properties ) ) {

			if ( key === 'id' ) continue;
			rows.push( { key, value } );

		}

		if ( rows.length ) result.push( { title, rows } );

	}

	return result;

}

// Type and storey only. A full inverse walk lists every relationship and
// stalls the properties panel on large models.
function typeAndStorey( element ) {

	const rows = [];
	const type = getType( element );
	if ( type && type !== element ) {

		rows.push( { key: 'Type', value: Element.displayName( type ) } );

	}

	const storey = storeyOf( element );
	if ( storey ) rows.push( { key: 'Storey', value: Element.displayName( storey ) } );
	return rows;

}

function storeyOf( element ) {

	const seen = new Set();
	let current = element;
	while ( current ) {

		const id = current.id();
		if ( seen.has( id ) ) return null;
		seen.add( id );
		const container = getContainer( current );
		if ( ! container ) return null;
		if ( container.isA( 'IfcBuildingStorey' ) ) return container;
		current = container;

	}

	return null;

}

function selectedElement( api, pick ) {

	if ( ! pick?.objectId ) return null;
	try {

		return api.getSelectedObjects().find( ( row ) => row.objectId === pick.objectId ) ?? null;

	} catch {

		return null;

	}

}

class ElementDescribe extends Command {

	static id = 'element.describe';
	static label = 'Describe Element';
	static description = 'Attributes, type, storey, property sets and quantity sets of one element. Without a pick it describes nothing.';
	static kind = 'query';
	static params = [ {
		name: 'pick',
		type: 'object',
		optional: true,
		description: 'A pick, as bonsai.state.get().session.active gives it.',
		properties: {
			objectId: { type: 'number' },
			guid: { type: 'string', description: 'IFC GlobalId' },
			sourceId: { type: 'number', description: 'the model id' },
		},
	} ];

	execute() {

		const state = {
			entity: { entity_class: 'No item selected', predefined_type: '' },
			attributes: [],
			relationships: [],
			property_sets: [],
			quantity_sets: [],
		};

		if ( ! this.pick?.objectId && ! this.pick?.guid ) return state;
		const selection = this.bonsai.ifc.entity( this.pick );
		const row = this.pick?.objectId ? selectedElement( this.bonsai.viewer.api, this.pick ) : null;

		if ( selection ) {

			state.entity.entity_class = selection.isA();
			const predefinedType = getPredefinedType( selection );
			if ( predefinedType ) state.entity.predefined_type = predefinedType;

			for ( const [ name, value ] of Element.getAttributes( selection ) ) {

				state.attributes.push( { key: name, value } );

			}

			state.relationships = typeAndStorey( selection );

			state.property_sets = rowsFromSet( Pset.getPsets( selection, { psetsOnly: true } ) );
			state.quantity_sets = rowsFromSet( Pset.getPsets( selection, { qtosOnly: true } ) );

		} else {

			// No live IFC. The v19 element row is {objectId, guid, name, type,
			// model, sourceId}; `type` is the IFC class. A click does not
			// carry name or class — getSelectedObjects() does, once the
			// element table has been fetched.
			const ifcClass = row?.type || this.pick.type;
			const name = row?.name || this.pick.name;
			if ( ifcClass ) state.entity.entity_class = ifcClass;
			state.entity.predefined_type = 'N/A';
			if ( name ) state.attributes.push( { key: 'Name', value: name } );

		}

		const guid = this.bonsai.ifc.globalId( this.pick ) || row?.guid;
		if ( guid && ! state.attributes.some( ( row ) => row.key === 'GlobalId' ) ) {

			state.attributes.unshift( { key: 'GlobalId', value: guid } );

		}

		return state;

	}

}

class ElementSummarize extends Command {

	static id = 'element.summarize';
	static label = 'Summarize Element';
	static description = 'One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. element.describe gives the values.';
	static kind = 'query';
	static params = [ { name: 'guid', type: 'string', optional: true, description: 'IFC GlobalId. Without it, the active element.' } ];

	execute() {

		const guid = this.guid || this.bonsai.ifc.globalId();
		if ( ! guid ) return cancelled( 'nothing is selected' );
		const found = this.bonsai.ifc.find( guid );
		if ( ! found ) return cancelled( `${ guid } is not in a live IFC file` );
		return { guid, model: found.model.name, ...this.bonsai.ifc.summarize( found.entity ) };

	}

}

export default [ ElementDescribe, ElementSummarize ];
