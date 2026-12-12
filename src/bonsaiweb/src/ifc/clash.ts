// This file was generated with the assistance of an AI coding tool.
//
// Clash detection on open IFC files, as IfcClash does it: the elements of the
// two groups go into one clash tree (the triangle BVH of OpenCASCADE), then
// the tree tests group A against group B. It runs in the convert worker
// (ifc/worker.ts) and in Node. The tree takes elements of several files, so
// a rule can test the models of a federation against each other.
//
// The models stay where their files put them: the federation transform of a
// model is not applied. The points come back in world metres: the map
// conversion of each file is applied, as the viewer applies it.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { asEntities, asEntity } from './values.js';
import { Iterator, Settings } from '@aeco-dev/ifcopenshell/geom';
import { georefOf } from './georef.js';
import { ensurePlugin, ifcRuntime } from './runtime.js';
import type { Vec3 } from '../context/types.js';
import type { ClashGroup, ClashHit, ClashRule, ClashSide, ClashType } from '../clash/types.js';

/** The tree plugin of the clash tests: the triangle BVH of OpenCASCADE. */
export const CLASH_TREE = 'opencascade.trianglebvh';

const TYPES: readonly ClashType[] = [ 'protrusion', 'pierce', 'collision', 'clearance' ];

/** One open model of a clash run. */
export interface ClashModel {
	id: string;
	file: File;
}

/** What detectClashes() gives. */
export interface ClashDetection {
	hits: ClashHit[];
	elements: { a: number, b: number };
	ms: number;
}

/**
 * The classes of a group, read from its text: `IfcBeam, IfcColumn` or
 * `IfcElement, !IfcWall`.
 */
export function parseClasses( text: string ): { include: string[], exclude: string[] } {

	const words = text.split( /[,\s]+/ ).map( ( word ) => word.trim() ).filter( Boolean );
	const include = words.filter( ( word ) => ! word.startsWith( '!' ) );
	const exclude = words.filter( ( word ) => word.startsWith( '!' ) ).map( ( word ) => word.slice( 1 ) ).filter( Boolean );
	return { include: include.length ? include : [ 'IfcElement' ], exclude: [ ...exclude, 'IfcFeatureElement' ] };

}

// The elements of a group in one file. A class the schema does not have
// gives no element.
function groupElements( file: File, group: ClashGroup ): EntityInstance[] {

	const { include, exclude } = parseClasses( group.classes );
	const byType = ( name: string ): EntityInstance[] => {

		try {

			return file.byType( name );

		} catch {

			return [];

		}

	};

	const found = new Map<number, EntityInstance>();
	for ( const name of include ) for ( const element of byType( name ) ) found.set( element.id(), element );
	for ( const name of exclude ) for ( const element of byType( name ) ) found.delete( element.id() );
	return [ ...found.values() ];

}

const inGroup = ( group: ClashGroup, modelId: string ): boolean => ! group.models.length || group.models.includes( modelId );

// A point of the tree (project metres) in world metres.
function toWorld( matrix: Float64Array, [ x, y, z ]: Vec3 ): Vec3 {

	return [
		matrix[ 0 ]! * x + matrix[ 4 ]! * y + matrix[ 8 ]! * z + matrix[ 12 ]!,
		matrix[ 1 ]! * x + matrix[ 5 ]! * y + matrix[ 9 ]! * z + matrix[ 13 ]!,
		matrix[ 2 ]! * x + matrix[ 6 ]! * y + matrix[ 10 ]! * z + matrix[ 14 ]!,
	];

}

const text = ( value: unknown ): string => ( typeof value === 'string' ? value : '' );

/**
 * The building storey of each element of a file, by element id: the
 * spatial container of the element, or of the whole that it is a part of,
 * up to an IfcBuildingStorey.
 */
