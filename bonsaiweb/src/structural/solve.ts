// This file was generated with the assistance of an AI coding tool.
//
// A linear static analysis of an analysis model, in the browser: the direct
// stiffness method for 3D frames. Each curve member is one element, exact for
// a uniform load; a moment hinge at an end is condensed out. The stiffness
// matrix is banded (the nodes in Cuthill-McKee order) and solved by Cholesky.
//
// The loads: forces and moments on nodes, uniform line loads on curve
// members, the self weight of a load case, and area loads on surface
// members. An area load goes to the curve members in the plane of the
// surface: each part of the surface to the nearest member (its tributary
// area), as a uniform load along that member.
//
// The units: metres, and the force unit of the file. The results use the
// signs of the results that an IFC file carries (see axes()).

import type { Vec3 } from '../context/types.js';
import { memberAxes } from './axes.js';
import type { Fixity, LoadValues, StructuralMember, StructuralModel, StructuralNode, StructuralReaction, StructuralResult } from './types.js';

/** The results of analyse(): one for each load case and combination, and what the analysis could not use. */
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

const add = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
const sub = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const times = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: Vec3 ): Vec3 => times( a, 1 / ( Math.hypot( ...a ) || 1 ) );

/** The stiffness of an element in its local axes: the 12 degrees of freedom of its two ends. */
function stiffness( L: number, e: number, g: number, area: number, iy: number, iz: number, j: number ): Float64Array {

	const k = new Float64Array( 144 );
	const put = ( i: number, m: number, value: number ): void => {

		k[ i * 12 + m ] = value;
		k[ m * 12 + i ] = value;

	};

	for ( const [ a, value ] of [[ 0, e * area / L ], [ 3, g * j / L ]] as const ) {

		put( a, a, value );
		put( a + 6, a + 6, value );
		put( a, a + 6, - value );

	}

	for ( const [ v, t, inertia, sign ] of [[ 1, 5, iz, 1 ], [ 2, 4, iy, - 1 ]] as const ) {

		const a = 12 * e * inertia / L ** 3, b = 6 * e * inertia / L ** 2, c = 4 * e * inertia / L, d = 2 * e * inertia / L;
		put( v, v, a );
		put( v + 6, v + 6, a );
		put( v, v + 6, - a );
		put( v, t, sign * b );
		put( v, t + 6, sign * b );
		put( v + 6, t, - sign * b );
		put( v + 6, t + 6, - sign * b );
		put( t, t, c );
		put( t + 6, t + 6, c );
		put( t, t + 6, d );

	}

	return k;

}

/** The nodal loads in local axes that stand for a uniform load q (local, per metre). */
function equivalent( L: number, [ qx, qy, qz ]: Vec3 ): Float64Array {

	const p = new Float64Array( 12 );
	p[ 0 ] = p[ 6 ] = qx * L / 2;
	p[ 1 ] = p[ 7 ] = qy * L / 2;
	p[ 2 ] = p[ 8 ] = qz * L / 2;
	p[ 5 ] = qy * L * L / 12;
	p[ 11 ] = - qy * L * L / 12;
	p[ 4 ] = - qz * L * L / 12;
	p[ 10 ] = qz * L * L / 12;
	return p;

}

/** A small dense matrix helper: k (12×12) times a vector. */
function multiply( k: Float64Array, d: Float64Array ): Float64Array {

	const out = new Float64Array( 12 );
	for ( let i = 0; i < 12; i ++ ) {

		let sum = 0;
		for ( let m = 0; m < 12; m ++ ) sum += k[ i * 12 + m ]! * d[ m ]!;
		out[ i ] = sum;

	}

	return out;

}

/** Solves a small symmetric system (the hinges of an element) by Gauss elimination. */
function solveSmall( a: number[][], b: number[] ): number[] {

	const n = b.length;
	const m = a.map( ( row, i ) => [ ...row, b[ i ]! ] );
	for ( let c = 0; c < n; c ++ ) {

		let pivot = c;
		for ( let r = c + 1; r < n; r ++ ) if ( Math.abs( m[ r ]![ c ]! ) > Math.abs( m[ pivot ]![ c ]! ) ) pivot = r;
		[ m[ c ], m[ pivot ] ] = [ m[ pivot ]!, m[ c ]! ];
		for ( let r = c + 1; r < n; r ++ ) {

			const f = m[ r ]![ c ]! / m[ c ]![ c ]!;
			for ( let k = c; k <= n; k ++ ) m[ r ]![ k ]! -= f * m[ c ]![ k ]!;

		}

	}

	const x = new Array<number>( n ).fill( 0 );
	for ( let r = n - 1; r >= 0; r -- ) {

		let sum = m[ r ]![ n ]!;
		for ( let k = r + 1; k < n; k ++ ) sum -= m[ r ]![ k ]! * x[ k ]!;
		x[ r ] = sum / m[ r ]![ r ]!;

	}

	return x;

}

