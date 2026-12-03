// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Moving types between files, and the IfcProjectLibrary of a file.
//
//   copyAsset      a type with everything it needs (geometry, profiles,
//                  materials and their styles, psets, classification, nested
//                  types) into another file, reusing that file's contexts and
//                  same-named materials. Replaces api.project.append_asset,
//                  which the JS build cannot run.
//   openSandbox    a small file holding one type and a preview occurrence: the
//                  family editor works on it ("Edit family")
//   commitSandbox  the edited type back into the project, replacing the
//                  original and re-mapping its occurrences ("Load into project")
//
// ifcopenshell's file.add keeps a map from source to copied entities per target
// file, so every copy reads from a freshly opened source (`fresh`): a stale map
// entry would point at an entity merged away by an earlier copy.

import * as ifcopenshell from 'ifcopenshell';
import * as AggregateAPI from 'ifcopenshell/api/aggregate';
import * as ProjectAPI from 'ifcopenshell/api/project';
import * as RootAPI from 'ifcopenshell/api/root';
import * as SpatialAPI from 'ifcopenshell/api/spatial';
import * as TypeAPI from 'ifcopenshell/api/type';
import * as GeometryAPI from 'ifcopenshell/api/geometry';
import * as ElementUtil from 'ifcopenshell/util/element';
import { tool } from '@aeco-dev/bonsaiweb';

import { byType, inverse, mergeInto, need, ref } from './graph.js';
import { contextKey } from './contexts.js';
import { createLibraryFile, openIfc, schemaOf } from './runtime.js';
import { unitScale } from './units.js';
import { occurrencesOf, removeType, setPset } from './types.js';

const { Element } = tool;

const COPIED_RELATIONS = [ 'IfcRelAssociatesMaterial', 'IfcRelAssociatesClassification', 'IfcRelAssociatesDocument', 'IfcRelAssociatesLibrary' ];

/** A copy of a file that shares nothing with it (see the note at the top). */
export async function fresh( file ) {

	return openIfc( file.toString(), 'source.ifc' );

}

function representationItems( type ) {

	const out = [];
	const walk = ( item ) => {

		out.push( item );
		if ( item.isA( 'IfcBooleanResult' ) ) {

			walk( item.FirstOperand );
			walk( item.SecondOperand );

		}

	};

	for ( const map of Element.get( type, 'RepresentationMaps' ) ?? [] ) for ( const item of map.MappedRepresentation.Items ) walk( item );
	return out;

}

function sameContext( a, b ) {

	return contextKey( a ) === contextKey( b ) && Element.get( a, 'TargetView' ) === Element.get( b, 'TargetView' );

}

/** Merge the contexts and (optionally) same-named materials that a copy brought in. */
function reuseShared( dst, before, { reuseMaterials = true } = {} ) {

	const project = byType( dst, 'IfcProject' )[ 0 ];
	const existingContexts = byType( dst, 'IfcGeometricRepresentationContext' ).filter( ( c ) => before.has( c.id() ) );
	const newContexts = byType( dst, 'IfcGeometricRepresentationContext' ).filter( ( c ) => ! before.has( c.id() ) );
	// Sub-contexts first, so a root is only merged once nothing new hangs from it.
	newContexts.sort( ( a, b ) => Number( b.isA( 'IfcGeometricRepresentationSubContext' ) ) - Number( a.isA( 'IfcGeometricRepresentationSubContext' ) ) );
	for ( const context of newContexts ) {

		const match = context.isA( 'IfcGeometricRepresentationSubContext' )
			? existingContexts.find( ( c ) => c.isA( 'IfcGeometricRepresentationSubContext' ) && sameContext( c, context ) )
			: existingContexts.find( ( c ) => ! c.isA( 'IfcGeometricRepresentationSubContext' ) && c.ContextType === context.ContextType );
		if ( match ) mergeInto( dst, context, match );
		else if ( ! context.isA( 'IfcGeometricRepresentationSubContext' ) && project ) {

			// A new root context: the project must declare it.
			const roots = project.RepresentationContexts ?? [];
			if ( ! roots.some( ( r ) => r.id() === context.id() ) ) project.RepresentationContexts = [ ...roots, context ];

		}

	}

	if ( reuseMaterials ) {

		const existing = byType( dst, 'IfcMaterial' ).filter( ( m ) => before.has( m.id() ) );
		for ( const material of byType( dst, 'IfcMaterial' ).filter( ( m ) => ! before.has( m.id() ) ) ) {

			const match = existing.find( ( m ) => m.Name === material.Name );
			if ( match ) {

				// The copy's own style representation goes; the project's material keeps its look.
				for ( const definition of Element.get( material, 'HasRepresentation' ) ?? [] ) ElementUtil.removeDeep2( dst, definition );
				mergeInto( dst, material, match );

			}

		}

	}

	// IFC2X3 owner histories: point copies at the target's own when it has one.
	const histories = byType( dst, 'IfcOwnerHistory' );
	const keep = histories.find( ( h ) => before.has( h.id() ) );
	if ( keep ) for ( const h of histories.filter( ( x ) => ! before.has( x.id() ) ) ) mergeInto( dst, h, keep );

}

