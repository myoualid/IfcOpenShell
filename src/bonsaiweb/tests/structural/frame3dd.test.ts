// This file was generated with the assistance of an AI coding tool.
//
// analyseFrame3dd() with the library @aeco-dev/frame3dd-wasm, against the
// formulas of a beam and against analyse() on the example files: the forces
// along the members, the displacements and the support reactions. It needs
// the build of the library: npm run build in src/frame3dd-wasm.

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { runFrame3dd } from '@aeco-dev/frame3dd-wasm';
import { describe, expect, it } from 'vitest';
import { openIfc } from '../../src/ifc/layer.js';
import { readStructural } from '../../src/ifc/structural.js';
import { analyseFrame3dd as analyseWith } from '../../src/structural/frame3dd.js';
import { analyse } from '../../src/structural/solve.js';
import type { Fixity, StructuralModel, StructuralResult } from '../../src/structural/types.js';

const built = existsSync( new URL( '../../node_modules/@aeco-dev/frame3dd-wasm/dist/frame3dd.wasm', import.meta.url ) );
const analyseFrame3dd = ( model: StructuralModel ): ReturnType<typeof analyseWith> => analyseWith( model, runFrame3dd );

const E = 210e9, IY = 8.356e-5;
const SECTION = { shape: 'IfcIShapeProfileDef', depth: 0.3, width: 0.15, area: 0.00538, iy: IY, iz: 6.04e-6, j: 2.01e-7, wy: 5.57e-4, wz: 8.05e-5, plasticY: 6.28e-4, plasticZ: 1.25e-4, perimeter: 1.16 };
const MATERIAL = { youngModulus: E, shearModulus: 81e9, weight: 7850 * 9.81, yieldStress: 355e6 };
const PINNED: Fixity = [ true, true, true, true, false, false ];
const ROLLER: Fixity = [ false, true, true, true, false, false ];
const FIXED: Fixity = [ true, true, true, true, true, true ];

/** A beam from A to B on two supports, with a uniform load q, and a hinge at its end if `hinge`. */
function beam( L: number, q: number, [ a, b ]: [ Fixity, Fixity ], hinge = false ): StructuralModel {

	return {
		id: 'M', name: 'M', type: 'LOADING_3D', units: { force: 'N', length: 'm' },
		nodes: [ { id: 'A', name: 'A', at: [ 0, 0, 0 ], support: { name: '', fixity: a } }, { id: 'B', name: 'B', at: [ L, 0, 0 ], support: { name: '', fixity: b } } ],
		members: [ {
			id: 'AB', name: 'AB', kind: 'curve', type: 'RIGID_JOINED_MEMBER', points: [[ 0, 0, 0 ], [ L, 0, 0 ]], nodes: [], size: L,
			section: 'IPE300', material: 'S355', elements: [], axis: null, sectionProperties: SECTION, materialProperties: MATERIAL, releases: [ false, hinge ],
		} ],
		loads: [ { id: 'q', name: '', on: 'AB', kind: 'line', cases: [ 'G' ], global: true, loadClass: '', values: { LinearForceZ: q } } ],
		cases: [ { id: 'G', name: 'G', type: 'LOAD_CASE', actionType: 'PERMANENT_G', actionSource: 'DEAD_LOAD_G', coefficient: null, selfWeight: null } ],
		combinations: [ { id: 'C', name: 'C', factors: { G: 1.35 }, purpose: 'ULS' } ], results: [],
	} as unknown as StructuralModel;

}