interface Element extends FrameElement {
	k: Float64Array;
	/** the end rotations that a hinge frees, of the twelve of the element */
	released: number[];
}

/** A point in a polygon, in two dimensions. */
function inside( [ x, y ]: [ number, number ], polygon: Array<[ number, number ]> ): boolean {

	let on = false;
	for ( let i = 0, j = polygon.length - 1; i < polygon.length; j = i ++ ) {

		const [ xi, yi ] = polygon[ i ]!, [ xj, yj ] = polygon[ j ]!;
		if ( ( yi > y ) !== ( yj > y ) && x < ( xj - xi ) * ( y - yi ) / ( yj - yi ) + xi ) on = ! on;

	}

	return on;

}

/** The distance from a point to a segment. */
function distance( p: Vec3, a: Vec3, b: Vec3 ): number {

	const ab = sub( b, a );
	const t = Math.max( 0, Math.min( 1, dot( sub( p, a ), ab ) / ( dot( ab, ab ) || 1 ) ) );
	return Math.hypot( ...sub( p, add( a, times( ab, t ) ) ) );

}

/** A force vector from load values: ForceX…, LinearForceX…, PlanarForceX… */
const force = ( values: LoadValues, prefix: string ): Vec3 => [ values[ `${ prefix }ForceX` ] ?? 0, values[ `${ prefix }ForceY` ] ?? 0, values[ `${ prefix }ForceZ` ] ?? 0 ];
const moment = ( values: LoadValues ): Vec3 => [ values.MomentX ?? 0, values.MomentY ?? 0, values.MomentZ ?? 0 ];

/**
 * The frame of an analysis model: an element for each curve member that has
 * its two ends on nodes, a profile and a material, and the loads of each load
 * case on it. Area loads and self weight become uniform loads on the
 * elements. Each solver solves this frame.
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
			const p = add( o, add( times( u, x ), times( v, y ) ) );
			let best = near[ 0 ]!, gap = Infinity;
			for ( const element of near ) {

				const d = distance( p, element.member.points[ 0 ]!, element.member.points.at( - 1 )! );
				if ( d < gap ) [ best, gap ] = [ element, d ];

			}

			counts.set( best, ( counts.get( best ) ?? 0 ) + 1 );
			total ++;

		}

		// the whole area, shared by the counts: the total force is exact
		for ( const [ element, count ] of counts ) out.set( element, times( pressure, surface.size * count / total / element.L ) );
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

			for ( const element of elements ) addLine( element, times( set.selfWeight, element.member.materialProperties!.weight * element.area ) );
			for ( const surface of model.members.filter( ( member ) => member.kind === 'surface' && member.materialProperties?.weight ) ) {

				const thickness = Number.parseFloat( surface.section ) / 1000;
				if ( ! thickness ) continue;
				for ( const [ element, w ] of shareOf( surface, times( set.selfWeight, surface.materialProperties!.weight * thickness ) ) ) addLine( element, w );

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
				addLine( element, load.global ? w : add( add( times( x, w[ 0 ] ), times( y, w[ 1 ] ) ), times( z, w[ 2 ] ) ) );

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

/**
 * The results of the combinations of a model, from the results of its load
 * cases: the factored sum of the cases. The results of the cases come first.
 */