// A parametric type lists the items its definition built by STEP id, and ids
// differ between files: point the copy's list at the copied items.
function remapGenerated( dst, src, copy ) {

	const text = ElementUtil.getPset( copy, 'ACG_Parametric', { prop: 'Generated' } );
	if ( ! text ) return;
	const ids = JSON.parse( text ).flatMap( ( id ) => {

		try {

			const item = src.byId( id );
			return item ? [ dst.add( item ).id() ] : [];

		} catch {

			return [];

		}

	} );
	setPset( dst, copy, 'ACG_Parametric', { Generated: JSON.stringify( ids ) } );

}

/** Copy one type (and the types it nests) from `src` into `dst`. Returns the copy. */
export function copyAsset( dst, src, element, { reuseMaterials = true, newGuid = false, _before = null, _seen = null } = {} ) {

	const before = _before ?? new Set( [ ...byType( dst, 'IfcGeometricRepresentationContext' ), ...byType( dst, 'IfcMaterial' ), ...byType( dst, 'IfcOwnerHistory' ) ].map( ( e ) => e.id() ) );
	const seen = _seen ?? new Map();
	if ( seen.has( element.id() ) ) return seen.get( element.id() );
	const copy = dst.add( element );
	seen.set( element.id(), copy );

	for ( const rel of inverse( src, element ) ) {

		if ( ! COPIED_RELATIONS.some( ( cls ) => rel.isA( cls ) ) ) continue;
		const relating = rel.RelatingMaterial ?? rel.RelatingClassification ?? rel.RelatingDocument ?? rel.RelatingLibrary;
		dst.create( rel.isA(), {
			GlobalId: ifcopenshell.guid.new(),
			OwnerHistory: Element.get( rel, 'OwnerHistory' ) ? dst.add( rel.OwnerHistory ) : null,
			RelatedObjects: [ copy ],
			[ rel.isA( 'IfcRelAssociatesMaterial' ) ? 'RelatingMaterial' : rel.isA( 'IfcRelAssociatesClassification' ) ? 'RelatingClassification' : rel.isA( 'IfcRelAssociatesDocument' ) ? 'RelatingDocument' : 'RelatingLibrary' ]: dst.add( relating ),
		} );

	}

	// Styles hang off items and materials by inverse references: copy them too.
	for ( const item of representationItems( element ) ) {

		for ( const styled of Element.get( item, 'StyledByItem' ) ?? [] ) dst.add( styled );
		if ( item.isA( 'IfcMappedItem' ) ) {

			// A nested type: bring the type that owns the mapped representation.
			const nested = byType( src, 'IfcTypeProduct' ).find( ( t ) => ( Element.get( t, 'RepresentationMaps' ) ?? [] ).some( ( m ) => m.id() === item.MappingSource.id() ) );
			if ( nested && nested.id() !== element.id() ) copyAsset( dst, src, nested, { reuseMaterials, _before: before, _seen: seen } );

		}

	}

	for ( const material of ElementUtil.getMaterials?.( element ) ?? [] ) {

		for ( const definition of Element.get( material, 'HasRepresentation' ) ?? [] ) dst.add( definition );

	}

	remapGenerated( dst, src, copy );
	if ( ! _before ) reuseShared( dst, before, { reuseMaterials } );
	if ( newGuid ) copy.GlobalId = ifcopenshell.guid.new();
	return copy;

}

/** Import types from a library file (open, text or bytes) into `dst`. */
export async function importAssets( dst, library, { ids = null, guids = null, all = false, reuseMaterials = true, declare = true } = {} ) {

	const src = typeof library === 'string' || library instanceof Uint8Array ? await openIfc( library, 'library.ifc' ) : await fresh( library );
	let elements = [];
	if ( all ) elements = byType( src, 'IfcTypeProduct' );
	else if ( ids ) elements = ids.map( ( id ) => need( src, id ) );
	else if ( guids ) elements = guids.map( ( g ) => src.byGuid( g ) );
	const imported = [];
	for ( const element of elements ) {

		const existing = byGuid( dst, element.GlobalId );
		const copy = copyAsset( dst, src, element, { reuseMaterials, newGuid: Boolean( existing ) } );
		imported.push( copy );

	}

	if ( declare && imported.length ) declareAssets( dst, imported );
	return imported;

}

