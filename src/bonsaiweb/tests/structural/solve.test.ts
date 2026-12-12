// This file was generated with the assistance of an AI coding tool.
//
// The analysis of src/structural/solve.ts: a simply supported beam, a fixed
// beam and a propped beam with a hinge against the formulas; a portal frame
// against its equilibrium; area loads and self weight against their totals;
// the envelope; the results written into a file and read back; the checks,
// the take-off, the reactions, the load takedown and the report.

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { openIfc } from '../../src/ifc/layer.js';
import { readStructural, writeResults } from '../../src/ifc/structural.js';
import { analyse, envelope } from '../../src/structural/solve.js';
import { checkMembers, loadTakedown, reactionSchedule, takeOff } from '../../src/structural/checks.js';
import { structuralReport } from '../../src/structural/report.js';
import type { Vec3 } from '../../src/context/types.js';
import type { Fixity, LoadValues, StructuralLoad, StructuralMember, StructuralModel, StructuralNode } from '../../src/structural/types.js';

const E = 210e9;
// IPE300
const SECTION = { shape: 'IfcIShapeProfileDef', depth: 0.3, width: 0.15, area: 0.00538, iy: 8.356e-5, iz: 6.04e-6, j: 2.01e-7, wy: 5.57e-4, wz: 8.05e-5, plasticY: 6.28e-4, plasticZ: 1.25e-4, perimeter: 1.16 };
const MATERIAL = { youngModulus: E, shearModulus: 81e9, weight: 7850 * 9.81, yieldStress: 355e6 };
const FIXED: Fixity = [ true, true, true, true, true, true ];
const PINNED: Fixity = [ true, true, true, true, false, false ];
const ROLLER: Fixity = [ false, true, true, true, false, false ];

const node = ( id: string, at: Vec3, fixity: Fixity | null = null ): StructuralNode => ( { id, name: id, at, support: fixity && { name: '', fixity } } );
const member = ( id: string, a: Vec3, b: Vec3, releases: [ boolean, boolean ] = [ false, false ] ): StructuralMember => ( {
	id, name: id, kind: 'curve', type: 'RIGID_JOINED_MEMBER', points: [ a, b ], nodes: [], size: Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ),
	section: 'IPE300', material: 'S355', elements: [], axis: null, sectionProperties: SECTION, materialProperties: MATERIAL, releases,
} );
const load = ( on: string, kind: StructuralLoad[ 'kind' ], values: LoadValues ): StructuralLoad => ( {
	id: `${ on }-${ kind }`, name: '', on, kind, cases: [ 'G' ], global: true, loadClass: '', values,
} );
const model = ( nodes: StructuralNode[], members: StructuralMember[], loads: StructuralLoad[], selfWeight: Vec3 | null = null ): StructuralModel => ( {
	id: 'M', name: 'M', type: 'LOADING_3D', units: { force: 'N', length: 'm' }, nodes, members, loads,
	cases: [ { id: 'G', name: 'G', type: 'LOAD_CASE', actionType: 'PERMANENT_G', actionSource: 'DEAD_LOAD_G', coefficient: null, selfWeight } ],
	combinations: [ { id: 'C', name: 'C', factors: { G: 1.35 }, purpose: 'ULS' } ], results: [],
} as unknown as StructuralModel );

/** The values along a member, and the support reactions, of the first result. */
function solved( input: StructuralModel ): { along: ( id: string, key: string ) => number[], support: ( id: string, key: string ) => number } {

	const { results, warnings } = analyse( input );
	expect( warnings ).toEqual( [] );
	const [ result ] = results;
	return {
		along: ( id, key ) => result!.reactions.find( ( reaction ) => reaction.on === id && reaction.at.length && reaction.values[ 0 ]![ key ] !== undefined )!.values.map( ( values ) => values[ key ]! ),
		support: ( id, key ) => result!.reactions.find( ( reaction ) => reaction.on === id && ! reaction.at.length )?.values[ 0 ]![ key ] ?? 0,
	};

}

