// This file was generated with the assistance of an AI coding tool.
//
// The structural analysis model: the read of the portal frame of ifc2ca
// (nodes, members, supports, cases, combination, loads, results), the read of
// the two examples of scripts/structural-examples.py (building elements, self
// weight, combinations, the support reactions against the loads), and each
// edit, read back after a write and a new open of the file.

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { openIfc } from '../../src/ifc/layer.js';
import { addLoad, addLoadCase, addLoadCombination, editLoad, editLoadCase, readStructural, removeLoad, removeLoadCase, removeLoadCombination, setSupport } from '../../src/ifc/structural.js';
import { combinationsEN1990 } from '../../src/structural/combinations.js';
import type { File } from '@aeco-dev/ifcopenshell';
import type { StructuralModel } from '../../src/structural/types.js';

const PORTAL = new URL( '../../apps/files/ifc/portal_frame.ifc', import.meta.url );
const OFFICE = new URL( '../../apps/files/ifc/office_frame.ifc', import.meta.url );
const FOOTBRIDGE = new URL( '../../apps/files/ifc/footbridge.ifc', import.meta.url );
const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );

const open = async ( url: URL ): Promise<File> => openIfc( new Uint8Array( await readFile( url ) ), 'model.ifc' );
const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'model.ifc' );
const named = <T extends { name: string }>( items: T[], name: string ): T => items.find( ( item ) => item.name === name )!;

describe( 'reading a structural analysis model', () => {

	it( 'reads the portal frame', async () => {

		const [ model, ...more ] = readStructural( await open( PORTAL ) );
		expect( more ).toEqual( [] );
		expect( model!.name ).toBe( 'Portal frame' );
		expect( model!.type ).toBe( 'LOADING_3D' );
		expect( model!.units ).toEqual( { force: 'N', length: 'm' } );

		expect( model!.nodes.map( ( node ) => node.name ) ).toEqual( [ 'N1', 'N2', 'N3', 'N4' ] );
		expect( named( model!.nodes, 'N3' ).at ).toEqual( [ 6, 0, 4 ] );
		expect( named( model!.nodes, 'N1' ).support ).toEqual( { name: 'Fixed', fixity: [ true, true, true, true, true, true ] } );
		expect( named( model!.nodes, 'N2' ).support ).toBeNull();

		const beam = named( model!.members, 'B1' );
		expect( beam ).toMatchObject( { kind: 'curve', type: 'RIGID_JOINED_MEMBER', points: [[ 0, 0, 4 ], [ 6, 0, 4 ]], size: 6, section: 'IPE300' } );
		expect( beam.nodes.map( ( id ) => model!.nodes.find( ( node ) => node.id === id )!.name ) ).toEqual( [ 'N2', 'N3' ] );

		expect( model!.cases.map( ( item ) => [ item.name, item.type ] ) ).toEqual( [[ 'Dead', 'LOAD_CASE' ], [ 'Wind', 'LOAD_CASE' ]] );
		const dead = named( model!.cases, 'Dead' ).id;
		const wind = named( model!.cases, 'Wind' ).id;
		expect( model!.combinations ).toEqual( [ { id: expect.any( String ), name: 'ULS', factors: { [ dead ]: 1.35, [ wind ]: 1.5 }, purpose: 'ULS' } ] );

		const line = model!.loads.find( ( load ) => load.kind === 'line' )!;
		expect( line ).toMatchObject( { on: beam.id, cases: [ dead ], global: true, loadClass: 'IfcStructuralLoadLinearForce', values: { LinearForceZ: - 12000 } } );
		expect( model!.loads.find( ( load ) => load.kind === 'point' ) ).toMatchObject( { on: named( model!.nodes, 'N2' ).id, cases: [ wind ], values: { ForceX: 8000 } } );

		const result = model!.results.find( ( item ) => item.for === dead )!;
		const moments = result.reactions.find( ( reaction ) => reaction.kind === 'force' && reaction.on === beam.id )!;
		expect( moments.at ).toEqual( [ 0, 3, 6 ] );
		expect( moments.values.map( ( values ) => values.MomentY ) ).toEqual( [ - 36000, 18000, - 36000 ] );
		expect( result.reactions.find( ( reaction ) => reaction.kind === 'displacement' )!.values[ 1 ]!.DisplacementZ ).toBe( - 0.004 );

	} );

	it( 'gives no model for a file without one', async () => {

		expect( readStructural( await open( WINDOW_WALL ) ) ).toEqual( [] );

	} );

} );