/** The largest difference between two sets of results, for each kind of value, relative to the largest value of that kind. */
function difference( a: StructuralResult[], b: StructuralResult[] ): Record<string, number> {

	const gap: Record<string, number> = {}, size: Record<string, number> = {};
	a.forEach( ( result, r ) => result.reactions.forEach( ( reaction ) => {

		const other = b[ r ]!.reactions.find( ( item ) => item.id === reaction.id );
		expect( other, reaction.id ).toBeDefined();
		reaction.values.forEach( ( values, i ) => {

			for ( const key of new Set( [ ...Object.keys( values ), ...Object.keys( other!.values[ i ]! ) ] ) ) {

				const tag = `${ reaction.at.length ? reaction.kind : 'support' } ${ key }`;
				const x = values[ key ] ?? 0, y = other!.values[ i ]![ key ] ?? 0;
				gap[ tag ] = Math.max( gap[ tag ] ?? 0, Math.abs( x - y ) );
				size[ tag ] = Math.max( size[ tag ] ?? 0, Math.abs( x ) );

			}

		} );

	} ) );
	return Object.fromEntries( Object.entries( gap ).map( ( [ tag, value ] ) => [ tag, value / ( size[ tag ] || 1 ) ] ) );

}

describe.skipIf( ! built )( 'Frame3DD', () => {

	it( 'gives the moment and the deflection of a simply supported beam', async () => {

		const L = 6, q = - 10000;
		const { results, warnings } = await analyseFrame3dd( beam( L, q, [ PINNED, ROLLER ] ) );
		expect( warnings ).toEqual( [] );
		const along = results[ 0 ]!.reactions.filter( ( reaction ) => reaction.on === 'AB' );
		const middle = along[ 0 ]!.values[ 4 ]!, move = along[ 1 ]!.values[ 4 ]!;
		expect( middle.MomentY ).toBeCloseTo( - q * L * L / 8, 0 );
		// Frame3DD integrates the deflection along the member: 0.2 %
		const deflection = 5 * q * L ** 4 / ( 384 * E * IY );
		expect( Math.abs( move.DisplacementZ! / deflection - 1 ) ).toBeLessThan( 2e-3 );
		// the combination: 1.35 times the case
		expect( results[ 1 ]!.reactions[ 0 ]!.values[ 4 ]!.MomentY ).toBeCloseTo( 1.35 * middle.MomentY!, 0 );

	} );

	it( 'takes a hinge at the end of a member', async () => {

		// fixed at A, a hinge at B on a roller: the moment at A is qL²/8 (the stub of the hinge: 0.1 %)
		const L = 6, q = - 10000;
		const { results } = await analyseFrame3dd( beam( L, q, [ FIXED, ROLLER ], true ) );
		const forces = results[ 0 ]!.reactions.find( ( reaction ) => reaction.on === 'AB' && reaction.kind === 'force' )!;
		expect( Math.abs( forces.values[ 0 ]!.MomentY! / ( q * L * L / 8 ) - 1 ) ).toBeLessThan( 1e-3 );
		expect( Math.abs( forces.values[ 8 ]!.MomentY! / ( q * L * L / 8 ) ) ).toBeLessThan( 1e-3 );

	} );

	it( 'gives the results of analyse() for the example files', async () => {

		for ( const name of [ 'office_frame.ifc', 'footbridge.ifc' ] ) {

			const ifc = await openIfc( new Uint8Array( await readFile( new URL( `../../apps/files/ifc/${ name }`, import.meta.url ) ) ), name );
			const [ model ] = await readStructural( ifc );
			const ours = analyse( model! );
			const theirs = await analyseFrame3dd( model! );
			expect( theirs.warnings ).toEqual( ours.warnings );
			expect( theirs.results.map( ( result ) => result.id ) ).toEqual( ours.results.map( ( result ) => result.id ) );
			// the forces and the reactions to 0.1 % of the largest value; the displacements to 1 %
			for ( const [ tag, value ] of Object.entries( difference( ours.results, theirs.results ) ) ) expect( value, `${ name } ${ tag }` ).toBeLessThan( tag.startsWith( 'displacement' ) ? 1e-2 : 1e-3 );

		}

	} );

	it( 'tells when the model can move', async () => {

		const { results, warnings } = await analyseFrame3dd( beam( 6, - 10000, [ ROLLER, ROLLER ] ) );
		expect( results ).toEqual( [] );
		expect( warnings.join( ' ' ) ).toContain( 'Frame3DD could not solve the model' );

	} );

} );
