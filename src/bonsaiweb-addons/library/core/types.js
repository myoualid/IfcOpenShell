// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Types (the "families" of the library): create, duplicate, rename, delete,
// change class, attributes, property and quantity sets, pset templates and
// classification references. Psets work on materials and profiles too.

import * as ClassificationAPI from 'ifcopenshell/api/classification';
import * as PsetAPI from 'ifcopenshell/api/pset';
import * as PsetTemplateAPI from 'ifcopenshell/api/pset_template';
import * as RootAPI from 'ifcopenshell/api/root';
import * as TypeAPI from 'ifcopenshell/api/type';
import * as ElementUtil from 'ifcopenshell/util/element';
import { tool } from '@aeco-dev/bonsaiweb';

import { byType, inverse, need, plain, ref } from './graph.js';
import { describeGeometry } from './geometry.js';
import { materialOf } from './materials.js';

const { Element } = tool;

// Attributes the editor never writes directly.
const RESERVED = new Set( [ 'GlobalId', 'OwnerHistory', 'HasPropertySets', 'RepresentationMaps', 'HasContext' ] );

// --- Reading --------------------------------------------------------------------

export function occurrencesOf( type ) {

	return ElementUtil.getTypes( type ) ?? [];

}

function attributesOf( entity ) {

	const out = {};
	for ( const name of entity.getAttributeNames?.() ?? [] ) {

		if ( RESERVED.has( name ) ) continue;
		const value = Element.get( entity, name );
		if ( value !== null && typeof value === 'object' && typeof value.isA === 'function' && value.id() !== 0 ) continue;
		if ( Array.isArray( value ) && value.some( ( v ) => v && typeof v.isA === 'function' && v.id() !== 0 ) ) continue;
		out[ name ] = plain( value );

	}

	return out;

}

export function psetsOf( entity, { qtosOnly = false, psetsOnly = false } = {} ) {

	const sets = ElementUtil.getPsets( entity, { qtosOnly, psetsOnly } ) ?? {};
	return Object.entries( sets ).map( ( [ name, values ] ) => {

		const { id, ...properties } = values;
		return { name, id, properties };

	} );

}

function classificationsOf( file, entity ) {

	return inverse( file, entity )
		.filter( ( rel ) => rel.isA( 'IfcRelAssociatesClassification' ) )
		.map( ( rel ) => rel.RelatingClassification )
		.map( ( reference ) => ( {
			...ref( reference ),
			identification: Element.get( reference, 'Identification' ) ?? Element.get( reference, 'ItemReference' ) ?? null,
			source: Element.get( reference, 'ReferencedSource' )?.Name ?? null,
		} ) );

}

export function listTypes( file, { ifcClass = 'IfcTypeProduct' } = {} ) {

	return byType( file, ifcClass ).map( ( type ) => {

		const definition = ElementUtil.getPset( type, 'ACG_Parametric', { prop: 'Definition' } );
		return {
			...ref( type ),
			predefinedType: Element.get( type, 'PredefinedType' ) ?? null,
			occurrences: occurrencesOf( type ).length,
			hasGeometry: ( Element.get( type, 'RepresentationMaps' ) ?? [] ).length > 0,
			parametric: Boolean( definition ),
			// The group of an imported ConstructionProtocol thing (lifting, plant…),
			// read from its recipe's source without parsing the whole recipe.
			group: /"source":"ConstructionProtocol\/([^/"]+)\//.exec( definition ?? '' )?.[ 1 ] ?? null,
		};

	} );

}

/** Everything the editor shows for one type. */
export function describeType( file, type ) {

	return {
		...ref( type ),
		globalId: type.GlobalId,
		attributes: attributesOf( type ),
		psets: psetsOf( type, { psetsOnly: true } ),
		qtos: psetsOf( type, { qtosOnly: true } ),
		material: materialOf( file, type ),
		geometry: describeGeometry( file, type ),
		classifications: classificationsOf( file, type ),
		occurrences: occurrencesOf( type ).map( ref ),
	};

}

// --- Writing --------------------------------------------------------------------

export function createType( file, { ifcClass = 'IfcBuildingElementProxyType', name = 'New type', predefinedType = null } = {} ) {

	if ( ! /Type$|Style$/.test( ifcClass ) ) throw new Error( `${ ifcClass } is not a type class` );
	return RootAPI.createEntity( file, { ifcClass, name, predefinedType: predefinedType ?? undefined } );

}

/** A copy of a type with its psets, material and geometry (not its occurrences). */
export function duplicateType( file, type, { name = null } = {} ) {

	const copy = RootAPI.copyClass( file, type );
	copy.Name = name ?? `${ type.Name ?? 'Type' } copy`;
	return copy;

}

export function editAttributes( file, entity, attributes = {} ) {

	for ( const [ name, value ] of Object.entries( attributes ) ) {

		if ( RESERVED.has( name ) ) throw new Error( `${ name } cannot be edited here` );
		entity[ name ] = value === '' ? null : value;

	}

	return entity;

}

export function reassignClass( file, type, { ifcClass, predefinedType = null } ) {

	return RootAPI.reassignClass( file, type, { ifcClass, predefinedType: predefinedType ?? undefined } );

}

/** Delete a type. Its occurrences keep their geometry only if `keepOccurrences`. */
export function removeType( file, type, { removeOccurrences = false } = {} ) {

	const occurrences = occurrencesOf( type );
	if ( occurrences.length && ! removeOccurrences ) TypeAPI.unassignType( file, occurrences );
	else for ( const occurrence of occurrences ) RootAPI.removeProduct( file, occurrence );
	RootAPI.removeProduct( file, type );

}