// the sum of the vertical support reactions of a load case or a combination
function lift( model: StructuralModel, name: string ): number {

	const set = [ ...model.cases, ...model.combinations ].find( ( item ) => item.name === name )!;
	const supports = new Set( model.nodes.filter( ( node ) => node.support ).map( ( node ) => node.id ) );
	return model.results.filter( ( result ) => result.for === set.id ).flatMap( ( result ) => result.reactions )
		.filter( ( reaction ) => supports.has( reaction.on ) && reaction.kind === 'force' ).reduce( ( sum, reaction ) => sum + ( reaction.values[ 0 ]!.ForceZ ?? 0 ), 0 );

}

describe( 'reading the examples', () => {

	it( 'reads the office building: building elements, self weight, combinations and results', async () => {

		const [ model ] = readStructural( await open( OFFICE ) );
		expect( [ model!.nodes.length, model!.members.length, model!.cases.length, model!.combinations.length ] ).toEqual( [ 48, 102, 6, 8 ] );
		// each member stands for a building element: 36 columns, 51 beams, 12 braces, 3 slabs
		expect( model!.members.every( ( member ) => member.elements.length === 1 ) ).toBe( true );
		expect( model!.members.filter( ( member ) => member.kind === 'surface' ).map( ( member ) => member.size ) ).toEqual( [ 270, 270, 270 ] );
		expect( named( model!.cases, 'G1 Self weight' ).selfWeight ).toEqual( [ 0, 0, - 1 ] );
		expect( named( model!.members, 'C A1-1' ).axis ).toEqual( [ 1, 0, 0 ] );
		const uls = named( model!.combinations, 'ULS 1 Offices leading' );
		expect( Object.values( uls.factors ).sort() ).toEqual( [ 0.75, 0.9, 1.35, 1.35, 1.5 ] );
		// a result group for each case and combination
		expect( model!.results.length ).toBe( 14 );
		// the supports carry the slabs: 6.5 kN/m² on two floors and 6 kN/m² on the roof, 18 m by 15 m
		expect( lift( model!, 'G2 Slabs and finishes' ) ).toBeCloseTo( ( 6500 * 2 + 6000 ) * 270, - 1 );
		expect( lift( model!, 'ULS 1 Offices leading' ) ).toBeGreaterThan( lift( model!, 'SLS Characteristic' ) );

	} );

	it( 'reads the footbridge: an analysis model with no building elements, loads on half the span', async () => {

		const [ model ] = readStructural( await open( FOOTBRIDGE ) );
		expect( [ model!.nodes.length, model!.members.length, model!.cases.length, model!.combinations.length ] ).toEqual( [ 40, 114, 6, 8 ] );
		expect( model!.members.some( ( member ) => member.elements.length ) ).toBe( false );
		expect( model!.members.filter( ( member ) => member.type === 'PIN_JOINED_MEMBER' ).length ).toBe( 34 ); // the diagonals and the bracing
		// a crowd of 5 kN/m² on the deck of 30 m by 3 m, then on its west half
		expect( lift( model!, 'Q1 Crowd, full span' ) ).toBeCloseTo( 5000 * 90, - 1 );
		expect( lift( model!, 'Q2 Crowd, west half' ) ).toBeCloseTo( 5000 * 45, - 1 );
		expect( model!.loads.filter( ( load ) => load.cases.includes( named( model!.cases, 'Q2 Crowd, west half' ).id ) ).map( ( load ) => load.kind ) ).toEqual( [ 'area' ] );

	} );

} );

