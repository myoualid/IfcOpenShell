// This file was generated with the assistance of an AI coding tool.

import { type EntityInstance, type File, ifcopenshell } from '../../core.js';
import { Iterator, Settings } from '../../geom/index.js';
import { getContainer } from '../../util/element.js';
import { filterElements } from '../../util/selector.js';
import { getGeoreference } from '../placement/georeference.js';
import { asString } from '../shared/values.js';
import type { Vec3 } from '../shared/vectors.js';

/** What a clash is, as the clash tree finds it. */
export type ClashType = 'protrusion' | 'pierce' | 'collision' | 'clearance';

/** An open file, and the id that the groups and the results use for it. */
export interface ClashModel {
	id: string;
	file: File;
	/**
	 * the shapes of its elements, if they are there already: a file of
	 * openShapes(). Then `file` only says which elements are in a group, and no
	 * shape is built from it. It can be this file itself.
	 */
	shapes?: File;
}

/** One side of a clash set: elements of some models. */
export interface ClashGroup {
	/** the model ids; empty for every model */
	models: string[];
	/**
	 * the elements, as a query of util/selector: `IfcBeam, IfcColumn` or
	 * `IfcElement, ! IfcWall`. Empty is every IfcElement. Feature elements
	 * (openings) are always left out.
	 */
	classes: string;
	/** the GlobalIds of the elements: then `classes` does not count */
	guids?: string[];
}

/**
 * How to test two elements, as in IfcClash:
 * - 'intersection': they go into each other by more than `tolerance` metres
 * - 'collision': they go into each other, or only touch with `allowTouching`
 * - 'clearance': they are nearer than `clearance` metres
 *
 * With `checkAll` the distance is the largest depth (or the smallest
 * clearance) of the two; without it, the first one found, which is faster.
 */
export type ClashTest =
	| { mode: 'intersection', tolerance: number, checkAll: boolean }
	| { mode: 'collision', allowTouching: boolean }
	| { mode: 'clearance', clearance: number, checkAll: boolean };

/** Which elements to test against which, and how. */
export type ClashSet = ClashTest & {
	name: string;
	a: ClashGroup;
	/** null to test group A against itself */
	b: ClashGroup | null;
};

/** One element of a clash. */
export interface ClashSide {
	guid: string;
	/** the id of its model */
	model: string;
	ifcClass: string;
	name: string;
	/** the name of the storey that contains the element, or '' */
	storey: string;
}

/** Two elements that clash. */
export interface ClashHit {
	/** an element of group A, and one of group B */
	a: ClashSide;
	b: ClashSide;
	type: ClashType;
	/** metres: the depth, or the distance for a clearance; 0 for a collision */
	distance: number;
	/** the point on `a` and the point on `b`, in world metres */
	p1: Vec3;
	p2: Vec3;
}

/** What detectClashes() finds. */
export interface ClashDetection {
	hits: ClashHit[];
	/** how many elements each group has */
	elements: { a: number, b: number };
}

const TYPES: ClashType[] = [ 'protrusion', 'pierce', 'collision', 'clearance' ];

/**
 * Tests the elements of one or more files against each other, as IfcClash does.
 *
 * It needs the plugins kernel `opencascade` and tree
 * `opencascade.trianglebvh`, and the mapping of the schema of each file. Files
 * that have a map conversion are tested where it puts them; a file with none
 * is taken to have the same coordinates as the first file that has one.
 *
 * `geometryLibrary` is the kernel that builds the shapes. The results differ a
 * little from one kernel to another, because each makes other triangles.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { detectClashes } from 'ifcopenshell/toolkit/clash';
 *
 * const models = [
 * 	{ id: 'structure', file: open( await readFile( 'structure.ifc' ) ) },
 * 	{ id: 'services', file: open( await readFile( 'services.ifc' ) ) },
 * ];
 * const { hits } = detectClashes( models, {
 * 	name: 'Ducts and beams',
 * 	mode: 'intersection',
 * 	tolerance: 0.002,
 * 	checkAll: true,
 * 	a: { models: [ 'services' ], classes: 'IfcDuctSegment' },
 * 	b: { models: [ 'structure' ], classes: 'IfcBeam' },
 * } );
 * for ( const { a, b, distance } of hits ) console.log( a.name, b.name, distance );
 * ```
 */
