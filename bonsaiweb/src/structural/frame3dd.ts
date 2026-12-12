// This file was generated with the assistance of an AI coding tool.
//
// The analysis of an analysis model by Frame3DD (@aeco-dev/frame3dd-wasm, a
// library of its own, GPL-3). This file writes the frame of the model
// (analysisFrame) as the text of a Frame3DD input file, hands it to the
// runFrame3dd() function that the caller gives, and reads the text of the
// output files back into results of the shape that analyse() gives. Bonsai
// Web does not import the library: the two talk by input and output files, as
// with the frame3dd program.
//
// Frame3DD solves first order, without shear deformation. It has no member
// end releases: a moment hinge is a short stub at the end of the member,
// 1/10 000 of its length, with 10⁻⁸ of its bending inertia. The stub carries
// the shear and the axial force, and almost no moment. Frame3DD supports are
// fixed or free: a spring support is fixed, with a warning.

import type { Vec3 } from '../context/types.js';
import { analysisFrame, combineResults } from './solve.js';
import type { AnalysisFrame, AnalysisResults, FrameElement } from './solve.js';
import type { LoadValues, StructuralModel, StructuralReaction, StructuralResult } from './types.js';

/** What a run of Frame3DD gives: `runFrame3dd()` of @aeco-dev/frame3dd-wasm. */
export interface Frame3ddRun {
	/** the exit status of Frame3DD: 0 when the analysis ran */
	status: number;
	/** the files that Frame3DD wrote, by name: model.out, model.if01… */
	files: Record<string, string>;
	/** the lines that Frame3DD printed */
	messages: string[];
}

/** A function that runs Frame3DD on the text of an input file: `runFrame3dd` of @aeco-dev/frame3dd-wasm. */
export type RunFrame3dd = ( input: string ) => Promise<Frame3ddRun>;

/** the stub of a hinge: its length and its bending inertia, relative to the member */
const STUB = 1e-4, SOFT = 1e-8;
/** the load cases of one run of Frame3DD (_NL_ in frame3dd.h) */
const CASES = 32;

const add = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
const times = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const number = ( value: number ): string => ( Math.abs( value ) < 1e-300 ? '0' : value.toPrecision( 12 ) );

/** The roll angle of Frame3DD, in degrees, that gives the local y axis of an element (coordtrans.c, Z vertical). */
function roll( { axes: { x, y } }: FrameElement ): number {

	const [ cx, cy, cz ] = x;
	let y0: Vec3, z0: Vec3;
	if ( Math.abs( cz ) > 1 - 1e-12 ) [ y0, z0 ] = [[ 0, 1, 0 ], [ - Math.sign( cz ), 0, 0 ]];
	else {

		const den = Math.sqrt( 1 - cz * cz );
		[ y0, z0 ] = [[ - cy / den, cx / den, 0 ], [ - cx * cz / den, - cy * cz / den, den ]];

	}

	return Math.atan2( dot( y, z0 ), dot( y, y0 ) ) * 180 / Math.PI;

}

/** The parts of an element in Frame3DD: the stubs of its hinges and the main part. */
interface Parts {
	/** the Frame3DD element number of the main part */
	main: number;
	/** the length of the stub at the start, in metres */
	start: number;
}