// The element with this GlobalId, or null: ifcopenshell.api.project.append_asset's by_guid.
function byGuid( file, guid ) {

	try {

		return file.byGuid( guid );

	} catch {

		return null;

	}

}

/** Types offered by a library file, without importing them. */
export async function browseLibrary( library ) {

	const src = typeof library === 'string' || library instanceof Uint8Array ? await openIfc( library, 'library.ifc' ) : library;
	return byType( src, 'IfcTypeProduct' ).map( ( t ) => ( { ...ref( t ), globalId: t.GlobalId, predefinedType: Element.get( t, 'PredefinedType' ) ?? null } ) );

}

// --- IfcProjectLibrary ------------------------------------------------------------

export function listLibraries( file ) {

	return byType( file, 'IfcProjectLibrary' ).map( ( library ) => ( {
		...ref( library ),
		description: Element.get( library, 'Description' ) ?? null,
		phase: Element.get( library, 'Phase' ) ?? null,
		assets: ( Element.get( library, 'Declares' ) ?? [] ).flatMap( ( rel ) => rel.RelatedDefinitions.map( ref ) ),
		information: byType( file, 'IfcLibraryInformation' ).map( ( info ) => ( { ...ref( info ), version: Element.get( info, 'Version' ) ?? null, publisher: Element.get( info, 'Publisher' )?.Name ?? null } ) ),
	} ) );

}

export function ensureLibrary( file, name = 'Library' ) {

	if ( schemaOf( file ) === 'IFC2X3' ) return null;
	const existing = byType( file, 'IfcProjectLibrary' )[ 0 ];
	if ( existing ) return existing;
	const library = RootAPI.createEntity( file, { ifcClass: 'IfcProjectLibrary', name } );
	const project = byType( file, 'IfcProject' )[ 0 ];
	if ( project ) ProjectAPI.assignDeclaration( file, [ library ], project );
	return library;

}

/** Declare types as assets of the (first) project library. */
export function declareAssets( file, elements, { library = null } = {} ) {

	const target = library ? need( file, library, 'IfcProjectLibrary' ) : ensureLibrary( file );
	if ( ! target ) return null;
	const declared = new Set( ( Element.get( target, 'Declares' ) ?? [] ).flatMap( ( rel ) => rel.RelatedDefinitions.map( ( d ) => d.id() ) ) );
	const fresh = elements.filter( ( e ) => ! declared.has( e.id() ) && ! ( Element.get( e, 'HasContext' ) ?? [] ).length );
	if ( fresh.length ) ProjectAPI.assignDeclaration( file, fresh, target );
	return target;

}

export function undeclareAssets( file, elements, library ) {

	ProjectAPI.unassignDeclaration( file, elements, need( file, library, 'IfcProjectLibrary' ) );

}

/** Library metadata: name, version, publisher, description (IfcLibraryInformation). */
export function editLibraryInformation( file, { library = null, name, version = null, description = null, publisher = null } = {} ) {

	const target = library ? need( file, library, 'IfcProjectLibrary' ) : ensureLibrary( file );
	if ( name ) target.Name = name;
	if ( description != null ) target.Description = description;
	let info = byType( file, 'IfcLibraryInformation' )[ 0 ];
	if ( ! info ) info = file.create( 'IfcLibraryInformation', { Name: name ?? target.Name } );
	if ( name ) info.Name = name;
	if ( version != null ) info.Version = version;
	if ( description != null && schemaOf( file ) !== 'IFC2X3' ) info.Description = description;
	if ( publisher ) {

		const org = file.create( 'IfcOrganization', { Name: publisher } );
		info.Publisher = org;

	}

	return info;

}

// --- Sandbox ----------------------------------------------------------------------

const PREVIEW = '__library_preview__';

function occurrenceClass( type ) {

	// IfcWallType → IfcWall, IfcDoorStyle → IfcDoor; a bare IfcTypeProduct → a proxy.
	const cls = type.isA();
	if ( ! /.(Type|Style)$/.test( cls ) || cls === 'IfcTypeProduct' || cls === 'IfcTypeObject' ) return 'IfcBuildingElementProxy';
	return cls.replace( /(Type|Style)$/, '' );

}