export function combineResults( model: StructuralModel, caseResults: StructuralResult[] ): StructuralResult[] {

	const byCase = new Map( caseResults.map( ( result ) => [ result.for, result ] ) );
	const results = [ ...caseResults ];
	for ( const combination of model.combinations ) {

		const parts = Object.entries( combination.factors ).filter( ( [ id ] ) => byCase.has( id ) );
		const first = byCase.get( parts[ 0 ]?.[ 0 ] ?? '' );
		if ( ! first ) continue;
		const reactions = first.reactions.map( ( reaction, r ) => ( {
			...reaction,
			id: reaction.id.replace( first.for, combination.id ),
			name: reaction.name.replace( /^.*? (on|at) /, `${ combination.name } $1 ` ),
			values: reaction.values.map( ( _, i ) => {

				const sum: LoadValues = {};
				for ( const [ id, factor ] of parts ) for ( const [ key, value ] of Object.entries( byCase.get( id )!.reactions[ r ]!.values[ i ] ?? {} ) ) sum[ key ] = ( sum[ key ] ?? 0 ) + factor * value;
				return sum;

			} ),
		} ) );
		results.push( { id: `analysis:${ combination.id }`, name: `Results for ${ combination.name }`, for: combination.id, theory: 'FIRST_ORDER_THEORY', reactions } );

	}

	return results;

}


/**
 * The analysis of an analysis model: the results of each load case, then of
 * each combination (the factored sum of its cases). It does not change the
 * file. The results have the same shape as the results of an IFC file.
 */
