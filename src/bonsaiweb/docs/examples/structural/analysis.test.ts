// This file was generated with the assistance of an AI coding tool.
// tag::example
import { readFile } from 'node:fs/promises';
import { runFrame3dd } from '@aeco-dev/frame3dd-wasm';
import { expect, it } from 'vitest';
import {
	addLoadCombination, analyse, analyseFrame3dd, analysisFrame, checkMembers, combinationsEN1990, combineResults, envelope, loadTakedown, memberAxes, openIfc, reactionSchedule, readStructural,
	removeLoadCombination, structuralReport, takeOff, writeResults,
} from '@aeco-dev/bonsaiweb';

// the office building: 102 members, 6 load cases, 8 combinations
const bytes = await readFile( new URL( '../../../apps/files/ifc/office_frame.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'office_frame.ifc' );

it( 'analyses the frame, and makes the envelope of the ULS combinations', async () => {

	const [ model ] = await readStructural( ifc );
	const { results, warnings } = await analyse( model! );   // a result for each load case and combination
	expect( warnings ).toEqual( [] );
	const uls = model!.combinations.filter( ( item ) => item.purpose === 'ULS' ).map( ( item ) => item.id );
	const [ max, min ] = await envelope( results.filter( ( result ) => uls.includes( result.for ) ), 'envelope:ULS' );
	expect( max.reactions.length ).toBe( min.reactions.length );
	// the local z axis of a beam is up
	expect( memberAxes( model!.members.find( ( member ) => member.name.startsWith( 'BX' ) )! ).z ).toEqual( [ 0, 0, 1 ] );
	// the results go into the file, in place of the results that it has
	await writeResults( ifc, model!.id, results );

} );

it( 'checks the members, and makes the schedules and the report', async () => {

	const [ model ] = await readStructural( ifc );
	const { results } = await analyse( model! );
	const checks = await checkMembers( model!, results, { deflection: 250, drift: 300 } );
	expect( checks.filter( ( check ) => check.status !== 'ok' ) ).toEqual( [] );
	expect( ( await takeOff( model! ) ).map( ( row ) => row.section ) ).toContain( 'HEB300' );
	expect( await reactionSchedule( model!, results ) ).toHaveLength( 12 );
	expect( await loadTakedown( model!, results[ 0 ]! ) ).toHaveLength( 12 );
	const html = await structuralReport( model!, results, { project: 'Office building' } );
	expect( html ).toContain( 'Load takedown' );

} );

it( 'analyses the frame with Frame3DD', async () => {

	const [ model ] = await readStructural( ifc );
	const { results, warnings } = await analyseFrame3dd( model!, runFrame3dd );   // the library @aeco-dev/frame3dd-wasm runs Frame3DD
	expect( warnings ).toEqual( [] );
	expect( results ).toHaveLength( model!.cases.length + model!.combinations.length );

} );

it( 'gives the frame that a solver solves', async () => {

	const [ model ] = await readStructural( ifc );
	const frame = await analysisFrame( model! );   // the elements, and the loads of each case on them
	expect( frame.cases ).toHaveLength( model!.cases.length );
	// a solver solves the cases; combineResults adds the combinations
	const { results } = await analyse( model! );
	const cases = results.filter( ( result ) => frame.cases.some( ( item ) => item.id === result.for ) );
	expect( await combineResults( model!, cases ) ).toHaveLength( results.length );

} );

it( 'puts the combinations of EN 1990 in place of the combinations', async () => {

	const [ model ] = await readStructural( ifc );
	for ( const combination of model!.combinations ) await removeLoadCombination( ifc, combination.id );
	for ( const plan of await combinationsEN1990( model!.cases ) ) await addLoadCombination( ifc, model!.id, plan );
	const [ read ] = await readStructural( ifc );
	expect( read!.combinations ).toHaveLength( 21 );

} );
// end::example