describe( 'editing a structural analysis model', () => {

	it( 'adds, edits and removes a load case and its loads', async () => {

		const file = await open( PORTAL );
		const [ model ] = readStructural( file );
		const beam = named( model!.members, 'B1' ).id;
		const node = named( model!.nodes, 'N3' ).id;

		const snow = addLoadCase( file, model!.id, { name: 'Snow', actionType: 'VARIABLE_Q', actionSource: 'SNOW_S' } );
		editLoadCase( file, snow, { name: 'Snow load' } );
		const line = addLoad( file, { caseId: snow, on: beam, values: { LinearForceZ: - 3000 } } );
		const point = addLoad( file, { caseId: snow, on: node, values: { ForceZ: - 1000 }, name: 'Gutter' } );
		editLoad( file, line, { LinearForceZ: - 4000 } );

		let [ read ] = readStructural( await again( file ) );
		expect( named( read!.cases, 'Snow load' ) ).toMatchObject( { type: 'LOAD_CASE', actionType: 'VARIABLE_Q', actionSource: 'SNOW_S' } );
		expect( read!.loads.find( ( load ) => load.id === line ) ).toMatchObject( { kind: 'line', on: beam, cases: [ snow ], values: { LinearForceZ: - 4000 } } );
		expect( read!.loads.find( ( load ) => load.id === point ) ).toMatchObject( { kind: 'point', name: 'Gutter', on: node, values: { ForceZ: - 1000 } } );

		removeLoad( file, point );
		expect( readStructural( file )[ 0 ]!.loads.some( ( load ) => load.id === point ) ).toBe( false );

		// a case in a combination: its factor goes with it
		const uls = model!.combinations[ 0 ]!.name;
		const dead = named( model!.cases, 'Dead' ).id;
		removeLoadCase( file, dead );
		removeLoadCase( file, snow );
		[ read ] = readStructural( await again( file ) );
		expect( read!.cases.map( ( item ) => item.name ) ).toEqual( [ 'Wind' ] );
		expect( Object.values( named( read!.combinations, uls ).factors ) ).toEqual( [ 1.5 ] );
		expect( read!.loads.map( ( load ) => load.kind ) ).toEqual( [ 'point' ] );

	} );

	it( 'sets, changes and removes the support of a node', async () => {

		const file = await open( PORTAL );
		const [ model ] = readStructural( file );
		const free = named( model!.nodes, 'N2' ).id;
		const fixed = named( model!.nodes, 'N1' ).id;

		setSupport( file, free, [ true, true, true, false, false, false ] );
		setSupport( file, fixed, [ true, true, true, false, 5000, false ] );
		let [ read ] = readStructural( await again( file ) );
		expect( read!.nodes.find( ( node ) => node.id === free )!.support ).toEqual( { name: 'Pinned', fixity: [ true, true, true, false, false, false ] } );
		expect( read!.nodes.find( ( node ) => node.id === fixed )!.support ).toEqual( { name: 'Support', fixity: [ true, true, true, false, 5000, false ] } );

		setSupport( file, fixed, null );
		[ read ] = readStructural( await again( file ) );
		expect( read!.nodes.find( ( node ) => node.id === fixed )!.support ).toBeNull();

	} );

	it( 'replaces the combinations with those of EN 1990', async () => {

		const file = await open( OFFICE );
		const [ model ] = readStructural( file );
		const plans = combinationsEN1990( model!.cases );
		const id = ( name: string ): string => model!.cases.find( ( item ) => item.name.startsWith( name ) )!.id;
		// 6.10 with each variable case leading, one case of each other source (two wind directions), 2 with the permanent cases favourable
		expect( plans.filter( ( plan ) => plan.purpose === 'ULS' ) ).toHaveLength( 8 );
		expect( plans.find( ( plan ) => plan.name === 'ULS 1: Q leading, S, WX' )!.factors ).toEqual( { [ id( 'G1' ) ]: 1.35, [ id( 'G2' ) ]: 1.35, [ id( 'Q' ) ]: 1.5, [ id( 'S' ) ]: 0.75, [ id( 'WX' ) ]: 0.9 } );
		expect( plans.filter( ( plan ) => plan.purpose === 'SLS' ).map( ( plan ) => plan.name.split( ':' )[ 0 ]!.replace( /^SLS \d+ /, '' ) ) ).toEqual( [ ...Array( 6 ).fill( 'characteristic' ), ...Array( 6 ).fill( 'frequent' ), 'quasi-permanent' ] );
		expect( plans.at( - 1 )!.factors ).toEqual( { [ id( 'G1' ) ]: 1, [ id( 'G2' ) ]: 1, [ id( 'Q' ) ]: 0.3 } );

		for ( const combination of model!.combinations ) removeLoadCombination( file, combination.id );
		for ( const plan of plans ) addLoadCombination( file, model!.id, plan );
		const [ read ] = readStructural( await again( file ) );
		expect( read!.combinations.map( ( { name, purpose, factors } ) => ( { name, purpose, factors } ) ) ).toEqual( plans );
		expect( read!.cases ).toHaveLength( 6 );
		expect( file.byType( 'IfcStructuralLoadGroup' ).filter( ( group ) => group.get( 'PredefinedType' ) === 'LOAD_COMBINATION' ) ).toHaveLength( plans.length );

	} );

	it( 'refuses an id of another kind', async () => {

		const file = await open( PORTAL );
		const [ model ] = readStructural( file );
		expect( () => addLoadCase( file, model!.nodes[ 0 ]!.id ) ).toThrow( /no IfcStructuralAnalysisModel/ );

	} );

} );