export function analyse( model: StructuralModel, { stations = 9 }: { stations?: number } = {} ): AnalysisResults {

	const frame = analysisFrame( model );
	const { nodes } = frame;
	const warnings = [ ...frame.warnings ];
	const elements: Element[] = frame.elements.map( ( element ) => ( {
		...element,
		k: stiffness( element.L, element.e, element.g, element.area, element.iy, element.iz, element.j ),
		released: [ ...( element.member.releases[ 0 ] ? [ 4, 5 ] : [] ), ...( element.member.releases[ 1 ] ? [ 10, 11 ] : [] ) ],
	} ) );

	// the nodes in Cuthill-McKee order, for a narrow band
	const neighbours = nodes.map( () => new Set<number>() );
	for ( const { ends: [ a, b ] } of elements ) {

		neighbours[ a ]!.add( b );
		neighbours[ b ]!.add( a );

	}

	const order: number[] = [];
	const seen = new Set<number>();
	const byDegree = nodes.map( ( _, i ) => i ).sort( ( a, b ) => neighbours[ a ]!.size - neighbours[ b ]!.size );
	for ( const start of byDegree ) {

		if ( seen.has( start ) ) continue;
		seen.add( start );
		const queue = [ start ];
		while ( queue.length ) {

			const i = queue.shift()!;
			order.push( i );
			for ( const next of [ ...neighbours[ i ]! ].sort( ( a, b ) => neighbours[ a ]!.size - neighbours[ b ]!.size ) ) {

				if ( seen.has( next ) ) continue;
				seen.add( next );
				queue.push( next );

			}

		}

	}

	// an equation for each free degree of freedom
	const fixity = nodes.map( ( node ) => node.support?.fixity ?? ( [ false, false, false, false, false, false ] as Fixity ) );
	const equation = new Int32Array( nodes.length * 6 ).fill( - 1 );
	let n = 0;
	for ( const i of order ) for ( let d = 0; d < 6; d ++ ) if ( fixity[ i ]![ d ] !== true ) equation[ i * 6 + d ] = n ++;
	const dofsOf = ( { ends: [ a, b ] }: Element ): number[] => [ ...[ 0, 1, 2, 3, 4, 5 ].map( ( d ) => a * 6 + d ), ...[ 0, 1, 2, 3, 4, 5 ].map( ( d ) => b * 6 + d ) ];
	let band = 0;
	for ( const element of elements ) {

		const eqs = dofsOf( element ).map( ( dof ) => equation[ dof ]! ).filter( ( eq ) => eq >= 0 );
		if ( eqs.length ) band = Math.max( band, Math.max( ...eqs ) - Math.min( ...eqs ) );

	}

	// the condensed stiffness of each element in global axes
	const transform = ( { axes: { x, y, z } }: Element ): Float64Array => {

		const t = new Float64Array( 144 );
		for ( let block = 0; block < 4; block ++ ) for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 3; c ++ ) t[ ( block * 3 + r ) * 12 + block * 3 + c ] = [ x, y, z ][ r ]![ c ]!;
		return t;

	};

	const condense = ( element: Element, p: Float64Array ): { k: Float64Array, p: Float64Array } => {

		const { k, released } = element;
		if ( ! released.length ) return { k, p };
		const kept = [ ...Array( 12 ).keys() ].filter( ( i ) => ! released.includes( i ) );
		const krr = released.map( ( r ) => released.map( ( c ) => k[ r * 12 + c ]! ) );
		const kc = new Float64Array( 144 ), pc = new Float64Array( 12 );
		// columns of krr⁻¹ kra, and krr⁻¹ pr
		const columns = kept.map( ( c ) => solveSmall( krr, released.map( ( r ) => k[ r * 12 + c ]! ) ) );
		const pr = solveSmall( krr, released.map( ( r ) => p[ r ]! ) );
		kept.forEach( ( r ) => {

			kept.forEach( ( c, ci ) => {

				kc[ r * 12 + c ] = k[ r * 12 + c ]! - released.reduce( ( sum, h, hi ) => sum + k[ r * 12 + h ]! * columns[ ci ]![ hi ]!, 0 );

			} );
			pc[ r ] = p[ r ]! - released.reduce( ( sum, h, hi ) => sum + k[ r * 12 + h ]! * pr[ hi ]!, 0 );

		} );
		return { k: kc, p: pc };

	};

	const toGlobalMatrix = ( k: Float64Array, t: Float64Array ): Float64Array => {

		const tk = new Float64Array( 144 ), out = new Float64Array( 144 );
		for ( let i = 0; i < 12; i ++ ) for ( let j = 0; j < 12; j ++ ) {

			let s = 0;
			for ( let m = 0; m < 12; m ++ ) s += k[ i * 12 + m ]! * t[ m * 12 + j ]!;
			tk[ i * 12 + j ] = s;

		}

		for ( let i = 0; i < 12; i ++ ) for ( let j = 0; j < 12; j ++ ) {

			let s = 0;
			for ( let m = 0; m < 12; m ++ ) s += t[ m * 12 + i ]! * tk[ m * 12 + j ]!;
			out[ i * 12 + j ] = s;

		}

		return out;

	};

	const toGlobal = ( v: Float64Array, t: Float64Array ): Float64Array => {

		const out = new Float64Array( 12 );
		for ( let i = 0; i < 12; i ++ ) {

			let s = 0;
			for ( let m = 0; m < 12; m ++ ) s += t[ m * 12 + i ]! * v[ m ]!;
			out[ i ] = s;

		}

		return out;

	};

	const toLocal = ( v: Float64Array, t: Float64Array ): Float64Array => multiply( t, v );

	// the banded stiffness matrix: row i holds the columns i … i + band
	const width = band + 1;
	const K = new Float64Array( n * width );
	const transforms = elements.map( transform );
	elements.forEach( ( element, e ) => {

		const kg = toGlobalMatrix( condense( element, new Float64Array( 12 ) ).k, transforms[ e ]! );
		const eqs = dofsOf( element ).map( ( dof ) => equation[ dof ]! );
		for ( let r = 0; r < 12; r ++ ) for ( let c = 0; c < 12; c ++ ) {

			const i = eqs[ r ]!, j = eqs[ c ]!;
			if ( i >= 0 && j >= i ) K[ i * width + j - i ]! += kg[ r * 12 + c ]!;

		}

	} );
	// springs: a support with a stiffness
	fixity.forEach( ( dofs, i ) => dofs.forEach( ( value, d ) => {

		if ( typeof value === 'number' && equation[ i * 6 + d ]! >= 0 ) K[ equation[ i * 6 + d ]! * width ]! += value;

	} ) );
	// a rotation that nothing holds (a node of pinned members only): hold it a little
	let biggest = 0;
	for ( let i = 0; i < n; i ++ ) biggest = Math.max( biggest, K[ i * width ]! );
	for ( let i = 0; i < nodes.length * 6; i ++ ) {

		const eq = equation[ i ]!;
		if ( eq >= 0 && i % 6 >= 3 && K[ eq * width ]! < 1e-9 * biggest ) K[ eq * width ]! += 1e-6 * biggest;

	}

	// Cholesky: U, with Uᵀ U = K, in the same band
	const U = K;
	for ( let i = 0; i < n; i ++ ) {

		for ( let j = i; j < Math.min( n, i + width ); j ++ ) {

			let s = U[ i * width + j - i ]!;
			for ( let k = Math.max( 0, j - band ); k < i; k ++ ) s -= U[ k * width + i - k ]! * U[ k * width + j - k ]!;
			if ( j === i ) {

				if ( s <= 1e-12 * biggest ) {

					const at = equation.indexOf( i );
					const node = nodes[ Math.floor( at / 6 ) ];
					return { results: [], warnings: [ ...warnings, `The model can move freely at ${ node?.name || 'a node' } (${ [ 'X', 'Y', 'Z', 'RX', 'RY', 'RZ' ][ at % 6 ] }): a support or a member is missing. No result.` ] };

				}

				U[ i * width ] = Math.sqrt( s );

			} else U[ i * width + j - i ] = s / U[ i * width ]!;

		}

	}

	const solve = ( f: Float64Array ): Float64Array => {

		const y = new Float64Array( n );
		for ( let i = 0; i < n; i ++ ) {

			let s = f[ i ]!;
			for ( let k = Math.max( 0, i - band ); k < i; k ++ ) s -= U[ k * width + i - k ]! * y[ k ]!;
			y[ i ] = s / U[ i * width ]!;

		}

		const x = new Float64Array( n );
		for ( let i = n - 1; i >= 0; i -- ) {

			let s = y[ i ]!;
			for ( let j = i + 1; j < Math.min( n, i + width ); j ++ ) s -= U[ i * width + j - i ]! * x[ j ]!;
			x[ i ] = s / U[ i * width ]!;

		}

		return x;

	};

	const caseResults: StructuralResult[] = [];
	for ( const set of frame.cases ) {

		const P = Float64Array.from( set.nodal );
		// the equivalent nodal loads of the uniform loads
		const local = new Map<Element, { q: Vec3, p: Float64Array }>();
		for ( const [ e, element ] of elements.entries() ) {

			const q = set.uniform[ e ]!;
			const p = equivalent( element.L, q );
			local.set( element, { q, p } );
			const pg = toGlobal( condense( element, p ).p, transforms[ e ]! );
			dofsOf( element ).forEach( ( dof, i ) => {

				P[ dof ]! += pg[ i ]!;

			} );

		}

		const f = new Float64Array( n );
		for ( let i = 0; i < nodes.length * 6; i ++ ) if ( equation[ i ]! >= 0 ) f[ equation[ i ]! ] = P[ i ]!;
		const x = solve( f );
		const u = new Float64Array( nodes.length * 6 );
		for ( let i = 0; i < nodes.length * 6; i ++ ) if ( equation[ i ]! >= 0 ) u[ i ] = x[ equation[ i ]! ]!;

		// the results along each element, and the reactions
		const reactions: StructuralReaction[] = [];
		const atNodes = new Float64Array( nodes.length * 6 );
		elements.forEach( ( element, e ) => {

			const { q, p } = local.get( element )!;
			const t = transforms[ e ]!;
			const dofs = dofsOf( element );
			const d = toLocal( Float64Array.from( dofs.map( ( dof ) => u[ dof ]! ) ), t );
			const { k, released } = element;
			if ( released.length ) {

				const kept = [ ...Array( 12 ).keys() ].filter( ( i ) => ! released.includes( i ) );
				const free = solveSmall( released.map( ( r ) => released.map( ( c ) => k[ r * 12 + c ]! ) ), released.map( ( r ) => p[ r ]! - kept.reduce( ( sum, c ) => sum + k[ r * 12 + c ]! * d[ c ]!, 0 ) ) );
				released.forEach( ( r, i ) => {

					d[ r ] = free[ i ]!;

				} );

			}

			const kd = multiply( k, d );
			const F = kd.map( ( value, i ) => value - p[ i ]! );
			const Fg = toGlobal( F, t );
			dofs.forEach( ( dof, i ) => {

				atNodes[ dof ]! += Fg[ i ]!;

			} );
			const { L } = element;
			const [ qx, qy, qz ] = q;
			const places: number[] = [], forces: LoadValues[] = [], moves: LoadValues[] = [];
			for ( let i = 0; i < stations; i ++ ) {

				const s = L * i / ( stations - 1 ), xi = s / L;
				places.push( s );
				forces.push( {
					ForceX: - ( F[ 0 ]! + qx * s ), ForceY: - ( F[ 1 ]! + qy * s ), ForceZ: - ( F[ 2 ]! + qz * s ),
					MomentX: - F[ 3 ]!, MomentY: F[ 4 ]! + s * F[ 2 ]! + qz * s * s / 2, MomentZ: - ( F[ 5 ]! - s * F[ 1 ]! - qy * s * s / 2 ),
				} );
				const h1 = 1 - 3 * xi ** 2 + 2 * xi ** 3, h2 = L * ( xi - 2 * xi ** 2 + xi ** 3 ), h3 = 3 * xi ** 2 - 2 * xi ** 3, h4 = L * ( xi ** 3 - xi ** 2 );
				const along: Vec3 = [
					d[ 0 ]! * ( 1 - xi ) + d[ 6 ]! * xi + qx * s * ( L - s ) / ( 2 * element.e * element.area ),
					h1 * d[ 1 ]! + h2 * d[ 5 ]! + h3 * d[ 7 ]! + h4 * d[ 11 ]! + qy * s * s * ( L - s ) ** 2 / ( 24 * element.e * element.iz ),
					h1 * d[ 2 ]! - h2 * d[ 4 ]! + h3 * d[ 8 ]! - h4 * d[ 10 ]! + qz * s * s * ( L - s ) ** 2 / ( 24 * element.e * element.iy ),
				];
				const { x: ax, y: ay, z: az } = element.axes;
				const g = add( add( times( ax, along[ 0 ] ), times( ay, along[ 1 ] ) ), times( az, along[ 2 ] ) );
				moves.push( { DisplacementX: g[ 0 ], DisplacementY: g[ 1 ], DisplacementZ: g[ 2 ] } );

			}

			const id = element.member.id;
			reactions.push( { id: `${ set.id }:${ id }:force`, name: `${ set.name } on ${ element.member.name }`, on: id, kind: 'force', global: false, at: places, values: forces } );
			reactions.push( { id: `${ set.id }:${ id }:move`, name: `${ set.name } on ${ element.member.name }`, on: id, kind: 'displacement', global: true, at: places, values: moves } );

		} );

		nodes.forEach( ( node, i ) => {

			if ( ! node.support || ! node.support.fixity.some( ( value ) => value !== false ) ) return;
			const keys = [ 'ForceX', 'ForceY', 'ForceZ', 'MomentX', 'MomentY', 'MomentZ' ];
			const values: LoadValues = {};
			node.support.fixity.forEach( ( value, d ) => {

				const r = value === true ? atNodes[ i * 6 + d ]! - set.nodal[ i * 6 + d ]! : typeof value === 'number' ? - value * u[ i * 6 + d ]! : 0;
				if ( Math.abs( r ) > 1e-9 ) values[ keys[ d ]! ] = r;

			} );
			reactions.push( { id: `${ set.id }:${ node.id }:support`, name: `Support reaction at ${ node.name }`, on: node.id, kind: 'force', global: true, at: [], values: [ values ] } );

		} );

		caseResults.push( { id: `analysis:${ set.id }`, name: `Results for ${ set.name }`, for: set.id, theory: 'FIRST_ORDER_THEORY', reactions } );

	}

	return { results: combineResults( model, caseResults ), warnings };

}