export function detectClashes( models: ClashModel[], set: ClashSet, { geometryLibrary = 'opencascade' }: { geometryLibrary?: string } = {} ): ClashDetection {

	const tree = ifcopenshell.geom.createTree( 'opencascade.trianglebvh' )!;
	const owned: { destroy(): void }[] = [ tree ];
	try {

		const sourceOf = new Map<EntityInstance, { model: string, element: EntityInstance }>(); // by what is tested
		const groups = ( set.b ? [ set.a, set.b ] : [ set.a ] ).map( ( group ) => ( { ...group, elements: new Set<EntityInstance>(), hasShapes: false } ) );
		const groupA = groups[ 0 ];
		const groupB = groups[ 1 ] ?? groupA;
		let world: Float64Array | undefined;
		for ( const group of groups ) for ( const { id, file, shapes } of models ) {

			if ( group.models.length && ! group.models.includes( id ) ) continue;
			const wanted = group.guids && new Set( group.guids );
			const elements = [ ...( wanted ? file.byType( 'IfcProduct' ).filter( ( { GlobalId } ) => wanted.has( GlobalId ) ) : group.classes.trim() ? filterElements( file, group.classes ) : file.byType( 'IfcElement' ) ) ].filter( ( element ) => ! element.isA( 'IfcFeatureElement' ) );
			const standIns = shapes && new Map( shapes.byType( 'IfcProduct' ).map( ( element ) => [ element.GlobalId, element ] ) );
			const tested = elements.flatMap( ( element ) => {

				const one = standIns ? standIns.get( element.GlobalId ) : element;
				if ( ! one ) return []; // nothing is drawn of it
				group.elements.add( one );
				if ( standIns && sourceOf.has( one ) ) { // the tree has it already, for group A

					group.hasShapes = true;
					return [];

				}

				sourceOf.set( one, { model: id, element } );
				return [ one ];

			} );
			if ( ! tested.length ) continue;

			const settings = new Settings();
			owned.push( settings );
			const { hasCoordinateOperation, matrix } = getGeoreference( file );
			if ( hasCoordinateOperation ) {

				// The tree has the coordinates of the first of these files, and not those of
				// the map, whose large numbers are not exact enough for it.
				world ??= matrix;
				const turn = Math.atan2( world[ 1 ], world[ 0 ] );
				const half = ( Math.atan2( matrix[ 1 ], matrix[ 0 ] ) - turn ) / 2;
				const [ x, y, z ] = [ matrix[ 12 ] - world[ 12 ], matrix[ 13 ] - world[ 13 ], matrix[ 14 ] - world[ 14 ] ];
				settings.set( 'model-offset', [ Math.cos( turn ) * x + Math.sin( turn ) * y, Math.cos( turn ) * y - Math.sin( turn ) * x, z ] );
				settings.set( 'model-rotation', [ 0, 0, Math.sin( half ), Math.cos( half ) ] );

			}

			const iterator = new Iterator( settings, shapes ?? file, { include: tested.map( ( element ) => element.id() ), geometryLibrary: shapes ? 'passthrough' : geometryLibrary } );
			owned.push( iterator );
			if ( ! iterator.initialize() ) continue;
			tree.addIterator( iterator );
			group.hasShapes = true;

		}

		const elements = { a: groupA.elements.size, b: groupB.elements.size };
		// the tree runs out of memory when group B has no shape
		if ( ! groupA.hasShapes || ! groupB.hasShapes ) return { hits: [], elements };
		const [ a, b ] = [ [ ...groupA.elements ], [ ...groupB.elements ] ];
		const list = set.mode === 'intersection' ? tree.clashIntersectionMany( a, b, set.tolerance, set.checkAll )
			: set.mode === 'collision' ? tree.clashCollisionMany( a, b, set.allowTouching )
				: tree.clashClearanceMany( a, b, set.clearance, set.checkAll );
		owned.push( list );
		const hits = Array.from( { length: tree.clashCount( list ) }, ( _, i ): ClashHit => {

			const clash = tree.clashAt( list, i );
			owned.push( clash );
			const sides = [ [ clash.a(), clash.p1() ], [ clash.b(), clash.p2() ] ] as [ EntityInstance, Vec3 ][];
			// the tree gives the element that goes into the other first, of whichever group it is
			if ( ! groupA.elements.has( sides[ 0 ][ 0 ] ) || ! groupB.elements.has( sides[ 1 ][ 0 ] ) ) sides.reverse();
			const [ sideA, sideB ] = sides.map( ( [ one ] ): ClashSide => {

				const { model, element } = sourceOf.get( one )!;
				return { guid: element.GlobalId, model, ifcClass: element.isA(), name: asString( element.get( 'Name' ) ), storey: asString( getContainer( element, { ifcClass: 'IfcBuildingStorey' } )?.get( 'Name' ) ) };

			} );
			const [ p1, p2 ] = sides.map( ( [ , p ] ) => ( world ? [ 0, 1, 2 ].map( ( r ) => world![ r ] * p[ 0 ] + world![ 4 + r ] * p[ 1 ] + world![ 8 + r ] * p[ 2 ] + world![ 12 + r ] ) as Vec3 : p ) );
			return { a: sideA, b: sideB, type: TYPES[ clash.type() ], distance: clash.distance(), p1, p2 };

		} );
		return { hits, elements };

	} finally {

		for ( const object of owned.reverse() ) object.destroy();

	}

}
