// This file was generated with the assistance of an AI coding tool.
// tag::example
import { CLASH_COLOR_A, CLASH_COLOR_B, CLASH_STATUSES, addClashRule, attachUndo, clash, clashData, clashKey, clashPointInViewer, createContext, createEngine, editClash, editClashes, editClashRule, findClash, loadModel, mergeRun, removeClashRule, runClash, saveClashViewpoint, setClashStatus, showClash, smartGroups, toIfcClashJson, toIfcClashSets, undo, undoHistory } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

// a clash set: the walls against each other, where they touch or go into each other
const id = addClashRule( context, { name: 'Walls', mode: 'collision', a: { models: [], classes: 'IfcWall' }, b: null } );
editClashRule( context, id, { allowTouching: false } );
console.log( await runClash( context, id ) );                 // the number of clashes, found in the worker

const clashes = clashData( context ).runs[ id ]!.clashes;
const keys = clashes.map( clashKey );                          // `guidA-guidB`: the same pair has the same key in each run
console.log( smartGroups( clashes ), CLASH_STATUSES );         // the group of each clash; the statuses in their order
if ( keys[ 0 ] ) {

	// the two elements in CLASH_COLOR_A and CLASH_COLOR_B, and the camera on them
	await showClash( context, id, keys[ 0 ] );
	console.log( CLASH_COLOR_A, CLASH_COLOR_B, clashPointInViewer( context, clashes[ 0 ]!.p1 ) );
	setClashStatus( context, id, keys[ 0 ], 'active' );
	editClash( context, id, keys[ 0 ], { assignee: 'Structure', comment: 'Cut the wall back' } );
	saveClashViewpoint( context, id, [ keys[ 0 ] ] );          // showClash uses this camera next time
	console.log( findClash( context, id, keys[ 0 ] )?.status ); // 'active'

}

editClashes( context, id, keys, { status: 'reviewed' } );      // many clashes in one undo step
console.log( undoHistory( context ).undos );                   // the labels of the steps, oldest first
undo( context );

// a run that finds none of them again: each clash becomes resolved
console.log( mergeRun( [], clashes, new Date().toISOString() ).map( ( item ) => item.status ) );
console.log( toIfcClashSets( context ).length, toIfcClashJson( context ).length );   // the IfcClash format
console.log( context.plugins[ clash.id ] );                     // what a save writes
removeClashRule( context, id );
// end::example

import { check } from '../check.js';

check( clashData( context ).rules.length === 0, 'the clash set is gone' );
check( mergeRun( [], clashes, '2026-12-12T00:00:00Z' ).every( ( item ) => item.status === 'resolved' ), 'a clash that a run does not find is resolved' );