describe( 'the analysis', () => {

	const q = - 10000, L = 6;

	it( 'gives the moment, the shear and the deflection of a simply supported beam', () => {

		const { along, support } = solved( model( [ node( 'A', [ 0, 0, 0 ], PINNED ), node( 'B', [ L, 0, 0 ], ROLLER ) ], [ member( 'AB', [ 0, 0, 0 ], [ L, 0, 0 ] ) ], [ load( 'AB', 'line', { LinearForceZ: q } ) ] ) );
		expect( along( 'AB', 'MomentY' )[ 4 ] ).toBeCloseTo( - q * L * L / 8, 3 );
		expect( along( 'AB', 'ForceZ' )[ 0 ] ).toBeCloseTo( q * L / 2, 3 );
		expect( along( 'AB', 'DisplacementZ' )[ 4 ] ).toBeCloseTo( 5 * q * L ** 4 / ( 384 * E * SECTION.iy ), 9 );
		expect( support( 'A', 'ForceZ' ) ).toBeCloseTo( - q * L / 2, 3 );

	} );

	it( 'gives the moments of a fixed beam', () => {

		const { along, support } = solved( model( [ node( 'A', [ 0, 0, 0 ], FIXED ), node( 'B', [ L, 0, 0 ], FIXED ) ], [ member( 'AB', [ 0, 0, 0 ], [ L, 0, 0 ] ) ], [ load( 'AB', 'line', { LinearForceZ: q } ) ] ) );
		const moments = along( 'AB', 'MomentY' );
		expect( moments[ 0 ] ).toBeCloseTo( q * L * L / 12, 3 );
		expect( moments[ 4 ] ).toBeCloseTo( - q * L * L / 24, 3 );
		expect( along( 'AB', 'DisplacementZ' )[ 4 ] ).toBeCloseTo( q * L ** 4 / ( 384 * E * SECTION.iy ), 9 );
		expect( support( 'A', 'MomentY' ) ).toBeCloseTo( q * L * L / 12, 3 );

	} );

	it( 'frees the moment at a hinge: a propped cantilever', () => {

		// fixed at A, the member is hinged where it meets the roller at B
		const { along, support } = solved( model( [ node( 'A', [ 0, 0, 0 ], FIXED ), node( 'B', [ L, 0, 0 ], ROLLER ) ], [ member( 'AB', [ 0, 0, 0 ], [ L, 0, 0 ], [ false, true ] ) ], [ load( 'AB', 'line', { LinearForceZ: q } ) ] ) );
		expect( along( 'AB', 'MomentY' )[ 0 ] ).toBeCloseTo( q * L * L / 8, 3 );
		expect( along( 'AB', 'MomentY' )[ 8 ] ).toBeCloseTo( 0, 3 );
		expect( support( 'B', 'ForceZ' ) ).toBeCloseTo( - 3 * q * L / 8, 3 );

	} );

	it( 'keeps a portal frame in equilibrium under a side load, and adds the self weight', () => {

		const input = model(
			[ node( 'A', [ 0, 0, 0 ], FIXED ), node( 'B', [ 0, 0, 4 ] ), node( 'C', [ L, 0, 4 ] ), node( 'D', [ L, 0, 0 ], FIXED ) ],
			[ member( 'AB', [ 0, 0, 0 ], [ 0, 0, 4 ] ), member( 'BC', [ 0, 0, 4 ], [ L, 0, 4 ] ), member( 'CD', [ L, 0, 4 ], [ L, 0, 0 ] ) ],
			[ load( 'B', 'point', { ForceX: 8000 } ), load( 'BC', 'line', { LinearForceZ: q } ) ],
			[ 0, 0, - 1 ],
		);
		const { support } = solved( input );
		const weight = SECTION.area * MATERIAL.weight * ( 4 + L + 4 );
		expect( support( 'A', 'ForceX' ) + support( 'D', 'ForceX' ) ).toBeCloseTo( - 8000, 3 );
		expect( support( 'A', 'ForceZ' ) + support( 'D', 'ForceZ' ) ).toBeCloseTo( - q * L + weight, 3 );
		// the moment about A: the side load, the beam load, the weight and the reactions at D
		const about = support( 'A', 'MomentY' ) + support( 'D', 'MomentY' ) - support( 'D', 'ForceZ' ) * L + 8000 * 4 - q * L * L / 2 + SECTION.area * MATERIAL.weight * ( L * L / 2 + 4 * L );
		expect( about ).toBeCloseTo( 0, 2 );

	} );

	it( 'gives an area load to the members around it, with its whole force', () => {

		const corners: Vec3[] = [[ 0, 0, 0 ], [ L, 0, 0 ], [ L, 4, 0 ], [ 0, 4, 0 ]];
		const nodes = corners.map( ( at, i ) => node( `N${ i }`, at, PINNED ) );
		const members = corners.map( ( at, i ) => member( `M${ i }`, at, corners[ ( i + 1 ) % 4 ]! ) );
		const slab = { ...member( 'S', [ 0, 0, 0 ], [ 0, 0, 0 ] ), kind: 'surface', points: corners, size: L * 4, sectionProperties: null } as StructuralMember;
		const { support } = solved( model( nodes, [ ...members, slab ], [ load( 'S', 'area', { PlanarForceZ: - 2000 } ) ] ) );
		expect( nodes.reduce( ( sum, item ) => sum + support( item.id, 'ForceZ' ), 0 ) ).toBeCloseTo( 2000 * L * 4, 1 );

	} );

	it( 'tells what it leaves out, and when the model can move', () => {

		const loose = model( [ node( 'A', [ 0, 0, 0 ], PINNED ), node( 'B', [ L, 0, 0 ] ) ], [ member( 'AB', [ 0, 0, 0 ], [ L, 0, 0 ] ), { ...member( 'X', [ 0, 0, 0 ], [ L, 0, 0 ] ), sectionProperties: null } ], [ load( 'AB', 'line', { LinearForceZ: q } ) ] );
		const { results, warnings } = analyse( loose );
		expect( results ).toEqual( [] );
		expect( warnings ).toEqual( [ 'X: no profile that the analysis knows. It is not in the analysis.', expect.stringMatching( /^The model can move freely at B/ ) ] );

	} );

	it( 'adds the cases of a combination, and makes an envelope', () => {

		const input = model( [ node( 'A', [ 0, 0, 0 ], PINNED ), node( 'B', [ L, 0, 0 ], ROLLER ) ], [ member( 'AB', [ 0, 0, 0 ], [ L, 0, 0 ] ) ], [ load( 'AB', 'line', { LinearForceZ: q } ) ] );
		const { results } = analyse( input );
		const [ g, c ] = results;
		expect( c!.for ).toBe( 'C' );
		const moment = ( result: typeof g ): number => result!.reactions.find( ( reaction ) => reaction.on === 'AB' && reaction.kind === 'force' )!.values[ 4 ]!.MomentY!;
		expect( moment( c ) ).toBeCloseTo( 1.35 * moment( g ), 3 );
		const [ max, min ] = envelope( [ g!, c! ], 'E' );
		expect( moment( max ) ).toBeCloseTo( moment( c ), 3 );
		expect( moment( min ) ).toBeCloseTo( moment( g ), 3 );
		expect( max.reactions.find( ( reaction ) => reaction.on === 'AB' && reaction.kind === 'force' )!.from![ 4 ]!.MomentY ).toBe( 'C' );

	} );

} );