/** Move every occurrence of `from` to `to` (Revit's replace type). */
export function replaceType( file, from, to ) {

	const occurrences = occurrencesOf( from );
	if ( occurrences.length ) TypeAPI.assignType( file, occurrences, to );
	return occurrences.length;

}

// --- Property sets ---------------------------------------------------------------

function findSet( entity, name ) {

	const id = ElementUtil.getPset( entity, name, { prop: 'id' } );
	return id ? entity.file?.byId?.( id ) ?? null : null;

}

/** Set properties of a pset (made when missing). A null value removes a property. */
export function setPset( file, entity, name, properties = {} ) {

	// Lists and objects go in as JSON text: the JS edit_pset cannot write
	// list values without a template.
	properties = Object.fromEntries( Object.entries( properties ).map( ( [ k, v ] ) => [ k, v !== null && typeof v === 'object' ? JSON.stringify( v ) : v ] ) );
	const id = ElementUtil.getPset( entity, name, { prop: 'id' } );
	const pset = id ? file.byId( id ) : PsetAPI.addPset( file, entity, name );
	PsetAPI.editPset( file, pset, { properties } );
	return pset;

}

export function setQto( file, entity, name, properties = {} ) {

	const id = ElementUtil.getPset( entity, name, { prop: 'id' } );
	const qto = id ? file.byId( id ) : PsetAPI.addQto( file, entity, name );
	PsetAPI.editQto( file, qto, { properties } );
	return qto;

}

export function renamePset( file, entity, name, newName ) {

	const id = ElementUtil.getPset( entity, name, { prop: 'id' } );
	if ( ! id ) throw new Error( `No ${ name }` );
	file.byId( id ).Name = newName;

}

export function removePset( file, entity, name ) {

	const id = ElementUtil.getPset( entity, name, { prop: 'id' } );
	if ( ! id ) return false;
	PsetAPI.removePset( file, entity, file.byId( id ) );
	return true;

}

/** The same pset values on many types at once. */
export function batchSetPset( file, entities, name, properties ) {

	return entities.map( ( entity ) => setPset( file, entity, name, properties ) );

}

// --- Pset templates --------------------------------------------------------------

export function listPsetTemplates( file ) {

	return byType( file, 'IfcPropertySetTemplate' ).map( ( t ) => ( {
		...ref( t ),
		templateType: Element.get( t, 'TemplateType' ),
		applicableEntity: Element.get( t, 'ApplicableEntity' ),
		properties: ( t.HasPropertyTemplates ?? [] ).map( ( p ) => ( { ...ref( p ), measure: Element.get( p, 'PrimaryMeasureType' ) ?? null, templateType: Element.get( p, 'TemplateType' ) ?? null } ) ),
	} ) );

}

export function createPsetTemplate( file, { name, applicableEntity = 'IfcTypeObject', templateType = 'PSET_TYPEDRIVENONLY', properties = [] } ) {

	const template = PsetTemplateAPI.addPsetTemplate( file, { name, templateType, applicableEntity } );
	for ( const p of properties ) addPropertyTemplate( file, template, p );
	return template;

}

export function addPropertyTemplate( file, template, { name, description = null, measure = 'IfcLabel', templateType = 'P_SINGLEVALUE' } ) {

	return PsetTemplateAPI.addPropTemplate( file, template, { name, description, templateType, primaryMeasureType: measure } );

}

export function editPsetTemplate( file, template, attributes ) {

	PsetTemplateAPI.editPsetTemplate( file, template, attributes );
	return template;

}

/** A pset on an entity with every property of a template (empty values). */
export function applyPsetTemplate( file, entity, template ) {

	const properties = {};
	for ( const p of template.HasPropertyTemplates ?? [] ) {

		const measure = Element.get( p, 'PrimaryMeasureType' ) ?? 'IfcLabel';
		properties[ p.Name ] = /Boolean|Logical/.test( measure ) ? false : /Label|Text|Identifier/.test( measure ) ? '' : 0;

	}

	const existing = findSet( entity, template.Name );
	return setPset( file, entity, template.Name, existing ? {} : properties );

}

// --- Classification ---------------------------------------------------------------

export function listClassifications( file ) {

	return byType( file, 'IfcClassification' ).map( ( c ) => ( {
		...ref( c ),
		edition: Element.get( c, 'Edition' ) ?? null,
		references: byType( file, 'IfcClassificationReference' ).filter( ( r ) => Element.get( r, 'ReferencedSource' )?.id() === c.id() ).map( ( r ) => ( { ...ref( r ), identification: Element.get( r, 'Identification' ) ?? Element.get( r, 'ItemReference' ) ?? null } ) ),
	} ) );

}

export function addClassification( file, { name, edition = null, source = null } ) {

	const classification = ClassificationAPI.addClassification( file, name );
	if ( edition ) classification.Edition = edition;
	if ( source ) classification.Source = source;
	return classification;

}

export function classify( file, entities, { classification, identification, name = null } ) {

	return ClassificationAPI.addReference( file, entities, { identification, name, classification: need( file, classification, 'IfcClassification' ) } );

}

export function unclassify( file, entities, reference ) {

	ClassificationAPI.removeReference( file, reference, entities );

}
