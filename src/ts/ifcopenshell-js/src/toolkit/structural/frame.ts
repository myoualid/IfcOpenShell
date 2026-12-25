// This file was generated with the assistance of an AI coding tool.

import { type Vec3, add, cross, dot, scale, sub, unit } from '../shared/vectors.js';
import type { LoadValues, StructuralMember, StructuralModel, StructuralNode, StructuralResult } from './model.js';

/**
 * The local axes of a curve member: x along it, z its Axis (else the up
 * direction across it, or global X for a vertical member), y = z × x. A
 * positive MomentY puts the -z side in tension; a positive MomentZ the -y
 * side; a positive ForceX is tension.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listAnalysisModels, memberAxes } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * const { x, z } = memberAxes( model!.members[ 0 ]! );
 * console.log( 'along', x, 'up', z );
 * ```
 */
export function memberAxes( member: Pick<StructuralMember, 'points' | 'axis'> ): { x: Vec3, y: Vec3, z: Vec3 } {

	const x = unit( sub( member.points.at( - 1 )!, member.points[ 0 ]! ) );
	const axis = member.axis && Math.abs( dot( unit( member.axis ), x ) ) < 0.99 ? member.axis : null;
	const up: Vec3 = axis ?? ( Math.abs( x[ 2 ] ) > 0.99 ? [ 1, 0, 0 ] : [ 0, 0, 1 ] );
	const z = unit( sub( up, scale( x, dot( up, x ) ) ) );
	return { x, y: cross( z, x ), z };

}

/** The results of analyseStructure(): one for each load case and combination, and what the analysis could not use. */
export interface AnalysisResults {
	results: StructuralResult[];
	/** a sentence for each load, member or node that the analysis left out */
	warnings: string[];
}

/** A curve member as an element of the frame: its end nodes, length, local axes, section and material. */
export interface FrameElement {
	member: StructuralMember;
	/** the indexes of its end nodes in `nodes` */
	ends: [ number, number ];
	/** the length, in metres */
	L: number;
	axes: { x: Vec3, y: Vec3, z: Vec3 };
	/** Young's modulus and shear modulus */
	e: number;
	g: number;
	area: number;
	iy: number;
	iz: number;
	j: number;
}

/** The loads of a load case on the frame. */
export interface FrameCase {
	id: string;
	name: string;
	/** the forces and moments on the nodes, six for each node, in global axes */
	nodal: number[];
	/** the uniform load on each element, in its local axes */
	uniform: Vec3[];
}

/** The frame that a solver solves: the elements and the loads of each case, made from an analysis model. */
export interface AnalysisFrame {
	nodes: StructuralNode[];
	elements: FrameElement[];
	cases: FrameCase[];
	/** a sentence for each load or member that the frame leaves out */
	warnings: string[];
}

export interface Element extends FrameElement {
	k: Float64Array;
	/** the end rotations that a hinge frees, of the twelve of the element */
	released: number[];
}

/** A point in a polygon, in two dimensions. */
function inside( [ x, y ]: [ number, number ], polygon: [ number, number ][] ): boolean {

	let on = false;
	for ( let i = 0, j = polygon.length - 1; i < polygon.length; j = i ++ ) {

		const [ xi, yi ] = polygon[ i ]!, [ xj, yj ] = polygon[ j ]!;
		if ( ( yi > y ) !== ( yj > y ) && x < ( xj - xi ) * ( y - yi ) / ( yj - yi ) + xi ) on = ! on;

	}

	return on;

}

/** The distance from a point to a segment. */
function nodeDistance( p: Vec3, a: Vec3, b: Vec3 ): number {

	const ab = sub( b, a );
	const t = Math.max( 0, Math.min( 1, dot( sub( p, a ), ab ) / ( dot( ab, ab ) || 1 ) ) );
	return Math.hypot( ...sub( p, add( a, scale( ab, t ) ) ) );

}

