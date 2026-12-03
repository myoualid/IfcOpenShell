// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Which products an edit drew differently, so a viewer draws only those again.
//
//   const before = doc.toString();
//   await doc.run( 'item.edit', { item, depth: 3 } );
//   changedProducts( doc.file, before );   // { products: [ 412 ], removed: [] }
//
// The two STEP texts are compared line by line: entity ids survive a write, so
// a line that differs is an entity the edit changed. From each one the graph is
// walked towards the products that draw it: up through the entities that refer
// to it (an item to its representation, a placement to the placements under
// it, a material to its layers) and across the relationships that carry
// geometry to other objects (a type to its occurrences, a material to its
// elements, an opening to its wall). Property sets, the owner history and the
// other relationships draw nothing, and the walk stops there.

import { attr, isEntity } from './graph.js';

const LINE = /^#(\d+)\s*=\s*(.+?);?\s*$/;
const GUID = /^[A-Z0-9_]+\s*\(\s*'([0-9A-Za-z_$]{22})'/;

// Entities that pass a change on to what they point at: the attribute that
// points, and the class of what it points at.
const CARRIERS = {
	IfcRelDefinesByType: [ 'RelatedObjects', 'IfcObjectDefinition' ],
	IfcRelAssociatesMaterial: [ 'RelatedObjects', 'IfcObjectDefinition' ],
	IfcRelVoidsElement: [ 'RelatingBuildingElement', 'IfcObjectDefinition' ],
	IfcRelProjectsElement: [ 'RelatingElement', 'IfcObjectDefinition' ],
	IfcStyledItem: [ 'Item', 'IfcRepresentationItem' ],
	IfcMaterialDefinitionRepresentation: [ 'RepresentedMaterial', 'IfcMaterial' ],
};
const CARRIER_LINE = new RegExp( `^(${ Object.keys( CARRIERS ).join( '|' ) })\\s*\\(`, 'i' );

// Entities that draw nothing: a change that reaches one goes no further.
const INERT = [ 'IfcOwnerHistory', 'IfcPropertyDefinition', 'IfcPropertyAbstraction', 'IfcProperty', 'IfcPhysicalQuantity', 'IfcPresentationLayerAssignment' ];

function isA( entity, name ) {

	try {

		return entity.isA( name );

	} catch {

		return false;

	}

}

function entityLines( text ) {

	const lines = new Map();
	for ( const line of text.split( '\n' ) ) {

		const match = LINE.exec( line );
		if ( match ) lines.set( Number( match[ 1 ] ), match[ 2 ] );

	}

	return lines;

}

const refs = ( line ) => new Set( [ ...( line ?? '' ).matchAll( /#(\d+)/g ) ].map( ( match ) => Number( match[ 1 ] ) ) );
const guidOf = ( line ) => GUID.exec( line ?? '' )?.[ 1 ] ?? null;
// The class a carrier line points at, or undefined for any other line.
const targetOf = ( line ) => Object.entries( CARRIERS ).find( ( [ name ] ) => name.toLowerCase() === CARRIER_LINE.exec( line )?.[ 1 ].toLowerCase() )?.[ 1 ][ 1 ];

/**
 * The products of `file` that `after` (default: the file as it is) draws
 * differently from `before`, two STEP texts of that file:
 * { products: entity ids, removed: GlobalIds no longer in the file }.
 * null when the edit changed the project itself, so everything may differ.
 */
export function changedProducts( file, before, after = file.toString() ) {

	const was = entityLines( before ), now = entityLines( after );
	const seeds = new Set(), removed = new Set();
	// A type draws by its representation maps and its material, which are
	// entities of their own: its own line (name, property sets) draws nothing.
	for ( const [ id, line ] of now ) if ( was.get( id ) !== line && ! isA( file.byId( id ), 'IfcTypeObject' ) ) seeds.add( id );
	for ( const [ id, line ] of was ) {

		const current = now.get( id );
		if ( current === line ) continue;
		const guid = guidOf( line );
		if ( guid && guid !== guidOf( current ) ) removed.add( guid );
		// What a carrier pointed at before the edit changes with it.
		const target = targetOf( line );
		if ( target ) {

			const kept = refs( current );
			for ( const ref of refs( line ) ) if ( ! kept.has( ref ) && now.has( ref ) && isA( file.byId( ref ), target ) ) seeds.add( ref );

		}

	}

	const products = new Set(), seen = new Set();
	const stack = [ ...seeds ].map( ( id ) => file.byId( id ) );
	const inverses = ( entity ) => stack.push( ...file.getInverse( entity ) );
	while ( stack.length ) {

		const entity = stack.pop();
		if ( ! isEntity( entity ) || seen.has( entity.id() ) ) continue;
		seen.add( entity.id() );
		if ( isA( entity, 'IfcProject' ) ) return null;
		if ( INERT.some( ( name ) => isA( entity, name ) ) ) continue;
		if ( isA( entity, 'IfcProduct' ) ) {

			products.add( entity.id() );
			// An opening or a projection changes the element it is cut from.
			for ( const rel of file.getInverse( entity ) ) if ( isA( rel, 'IfcRelVoidsElement' ) || isA( rel, 'IfcRelProjectsElement' ) ) stack.push( rel );
			continue;

		}

		const carrier = Object.keys( CARRIERS ).find( ( name ) => isA( entity, name ) );
		if ( carrier ) stack.push( ...[ attr( entity, CARRIERS[ carrier ][ 0 ] ) ?? [] ].flat() );
		if ( isA( entity, 'IfcRelationship' ) ) continue;
		// Groups, libraries and processes are not drawn; a type is, by its occurrences.
		if ( isA( entity, 'IfcObjectDefinition' ) && ! isA( entity, 'IfcTypeObject' ) ) continue;
		inverses( entity );

	}

	return { products: [ ...products ], removed: [ ...removed ] };

}