/** The Frame3DD input file of some cases of a frame, and the parts of each element. */
function input( frame: AnalysisFrame, cases: AnalysisFrame[ 'cases' ], dx: number ): { text: string, parts: Parts[] } {

	const points: Vec3[] = frame.nodes.map( ( node ) => node.at );
	const rows: string[] = [];
	const parts: Parts[] = [];
	// the uniform loads of each case: for each Frame3DD element, its element of the frame
	const owner: number[] = [];
	const row = ( element: FrameElement, a: number, b: number, soft: boolean ): number => {

		const i = soft ? SOFT : 1;
		rows.push( [ rows.length + 1, a + 1, b + 1, element.area, element.area, element.area, element.j, element.iy * i, element.iz * i, element.e, element.g, roll( element ), 1 ].map( ( value, k ) => ( k < 3 ? String( value ) : number( value ) ) ).join( ' ' ) );
		owner.push( frame.elements.indexOf( element ) );
		return rows.length;

	};

	for ( const element of frame.elements ) {

		const [ hingeStart, hingeEnd ] = element.member.releases;
		const stub = STUB * element.L;
		let [ a, b ] = element.ends;
		if ( hingeStart ) {

			points.push( add( points[ a ]!, times( element.axes.x, stub ) ) );
			row( element, a, points.length - 1, true );
			a = points.length - 1;

		}

		if ( hingeEnd ) {

			points.push( add( points[ b ]!, times( element.axes.x, - stub ) ) );
			b = points.length - 1;

		}

		const main = row( element, a, b, false );
		if ( hingeEnd ) row( element, b, element.ends[ 1 ], true );
		parts.push( { main, start: hingeStart ? stub : 0 } );

	}

	const supports = frame.nodes.flatMap( ( node, i ) => {

		const fixity = node.support?.fixity;
		return fixity?.some( ( value ) => value !== false ) ? [ `${ i + 1 } ${ fixity.map( ( value ) => ( value === false ? 0 : 1 ) ).join( ' ' ) }` ] : [];

	} );

	const lines = [
		'Bonsai Web analysis model',
		String( points.length ),
		...points.map( ( p, i ) => `${ i + 1 } ${ p.map( number ).join( ' ' ) } 0` ),
		String( supports.length ), ...supports,
		String( rows.length ), ...rows,
		'0', '0', '1', '1', number( dx ),
		String( cases.length ),
	];
	for ( const set of cases ) {

		const nodal = frame.nodes.flatMap( ( _, i ) => {

			const values = set.nodal.slice( i * 6, i * 6 + 6 );
			return values.some( ( value ) => value !== 0 ) ? [ `${ i + 1 } ${ values.map( number ).join( ' ' ) }` ] : [];

		} );
		const uniform = owner.flatMap( ( e, i ) => {

			const q = set.uniform[ e ]!;
			return q.some( ( value ) => value !== 0 ) ? [ `${ i + 1 } ${ q.map( number ).join( ' ' ) }` ] : [];

		} );
		lines.push( '0 0 0', String( nodal.length ), ...nodal, String( uniform.length ), ...uniform, '0', '0', '0', '0' );

	}

	lines.push( '0' );
	return { text: lines.join( '\n' ) + '\n', parts };

}

/** The rows of numbers of each element in an internal force file of Frame3DD (.ifNN). */
function internal( text: string ): Map<number, number[][]> {

	const out = new Map<number, number[][]>();
	let rows: number[][] = [];
	for ( const line of text.split( '\n' ) ) {

		const head = /^# @\s+(\d+)/.exec( line );
		if ( head ) out.set( Number( head[ 1 ] ), rows = [] );
		else if ( line.trim() && ! line.startsWith( '#' ) ) rows.push( line.trim().split( /\s+/ ).map( Number ) );

	}

	return out;

}

/** The reactions of each load case in the output file of Frame3DD: for each node number, six values. */
function reactions( text: string ): Array<Map<number, number[]>> {

	// a load case is in the file twice: its loads, then its results
	return text.split( /L O A D {3}C A S E/ ).filter( ( part ) => part.includes( 'R E A C T I O N S' ) ).map( ( part ) => {

		const out = new Map<number, number[]>();
		for ( const line of part.slice( part.indexOf( 'R E A C T I O N S' ) ).split( '\n' ).slice( 2 ) ) {

			if ( line.includes( 'R M S' ) || ! line.trim() ) break;
			const [ node, ...values ] = line.trim().split( /\s+/ ).map( Number );
			out.set( node!, values );

		}

		return out;

	} );

}

/** A value at a place along a list of places, by linear interpolation. */
function at( places: number[], values: number[], s: number ): number {

	let i = 1;
	while ( i < places.length - 1 && places[ i ]! < s ) i ++;
	const [ a, b ] = [ places[ i - 1 ]!, places[ i ]! ];
	const t = b > a ? Math.min( 1, Math.max( 0, ( s - a ) / ( b - a ) ) ) : 0;
	return values[ i - 1 ]! + t * ( values[ i ]! - values[ i - 1 ]! );

}