/** One type alone in a new file, with an occurrence at the origin so it can be seen. */
export async function openSandbox( project, typeOrId ) {

	const src = await fresh( project );
	const type = need( src, typeof typeOrId === 'object' ? typeOrId.id() : typeOrId, 'IfcTypeProduct' );
	const sandbox = await createLibraryFile( { schema: schemaOf( project ), name: `Edit ${ type.Name ?? 'type' }` } );
	// The project's units, so values mean the same in both files.
	const units = byType( src, 'IfcUnitAssignment' )[ 0 ];
	const sbProject = byType( sandbox, 'IfcProject' )[ 0 ];
	if ( units ) {

		const old = sbProject.UnitsInContext;
		sbProject.UnitsInContext = sandbox.add( units );
		if ( old ) ElementUtil.removeDeep2( sandbox, old );

	}

	const copy = copyAsset( sandbox, src, type );
	addPreview( sandbox, copy );
	return { file: sandbox, type: copy.id(), guid: copy.GlobalId, source: type.id() };

}

function addPreview( file, type, { name = PREVIEW, at = [ 0, 0, 0 ] } = {} ) {

	const project = byType( file, 'IfcProject' )[ 0 ];
	let site = byType( file, 'IfcSite' )[ 0 ];
	if ( ! site ) {

		site = RootAPI.createEntity( file, { ifcClass: 'IfcSite', name: 'Sandbox' } );
		AggregateAPI.assignObject( file, [ site ], project );

	}

	let occurrence;
	try {

		occurrence = RootAPI.createEntity( file, { ifcClass: occurrenceClass( type ), name } );

	} catch {

		occurrence = null;

	}

	if ( ! occurrence?.isA( 'IfcProduct' ) ) {

		if ( occurrence ) file.remove( occurrence );
		occurrence = RootAPI.createEntity( file, { ifcClass: 'IfcBuildingElementProxy', name } );

	}

	occurrence.ObjectPlacement = file.create( 'IfcLocalPlacement', { RelativePlacement: file.create( 'IfcAxis2Placement3D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: at } ) } ) } );
	SpatialAPI.assignContainer( file, [ occurrence ], site );
	TypeAPI.assignType( file, [ occurrence ], type );
	return occurrence;

}

// A rough plan size of a type's Body (for laying out a showroom), in file units.
function roughSize( type ) {

	const pts = [];
	const walk = ( item, origin = [ 0, 0, 0 ] ) => {

		if ( item.isA( 'IfcBooleanResult' ) ) return walk( item.FirstOperand, origin );
		if ( item.isA( 'IfcMappedItem' ) ) {

			const o = item.MappingTarget?.LocalOrigin?.Coordinates ?? [ 0, 0, 0 ];
			for ( const inner of item.MappingSource.MappedRepresentation.Items ) walk( inner, [ origin[ 0 ] + o[ 0 ], origin[ 1 ] + o[ 1 ], 0 ] );
			return null;

		}

		const p = Element.get( item, 'Position' )?.Location?.Coordinates ?? [ 0, 0, 0 ];
		const profile = Element.get( item, 'SweptArea' );
		const r = profile ? Math.max( ...[ 'XDim', 'YDim', 'Radius', 'OverallWidth', 'OverallDepth', 'Depth', 'Width' ].map( ( n ) => ( Element.get( profile, n ) ?? 0 ) * ( n === 'Radius' ? 2 : 1 ) ), 0.0001 ) / 2 : 0;
		const d = Element.get( item, 'Depth' ) ?? 0;
		pts.push( [ origin[ 0 ] + p[ 0 ] - r - d, origin[ 1 ] + p[ 1 ] - r - d ], [ origin[ 0 ] + p[ 0 ] + r + d, origin[ 1 ] + p[ 1 ] + r + d ] );
		for ( const c of Element.get( item, 'Directrix' )?.Points?.CoordList ?? [] ) pts.push( [ origin[ 0 ] + c[ 0 ], origin[ 1 ] + c[ 1 ] ] );
		return null;

	};

	for ( const map of Element.get( type, 'RepresentationMaps' ) ?? [] ) {

		if ( map.MappedRepresentation.RepresentationIdentifier !== 'Body' ) continue;
		for ( const item of map.MappedRepresentation.Items ) walk( item );

	}

	if ( ! pts.length ) return 0;
	const xs = pts.map( ( p ) => p[ 0 ] ), ys = pts.map( ( p ) => p[ 1 ] );
	return Math.max( Math.max( ...xs ) - Math.min( ...xs ), Math.max( ...ys ) - Math.min( ...ys ) );

}

/**
 * A copy of a library with one occurrence of each type that has geometry,
 * laid out in rows, so a viewer (which draws occurrences, not types) shows
 * the whole library. The library itself is not changed.
 */
export async function showroom( file, { gap = null } = {} ) {

	const copy = await fresh( file );
	const types = byType( copy, 'IfcTypeProduct' ).filter( ( t ) => ( Element.get( t, 'RepresentationMaps' ) ?? [] ).length );
	const sizes = types.map( roughSize );
	const metre = 1 / ( unitScale( copy ) || 1 );
	const space = gap ?? metre;
	const columns = Math.max( 1, Math.ceil( Math.sqrt( types.length ) ) );
	let x = 0, y = 0, rowDepth = 0;
	types.forEach( ( type, i ) => {

		const size = Math.max( sizes[ i ], metre / 2 );
		if ( i > 0 && i % columns === 0 ) {

			x = 0;
			y += rowDepth + space;
			rowDepth = 0;

		}

		addPreview( copy, type, { name: type.Name ?? 'Thing', at: [ x + size / 2, y + size / 2, 0 ] } );
		x += size + space;
		rowDepth = Math.max( rowDepth, size );

	} );
	return copy.toString();

}

/** Re-map the preview occurrence to the type's current representation maps. */
export function refreshPreview( file, type ) {

	for ( const occurrence of occurrencesOf( type ).filter( ( o ) => o.Name === PREVIEW ) ) {

		for ( const representation of [ ...( occurrence.Representation?.Representations ?? [] ) ] ) {

			GeometryAPI.unassignRepresentation( file, occurrence, representation );
			if ( inverse( file, representation ).length === 0 ) ElementUtil.removeDeep2( file, representation );

		}

		if ( ( Element.get( type, 'RepresentationMaps' ) ?? [] ).length ) TypeAPI.mapTypeRepresentations( file, occurrence, type );

	}

}

/**
 * Write a sandbox type into the project. mode 'replace' (default) swaps it in
 * for the type it came from (same GlobalId, occurrences re-mapped); mode 'new'
 * adds it as another type.
 */
export async function commitSandbox( project, sandboxFile, { type, guid = null, mode = 'replace', name = null } = {} ) {

	const src = await fresh( sandboxFile );
	const edited = need( src, type, 'IfcTypeProduct' );
	const original = mode === 'replace' ? byGuid( project, guid ?? edited.GlobalId ) : null;
	const copy = copyAsset( project, src, edited, { newGuid: true } );
	if ( name ) copy.Name = name;
	if ( ! original ) {

		declareAssets( project, [ copy ] );
		return { type: copy, replaced: null, occurrences: 0 };

	}

	const result = swapType( project, original, copy );
	return { type: copy, ...result };

}

/**
 * Put `copy` in the place of `original`: occurrences move to the copy and are
 * re-mapped, library declarations follow, the original goes and the copy
 * takes its GlobalId.
 */
export function swapType( project, original, copy ) {

	const occurrences = occurrencesOf( original );
	const libraries = ( Element.get( original, 'HasContext' ) ?? [] ).map( ( rel ) => rel.RelatingContext );
	// Drop the occurrences' mapped representations of the old type before its maps go.
	const oldMaps = new Set( ( Element.get( original, 'RepresentationMaps' ) ?? [] ).map( ( m ) => m.id() ) );
	for ( const occurrence of occurrences ) {

		for ( const representation of [ ...( occurrence.Representation?.Representations ?? [] ) ] ) {

			const mapped = representation.Items.every( ( item ) => item.isA( 'IfcMappedItem' ) && oldMaps.has( item.MappingSource.id() ) );
			if ( mapped ) {

				GeometryAPI.unassignRepresentation( project, occurrence, representation );
				if ( inverse( project, representation ).length === 0 ) ElementUtil.removeDeep2( project, representation );

			}

		}

	}

	const oldGuid = original.GlobalId;
	removeType( project, original );
	if ( occurrences.length ) TypeAPI.assignType( project, occurrences, copy );
	copy.GlobalId = oldGuid;
	for ( const library of libraries ) ProjectAPI.assignDeclaration( project, [ copy ], library );
	return { replaced: oldGuid, occurrences: occurrences.length };

}

export const PREVIEW_NAME = PREVIEW;
