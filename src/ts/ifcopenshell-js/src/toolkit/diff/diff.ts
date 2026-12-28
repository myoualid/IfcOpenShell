// This file was generated with the assistance of an AI coding tool.

import { EntityInstance, type File } from '../../core.js';
import { Iterator, Settings } from '../../geom/index.js';
import { getReferences } from '../../util/classification.js';
import { getAggregate, getContainer, getPsets, getType } from '../../util/element.js';
import { getRepresentation } from '../../util/representation.js';
import { filterElements } from '../../util/selector.js';
import { loadedKernel } from '../shared/kernel.js';
import { type ValueChanges, deepDiff } from './deepdiff.js';

/** What to compare of the elements that both files have. */
export type Relationship = 'geometry' | 'attributes' | 'type' | 'property' | 'container' | 'aggregate' | 'classification';

/** What changed of an element. */
export interface ElementChanges {
	attributes_changed?: true;
	type_changed?: true;
	/** the property and quantity sets; true when they have values that can not be compared */
	properties_changed?: ValueChanges | true;
	container_changed?: true;
	aggregate_changed?: true;
	classification_changed?: true;
	geometry_changed?: true;
}

/** The difference between two files, as the JSON of IfcDiff. */
export interface FileDiff {
	/** the GlobalIds that only the new file has */
	added: string[];
	/** the GlobalIds that only the old file has */
	deleted: string[];
	/** what changed, by GlobalId */
	changed: Record<string, ElementChanges>;
}

/** Whether two entities, of two files, have the same class and values all the way down. */
const isSame = ( a: EntityInstance | null, b: EntityInstance | null ): boolean => a === b || !! a && !! b && a.isA( true ) === b.isA( true )
	&& JSON.stringify( a.getInfo( { recursive: true, includeIdentifier: false } ) ) === JSON.stringify( b.getInfo( { recursive: true, includeIdentifier: false } ) );

/** Some numbers that tell the shape of each element, by GlobalId. */
function summariseShapes( file: File, elements: EntityInstance[], geometryLibrary?: string ): Map<string, object> {

	const settings = new Settings();
	settings.set( 'disable-boolean-result', true );
	settings.set( 'disable-opening-subtractions', true );
	const contexts = [
		// some files have a facetation in place of a body
		...file.byType( 'IfcGeometricRepresentationSubContext' ).filter( ( context ) => [ 'Body', 'Facetation' ].includes( context.ContextIdentifier ) ),
		// and some have no subcontexts
		...file.byTypeExclSubtypes( 'IfcGeometricRepresentationContext' ).filter( ( context ) => context.ContextType === 'Model' ),
	];
	if ( contexts.length ) settings.set( 'context-ids', contexts.map( ( context ) => context.id() ) );
	const iterator = new Iterator( settings, file, { include: elements.map( ( element ) => element.id() ), geometryLibrary } );
	const shapes = new Map<string, object>();
	if ( iterator.initialize() ) do {

		const shape = iterator.get()!;
		const triangles = shape.asTriangulationElement()!;
		const geometry = triangles.geometry();
		const verts = geometry.vertsBuffer();
		const element = file.byId( shape.id() );
		const guids = ( inverse: string, related: string ): string[] => ( inverse in element ? element.inverse( inverse ).map( ( relation ) => ( relation.get( related ) as EntityInstance ).GlobalId ).sort() : [] );
		if ( verts.length ) shapes.set( element.GlobalId, {
			total: verts.length,
			sum: verts.reduce( ( sum, value ) => sum + value, 0 ),
			min: verts.reduce( ( min, value ) => Math.min( min, value ), Infinity ),
			max: verts.reduce( ( max, value ) => Math.max( max, value ), - Infinity ),
			matrix: shape.transformation().matrix(),
			openings: guids( 'HasOpenings', 'RelatedOpeningElement' ),
			projections: guids( 'HasProjections', 'RelatedFeatureElement' ),
		} );
		for ( const part of [ geometry, triangles, shape ] ) part.destroy();

	} while ( iterator.next() );
	iterator.dispose();
	settings.destroy();
	return shapes;

}

/**
 * Compares two versions of a model, as IfcDiff does: the elements and the
 * spaces that were added, deleted and changed, found by their GlobalId.
 *
 * With `isShallow`, the default, it stops at the first change of an element.
 * `relationships` tells what to compare: attributes and geometry by default.
 * The geometry needs a kernel plugin and the mapping of the schema of each
 * file: `geometryLibrary`, or else OpenCASCADE if it is loaded. `filterElements`
 * is a selector query: `IfcWall` compares only walls.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { diff } from 'ifcopenshell/toolkit/diff';
 *
 * const [ before, after ] = [ open( await readFile( 'monday.ifc' ) ), open( await readFile( 'friday.ifc' ) ) ];
 * const { added, deleted, changed } = diff( before, after, { relationships: [ 'attributes', 'property' ], isShallow: false } );
 * console.log( added.length, deleted.length );
 * for ( const [ guid, changes ] of Object.entries( changed ) ) console.log( guid, changes );   // { attributes_changed: true }
 * ```
 */
