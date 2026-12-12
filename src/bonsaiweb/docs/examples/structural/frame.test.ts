// This file was generated with the assistance of an AI coding tool.
// tag::example
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { addLoad, addLoadCase, editLoad, editLoadCase, openIfc, readStructural, removeLoad, removeLoadCase, setSupport } from '@aeco-dev/bonsaiweb';
import type { StructuralModel } from '@aeco-dev/bonsaiweb';

// a portal frame: two columns, a beam, two fixed supports, two load cases, results
const bytes = await readFile( new URL( '../../../apps/files/ifc/portal_frame.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'portal_frame.ifc' );
const model = async (): Promise<StructuralModel> => ( await readStructural( ifc ) )[ 0 ]!;

it( 'reads the frame', async () => {

	const { nodes, members, cases, combinations, results, units } = await model();
	expect( members.map( ( member ) => `${ member.name } ${ member.section } ${ member.size } m` ) ).toEqual( [ 'C1 IPE300 4 m', 'B1 IPE300 6 m', 'C2 IPE300 4 m' ] );
	expect( nodes.filter( ( node ) => node.support ).map( ( node ) => node.name ) ).toEqual( [ 'N1', 'N4' ] );
	expect( cases.map( ( item ) => item.name ) ).toEqual( [ 'Dead', 'Wind' ] );
	expect( Object.values( combinations[ 0 ]!.factors ) ).toEqual( [ 1.35, 1.5 ] );   // ULS = 1.35 Dead + 1.5 Wind
	// the bending moment along the beam under the dead load, in N·m
	const dead = results.find( ( result ) => result.for === cases[ 0 ]!.id )!;
	const beam = members[ 1 ]!.id;
	const moment = dead.reactions.find( ( reaction ) => reaction.on === beam && reaction.kind === 'force' )!;
	expect( moment.values.map( ( values ) => values.MomentY ) ).toEqual( [ - 36000, 18000, - 36000 ] );
	expect( units ).toEqual( { force: 'N', length: 'm' } );

} );

it( 'edits the load cases, the loads and the supports', async () => {

	const { id, members, nodes } = await model();
	const snow = await addLoadCase( ifc, id, { name: 'Snow', actionType: 'VARIABLE_Q', actionSource: 'SNOW_S' } );
	await editLoadCase( ifc, snow, { name: 'Snow on the roof' } );
	const load = await addLoad( ifc, { caseId: snow, on: members[ 1 ]!.id, values: { LinearForceZ: - 4000 } } );   // N/m on the beam
	await editLoad( ifc, load, { LinearForceZ: - 5000 } );
	await setSupport( ifc, nodes[ 0 ]!.id, [ true, true, true, false, false, false ] );   // the column foot is pinned

	const edited = await model();
	expect( edited.loads.find( ( item ) => item.id === load )!.values ).toEqual( { LinearForceZ: - 5000 } );
	expect( edited.nodes[ 0 ]!.support!.name ).toBe( 'Pinned' );

	await removeLoad( ifc, load );
	await removeLoadCase( ifc, snow );
	expect( ( await model() ).cases.map( ( item ) => item.name ) ).toEqual( [ 'Dead', 'Wind' ] );

} );
// end::example