/**
 * The envelope of some results: for each value of each member and support,
 * the largest and the smallest, and the combination that gives it. It gives
 * two results, `max` and `min`, for the id that it is given. `from` tells,
 * for each value, the id of the result that gives it.
 */
export function envelope( results: StructuralResult[], id: string ): [ StructuralResult, StructuralResult ] {

	const [ first, ...rest ] = results;
	const make = ( pick: ( a: number, b: number ) => boolean, name: string ): StructuralResult => ( {
		id: `${ id }:${ name }`,
		name: `Envelope ${ name }`,
		for: id,
		theory: first?.theory ?? '',
		reactions: ( first?.reactions ?? [] ).map( ( reaction, r ) => {

			const from: Array<Record<string, string>> = reaction.values.map( ( value ) => Object.fromEntries( Object.keys( value ).map( ( key ) => [ key, first!.for ] ) ) );
			const values = reaction.values.map( ( value, i ) => {

				const out: LoadValues = { ...value };
				for ( const result of rest ) {

					const other = result.reactions[ r ]?.values[ i ] ?? {};
					for ( const [ key, v ] of Object.entries( other ) ) {

						if ( out[ key ] === undefined || pick( v, out[ key ]! ) ) {

							out[ key ] = v;
							from[ i ]![ key ] = result.for;

						}

					}

				}

				return out;

			} );
			return { ...reaction, id: `${ reaction.id }:${ name }`, values, from };

		} ),
	} );
	return [ make( ( a, b ) => a > b, 'max' ), make( ( a, b ) => a < b, 'min' ) ];

}