export function storeysOf( file: File ): ( element: EntityInstance ) => string {

	const parent = new Map<number, EntityInstance>();
	const rels = ( name: string ): EntityInstance[] => {

		try {

			return file.byType( name );

		} catch {

			return [];

		}

	};

	for ( const rel of rels( 'IfcRelContainedInSpatialStructure' ) ) {

		const structure = asEntity( rel.get( 'RelatingStructure' ) );
		if ( structure ) for ( const element of asEntities( rel.get( 'RelatedElements' ) ) ) parent.set( element.id(), structure );

	}

	for ( const rel of [ ...rels( 'IfcRelAggregates' ), ...rels( 'IfcRelNests' ) ] ) {

		const whole = asEntity( rel.get( 'RelatingObject' ) );
		if ( whole ) for ( const part of asEntities( rel.get( 'RelatedObjects' ) ) ) if ( ! parent.has( part.id() ) ) parent.set( part.id(), whole );

	}

	const cache = new Map<number, string>();
	return ( element ) => {

		if ( cache.has( element.id() ) ) return cache.get( element.id() )!;
		let at: EntityInstance | undefined = parent.get( element.id() );
		for ( let depth = 0; at && depth < 16 && ! at.isA( 'IfcBuildingStorey' ); depth ++ ) at = parent.get( at.id() );
		const name = at?.isA( 'IfcBuildingStorey' ) ? text( at.get( 'Name' ) ) || text( at.get( 'LongName' ) ) || 'Storey' : '';
		cache.set( element.id(), name );
		return name;

	};

}

/**
 * Finds the clashes of a rule in open IFC files. The schemas of the files
 * must be loaded (openIfc does it).
 */
export async function detectClashes( models: ClashModel[], rule: ClashRule ): Promise<ClashDetection> {

	const started = performance.now();
	const runtime = await ifcRuntime();
	await ensurePlugin( runtime, 'kernel', 'opencascade' );
	await ensurePlugin( runtime, 'tree', CLASH_TREE );
	const tree = runtime.raw.geom.createTree( CLASH_TREE );
	if ( ! tree ) throw new Error( `clash: no tree "${ CLASH_TREE }" in this wasm` );

	// each element by its file and its id: an id is unique in its file only
	const sides = new Map<string, { side: ClashSide, matrix: Float64Array }>();
	const sideOf = ( instance: { filePointer(): number, id(): number } ) => sides.get( `${ instance.filePointer() }:${ instance.id() }` );
	const groupA: EntityInstance[] = [];
	const groupB: EntityInstance[] = [];
	const held: Array<{ dispose(): void }> = [];
	const settingsList: Settings[] = [];
	try {

		for ( const { id, file } of models ) {

			const a = inGroup( rule.a, id ) ? groupElements( file, rule.a ) : [];
			const b = rule.b && inGroup( rule.b, id ) ? groupElements( file, rule.b ) : [];
			if ( ! a.length && ! b.length ) continue;
			const { matrix } = georefOf( file );
			const storey = storeysOf( file );
			const all = new Map<number, EntityInstance>();
			for ( const element of [ ...a, ...b ] ) all.set( element.id(), element );
			for ( const element of all.values() ) {

				sides.set( `${ element.filePointer() }:${ element.id() }`, {
					side: { guid: text( element.get( 'GlobalId' ) ), model: id, ifcClass: element.isA(), name: text( element.get( 'Name' ) ), storey: storey( element ) },
					matrix,
				} );

			}

			groupA.push( ...a );
			groupB.push( ...b );
			// the default settings of IfcClash; the iterator lives as long as the tree uses its shapes
			const settings = new Settings();
			settingsList.push( settings );
			const iterator = new Iterator( settings, file, { geometryLibrary: 'opencascade', include: [ ...all.keys() ] } );
			held.push( iterator );
			tree.addIterator( iterator );

		}

		const b = rule.b ? groupB : groupA;
		const list = ! groupA.length || ! b.length ? null
			: rule.mode === 'intersection' ? tree.clashIntersectionMany( groupA, b, rule.tolerance, rule.checkAll )
				: rule.mode === 'collision' ? tree.clashCollisionMany( groupA, b, rule.allowTouching )
					: tree.clashClearanceMany( groupA, b, rule.clearance, rule.checkAll );
		const hits: ClashHit[] = [];
		const count = list ? tree.clashCount( list ) : 0;
		for ( let i = 0; i < count; i ++ ) {

			const clash = tree.clashAt( list!, i );
			const a = sideOf( clash.a() );
			const other = sideOf( clash.b() );
			if ( a && other ) {

				hits.push( {
					a: a.side,
					b: other.side,
					type: TYPES[ clash.type() ] ?? 'collision',
					distance: clash.distance(),
					p1: toWorld( a.matrix, clash.p1() ),
					p2: toWorld( other.matrix, clash.p2() ),
				} );

			}

			clash.destroy();

		}

		list?.destroy();
		return { hits, elements: { a: groupA.length, b: rule.b ? groupB.length : groupA.length }, ms: performance.now() - started };

	} finally {

		tree.destroy();
		for ( const iterator of held ) iterator.dispose();
		for ( const settings of settingsList ) settings.destroy();

	}

}