/** Runs Frame3DD on some cases of a frame: the results of each case. */
async function run( runFrame3dd: RunFrame3dd, frame: AnalysisFrame, cases: AnalysisFrame[ 'cases' ], stations: number, warnings: string[] ): Promise<StructuralResult[]> {

	const shortest = Math.min( ...frame.elements.map( ( element ) => element.L ) );
	const { text, parts } = input( frame, cases, shortest / 32 );
	const { status, files, messages } = await runFrame3dd( text );
	const failed = messages.find( ( line ) => /rigid body|zero found on diagonal|not positive definite/.test( line ) );
	if ( status !== 0 || failed || ! files[ 'model.out' ] ) {

		warnings.push( `Frame3DD could not solve the model: a support or a member is missing (${ ( failed ?? `status ${ status }` ).trim() }). No result.` );
		return [];

	}

	const support = reactions( files[ 'model.out' ]! );
	return cases.map( ( set, c ) => {

		const rows = internal( files[ `model.if${ String( c + 1 ).padStart( 2, '0' ) }` ] ?? '' );
		const out: StructuralReaction[] = [];
		frame.elements.forEach( ( element, e ) => {

			const { main, start } = parts[ e ]!;
			const data = rows.get( main ) ?? [];
			const places = data.map( ( values ) => values[ 0 ]! + start );
			const column = ( k: number ): number[] => data.map( ( values ) => values[ k ]! );
			const [ N, Vy, Vz, T, My, Mz, Dx, Dy, Dz ] = [ 1, 2, 3, 4, 5, 6, 7, 8, 9 ].map( column );
			const along = Array.from( { length: stations }, ( _, i ) => element.L * i / ( stations - 1 ) );
			const forces: LoadValues[] = along.map( ( s ) => ( {
				ForceX: at( places, N!, s ), ForceY: at( places, Vy!, s ), ForceZ: at( places, Vz!, s ),
				MomentX: at( places, T!, s ), MomentY: at( places, My!, s ), MomentZ: at( places, Mz!, s ),
			} ) );
			const moves: LoadValues[] = along.map( ( s ) => {

				const { x, y, z } = element.axes;
				const g = add( add( times( x, at( places, Dx!, s ) ), times( y, at( places, Dy!, s ) ) ), times( z, at( places, Dz!, s ) ) );
				return { DisplacementX: g[ 0 ], DisplacementY: g[ 1 ], DisplacementZ: g[ 2 ] };

			} );
			const id = element.member.id;
			out.push( { id: `${ set.id }:${ id }:force`, name: `${ set.name } on ${ element.member.name }`, on: id, kind: 'force', global: false, at: along, values: forces } );
			out.push( { id: `${ set.id }:${ id }:move`, name: `${ set.name } on ${ element.member.name }`, on: id, kind: 'displacement', global: true, at: along, values: moves } );

		} );

		frame.nodes.forEach( ( node, i ) => {

			const reaction = support[ c ]?.get( i + 1 );
			if ( ! reaction || ! node.support ) return;
			const values: LoadValues = {};
			[ 'ForceX', 'ForceY', 'ForceZ', 'MomentX', 'MomentY', 'MomentZ' ].forEach( ( key, d ) => {

				if ( node.support!.fixity[ d ] !== false && Math.abs( reaction[ d ]! ) > 1e-9 ) values[ key ] = reaction[ d ]!;

			} );
			out.push( { id: `${ set.id }:${ node.id }:support`, name: `Support reaction at ${ node.name }`, on: node.id, kind: 'force', global: true, at: [], values: [ values ] } );

		} );

		return { id: `analysis:${ set.id }`, name: `Results for ${ set.name }`, for: set.id, theory: 'FIRST_ORDER_THEORY', reactions: out };

	} );

}

/**
 * The analysis of an analysis model by Frame3DD: the results of each load
 * case, then of each combination, in the shape that analyse() gives.
 */
export async function analyseFrame3dd( model: StructuralModel, runFrame3dd: RunFrame3dd, { stations = 9 }: { stations?: number } = {} ): Promise<AnalysisResults> {

	const frame = analysisFrame( model );
	const warnings = [ ...frame.warnings ];
	for ( const node of frame.nodes ) if ( node.support?.fixity.some( ( value ) => typeof value === 'number' ) ) warnings.push( `${ node.name }: Frame3DD has no spring supports. The spring is fixed.` );
	if ( ! frame.elements.length ) return { results: [], warnings };
	const results: StructuralResult[] = [];
	for ( let first = 0; first < frame.cases.length; first += CASES ) {

		const made = await run( runFrame3dd, frame, frame.cases.slice( first, first + CASES ), stations, warnings );
		if ( ! made.length ) return { results: [], warnings };
		results.push( ...made );

	}

	return { results: combineResults( model, results ), warnings };

}