describe( 'the results in the file', () => {

	it( 'writes the results of the analysis in place of the old ones, and reads them back', async () => {

		const ifc = await openIfc( new Uint8Array( await readFile( new URL( '../../apps/files/ifc/portal_frame.ifc', import.meta.url ) ) ), 'model.ifc' );
		const [ before ] = readStructural( ifc );
		const { results } = analyse( before! );
		writeResults( ifc, before!.id, results );
		const again = await openIfc( new TextEncoder().encode( ifc.toString() ), 'model.ifc' );
		const [ after ] = readStructural( again );
		expect( after!.results.map( ( result ) => result.for ) ).toEqual( results.map( ( result ) => result.for ) );
		const beam = after!.members.find( ( item ) => item.name === 'B1' )!;
		const dead = after!.cases.find( ( item ) => item.name === 'Dead' )!.id;
		const read = after!.results.find( ( result ) => result.for === dead )!.reactions.find( ( reaction ) => reaction.on === beam.id && reaction.kind === 'force' )!;
		const made = results.find( ( result ) => result.for === dead )!.reactions.find( ( reaction ) => reaction.on === beam.id && reaction.kind === 'force' )!;
		expect( read.at ).toEqual( made.at.map( ( at ) => expect.closeTo( at, 5 ) ) );
		expect( read.values[ 4 ]!.MomentY ).toBeCloseTo( made.values[ 4 ]!.MomentY!, 1 );
		// the old results are gone: one result group for each case and combination
		expect( again.byType( 'IfcStructuralResultGroup' ).filter( ( group ) => group.get( 'ResultForLoadGroup' ) ).length ).toBe( results.length );

	} );

} );