/** A force vector from load values: ForceX…, LinearForceX…, PlanarForceX… */
const force = ( values: LoadValues, prefix: string ): Vec3 => [ values[ `${ prefix }ForceX` ] ?? 0, values[ `${ prefix }ForceY` ] ?? 0, values[ `${ prefix }ForceZ` ] ?? 0 ];
const moment = ( values: LoadValues ): Vec3 => [ values.MomentX ?? 0, values.MomentY ?? 0, values.MomentZ ?? 0 ];

/**
 * The frame of an analysis model, for a solver: an element for each curve
 * member with its ends on nodes, a profile and a material, and the loads of
 * each load case on the frame. Area loads and self weight are uniform loads
 * on the elements. `analyseStructure` solves this frame; another solver can too.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { analysisFrame, listAnalysisModels } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * const frame = analysisFrame( model! );
 * console.log( frame.elements.length, 'elements', frame.cases.length, 'load cases', frame.warnings );
 * ```
 */
export function analysisFrame( model: StructuralModel ): AnalysisFrame {

	const warnings: string[] = [];
	const nodes = model.nodes;
	const index = new Map( nodes.map( ( node, i ) => [ node.id, i ] ) );
	const size = Math.max( 1, ...nodes.map( ( node ) => Math.hypot( ...node.at ) ) );
	const nodeAt = ( p: Vec3 ): number => {

		let best = - 1, gap = Infinity;
		nodes.forEach( ( node, i ) => {

			const d = Math.hypot( ...sub( node.at, p ) );
			if ( d < gap ) [ best, gap ] = [ i, d ];

		} );
		return gap < 1e-4 * size + 1e-6 ? best : - 1;

	};

	// the elements
	const elements: FrameElement[] = [];
	for ( const member of model.members ) {

		if ( member.kind !== 'curve' ) continue;
		const ends: [ number, number ] = [ nodeAt( member.points[ 0 ]! ), nodeAt( member.points.at( - 1 )! ) ];
		const section = member.sectionProperties, material = member.materialProperties;
		if ( ends.includes( - 1 ) ) warnings.push( `${ member.name }: an end is on no node. It is not in the analysis.` );
		else if ( ! section ) warnings.push( `${ member.name }: no profile that the analysis knows. It is not in the analysis.` );
		else if ( ! material ) warnings.push( `${ member.name }: its material has no Young's modulus. It is not in the analysis.` );
		if ( ends.includes( - 1 ) || ! section || ! material ) continue;
		const L = Math.hypot( ...sub( member.points.at( - 1 )!, member.points[ 0 ]! ) );
		elements.push( {
			member, ends, L, axes: memberAxes( member ),
			e: material.youngModulus, g: material.shearModulus, area: section.area, iy: section.iy, iz: section.iz, j: section.j,
		} );

	}

	// the tributary members of a surface: the curve members in its plane that bend (not a pinned brace)
	const shareOf = ( surface: StructuralMember, pressure: Vec3 ): Map<FrameElement, Vec3> => {

		const out = new Map<FrameElement, Vec3>();
		const [ o, a, b ] = surface.points;
		if ( ! o || ! a || ! b ) return out;
		const u = unit( sub( a, o ) );
		const normal = unit( cross( sub( a, o ), sub( b, o ) ) );
		const v = cross( normal, u );
		const flat = ( p: Vec3 ): [ number, number ] => [ dot( sub( p, o ), u ), dot( sub( p, o ), v ) ];
		const outline = surface.points.map( flat );
		const span = Math.sqrt( surface.size ) || 1;
		const near = elements.filter( ( element ) => ! ( element.member.releases[ 0 ] && element.member.releases[ 1 ] ) && [ element.member.points[ 0 ]!, element.member.points.at( - 1 )! ].every( ( p ) => Math.abs( dot( sub( p, o ), normal ) ) < 1e-3 * span ) );
		if ( ! near.length ) return out;
		const xs = outline.map( ( p ) => p[ 0 ] ), ys = outline.map( ( p ) => p[ 1 ] );
		const step = span / 60;
		const counts = new Map<FrameElement, number>();
		let total = 0;
		for ( let x = Math.min( ...xs ) + step / 2; x < Math.max( ...xs ); x += step ) for ( let y = Math.min( ...ys ) + step / 2; y < Math.max( ...ys ); y += step ) {

			if ( ! inside( [ x, y ], outline ) ) continue;
			const p = add( o, add( scale( u, x ), scale( v, y ) ) );
			let best = near[ 0 ]!, gap = Infinity;
			for ( const element of near ) {

				const d = nodeDistance( p, element.member.points[ 0 ]!, element.member.points.at( - 1 )! );
				if ( d < gap ) [ best, gap ] = [ element, d ];

			}

			counts.set( best, ( counts.get( best ) ?? 0 ) + 1 );
			total ++;

		}

		// the whole area, shared by the counts: the total force is exact
		for ( const [ element, count ] of counts ) out.set( element, scale( pressure, surface.size * count / total / element.L ) );
		return out;

	};

	// the loads of each case: nodal loads, and a uniform load on each element
	const cases: FrameCase[] = [];
	for ( const set of model.cases ) {

		const nodal = new Array<number>( nodes.length * 6 ).fill( 0 );
		const lines = new Map<FrameElement, Vec3>();
		const addLine = ( element: FrameElement, w: Vec3 ): void => {

			lines.set( element, add( lines.get( element ) ?? [ 0, 0, 0 ], w ) );

		};

		if ( set.selfWeight ) {

			for ( const element of elements ) addLine( element, scale( set.selfWeight, element.member.materialProperties!.weight * element.area ) );
			for ( const surface of model.members.filter( ( member ) => member.kind === 'surface' && member.materialProperties?.weight ) ) {

				const thickness = Number.parseFloat( surface.section ) / 1000;
				if ( ! thickness ) continue;
				for ( const [ element, w ] of shareOf( surface, scale( set.selfWeight, surface.materialProperties!.weight * thickness ) ) ) addLine( element, w );

			}

		}

		for ( const load of model.loads.filter( ( item ) => item.cases.includes( set.id ) ) ) {

			const node = index.get( load.on );
			const member = model.members.find( ( item ) => item.id === load.on );
			const element = elements.find( ( item ) => item.member.id === load.on );
			if ( node !== undefined && load.kind === 'point' ) {

				const f = force( load.values, '' ), m = moment( load.values );
				for ( let d = 0; d < 3; d ++ ) {

					nodal[ node * 6 + d ]! += f[ d ]!;
					nodal[ node * 6 + 3 + d ]! += m[ d ]!;

				}

			} else if ( element && load.kind === 'line' ) {

				const w = force( load.values, 'Linear' );
				const { x, y, z } = element.axes;
				addLine( element, load.global ? w : add( add( scale( x, w[ 0 ] ), scale( y, w[ 1 ] ) ), scale( z, w[ 2 ] ) ) );

			} else if ( member?.kind === 'surface' && load.kind === 'area' ) {

				const shares = shareOf( member, force( load.values, 'Planar' ) );
				if ( ! shares.size ) warnings.push( `${ load.name || 'An area load' }: no member under ${ member.name }. It is not in the analysis.` );
				for ( const [ target, w ] of shares ) addLine( target, w );

			} else warnings.push( `${ load.name || 'A load' } (${ load.kind } load on ${ member?.name ?? nodes[ node ?? - 1 ]?.name ?? 'nothing' }): the analysis does not take this load.` );

		}

		cases.push( {
			id: set.id, name: set.name, nodal,
			uniform: elements.map( ( element ) => {

				const w = lines.get( element ) ?? [ 0, 0, 0 ];
				const { x, y, z } = element.axes;
				return [ dot( w, x ), dot( w, y ), dot( w, z ) ];

			} ),
		} );

	}

	return { nodes, elements, cases, warnings };

}