export function diff( oldFile: File, newFile: File, options: { relationships?: Relationship[], isShallow?: boolean, filterElements?: string, geometryLibrary?: string } = {} ): FileDiff {

	const { isShallow = true, filterElements: query, geometryLibrary = loadedKernel() } = options;
	const relationships: Relationship[] = options.relationships?.length ? options.relationships : [ 'attributes', 'geometry' ];
	const precision: number = newFile.byType( 'IfcGeometricRepresentationContext' ).find( ( context ) => context.ContextType === 'Model' )?.Precision || 1e-4;
	const [ oldGuids, newGuids ] = [ oldFile, newFile ].map( ( file ) => new Set<string>( ( query
		? [ ...filterElements( file, query ) ]
		: [ ...file.byType( 'IfcElement' ), ...file.byType( file.schema() === 'IFC2X3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' ) ].filter( ( element ) => ! element.isA( 'IfcFeatureElement' ) )
	).map( ( element ) => element.GlobalId ) ) );
	const changed: Record<string, ElementChanges> = {};
	const report = ( guid: string, change: ElementChanges ) => Object.assign( changed[ guid ] ??= {}, change );
	const pairs: [ EntityInstance, EntityInstance ][] = [];

	for ( const guid of newGuids ) {

		if ( ! oldGuids.has( guid ) ) continue;
		const [ old, now ] = [ oldFile.byGuid( guid ), newFile.byGuid( guid ) ];
		if ( relationships.includes( 'attributes' ) ) {

			const [ a, b ] = [ old, now ].map( ( element ) => [ ...element ].filter( ( value ) => ! ( value instanceof EntityInstance || Array.isArray( value ) ) ) );
			if ( deepDiff( a, b, precision ) ) {

				report( guid, { attributes_changed: true } );
				if ( isShallow ) continue;

			}

		}

		let change: ElementChanges | undefined;
		for ( const relationship of relationships ) {

			if ( relationship === 'type' && getType( old )?.GlobalId !== getType( now )?.GlobalId ) change = { type_changed: true };
			else if ( relationship === 'property' ) {

				const properties = deepDiff( getPsets( old ), getPsets( now ), precision );
				if ( properties ) change = { properties_changed: properties };

			} else if ( relationship === 'container' && ! isSame( getContainer( old ), getContainer( now ) ) ) change = { container_changed: true };
			else if ( relationship === 'aggregate' && ! isSame( getAggregate( old ), getAggregate( now ) ) ) change = { aggregate_changed: true };
			else if ( relationship === 'classification' ) {

				// the references are a set, which has no order
				const [ a, b ] = [ old, now ].map( ( element ) => [ ...getReferences( element ) ].map( ( reference ) => ( element.file()!.schema() === 'IFC2X3' ? reference.ItemReference : reference.Identification ) ).sort() );
				if ( JSON.stringify( a ) !== JSON.stringify( b ) ) change = { classification_changed: true };

			}

			// Python reports only the first of these, shallow or not
			if ( change ) break;

		}

		if ( change ) {

			report( guid, change );
			if ( isShallow ) continue;

		}

		if ( relationships.includes( 'geometry' ) && getRepresentation( now, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } ) ) pairs.push( [ old, now ] );

	}

	if ( pairs.length ) {

		const oldShapes = summariseShapes( oldFile, pairs.map( ( [ old ] ) => old ), geometryLibrary );
		const newShapes = summariseShapes( newFile, pairs.map( ( [ , now ] ) => now ), geometryLibrary );
		for ( const guid of new Set( [ ...oldShapes.keys(), ...newShapes.keys() ] ) ) {

			if ( deepDiff( oldShapes.get( guid ) ?? null, newShapes.get( guid ) ?? null, 1e-5 ) ) report( guid, { geometry_changed: true } );

		}

	}

	return JSON.parse( JSON.stringify( {
		added: [ ...newGuids ].filter( ( guid ) => ! oldGuids.has( guid ) ),
		deleted: [ ...oldGuids ].filter( ( guid ) => ! newGuids.has( guid ) ),
		changed,
	}, ( _, value ) => ( value instanceof EntityInstance ? value.toString( false ) : value ) ) );

}