describe( 'the checks and the report', () => {

	const q = - 10000, L = 6;
	const beam = (): StructuralModel => model( [ node( 'A', [ 0, 0, 0 ], PINNED ), node( 'B', [ L, 0, 0 ], ROLLER ) ], [ member( 'AB', [ 0, 0, 0 ], [ L, 0, 0 ] ) ], [ load( 'AB', 'line', { LinearForceZ: q } ) ] );

	it( 'checks the utilisation and the deflection of a beam', () => {

		const input = beam();
		input.combinations.push( { id: 'S', name: 'S', factors: { G: 1 }, purpose: 'SLS' } );
		const [ check ] = checkMembers( input, analyse( input ).results );
		// ULS: 1.35 × qL²/8 over Wpl fy; SLS: L over 5qL⁴/384EI
		expect( check!.role ).toBe( 'beam' );
		expect( check!.momentY ).toBeCloseTo( 1.35 * 10000 * L * L / 8, 0 );
		expect( check!.utilisation ).toBeCloseTo( 1.35 * 10000 * L * L / 8 / ( SECTION.plasticY * 355e6 ), 4 );
		expect( check!.ratio ).toBeCloseTo( L / ( 5 * 10000 * L ** 4 / ( 384 * E * SECTION.iy ) ), 0 );
		expect( check!.status ).toBe( check!.ratio! < 250 ? 'deflection' : 'ok' );

	} );

	it( 'gives the take-off, the reactions and a report', () => {

		const input = beam();
		const { results } = analyse( input );
		expect( takeOff( input ) ).toEqual( [ { section: 'IPE300', material: 'S355', count: 1, length: L, mass: expect.closeTo( SECTION.area * L * 7850, 6 ), paint: expect.closeTo( SECTION.perimeter * L, 6 ) } ] );
		const reactions = reactionSchedule( input, results );
		expect( reactions.map( ( row ) => row.cases.G!.ForceZ ) ).toEqual( [ expect.closeTo( 30000, 3 ), expect.closeTo( 30000, 3 ) ] );
		expect( reactions[ 0 ]!.max.ULS!.ForceZ ).toBeCloseTo( 1.35 * 30000, 3 );
		const html = structuralReport( input, results, { project: 'Test beam', date: '2026-12-12', warnings: [ 'Nothing.' ] } );
		expect( html ).toMatch( /^<!DOCTYPE html>/ );
		expect( html ).toContain( '<h1>Test beam</h1>' );
		expect( html ).toContain( '<li>Nothing.</li>' );
		expect( html ).toContain( '40.5' );

	} );

	it( 'gives the load takedown of the office building', async () => {

		const [ office ] = readStructural( await openIfc( new Uint8Array( await readFile( new URL( '../../apps/files/ifc/office_frame.ifc', import.meta.url ) ) ), 'model.ifc' ) );
		const { results } = analyse( office! );
		const g2 = results.find( ( result ) => result.for === office!.cases.find( ( item ) => item.name.startsWith( 'G2' ) )!.id )!;
		const rows = loadTakedown( office!, g2 );
		expect( rows ).toHaveLength( 12 );
		expect( Object.keys( rows[ 0 ]!.levels ).sort( ( a, b ) => Number( a ) - Number( b ) ) ).toEqual( [ '3.500', '7.000', '10.500' ] );
		// the bottom of the columns carries the load of the slabs: the braces of the end walls take some percent
		expect( - rows.reduce( ( sum, row ) => sum + row.levels[ '3.500' ]!, 0 ) / ( ( 6500 * 2 + 6000 ) * 270 ) ).toBeCloseTo( 1, 1 );
		const checks = checkMembers( office!, results );
		expect( checks.filter( ( item ) => item.utilisation !== null ) ).toHaveLength( checks.length );
		expect( Math.max( ...checks.map( ( item ) => item.utilisation! ) ) ).toBeLessThan( 1 );

	} );

} );
