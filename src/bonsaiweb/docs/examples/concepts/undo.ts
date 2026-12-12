// This file was generated with the assistance of an AI coding tool.
// tag::example
import { addUndo, attachUndo, clearUndo, createContext, redo, step, undo, undoHistory, update } from '@aeco-dev/bonsaiweb';

const context = createContext();
const detach = attachUndo( context, { limit: 100 } );   // each change of the context is one undo step

const rename = ( name: string ) => update( context, ( draft ) => {

	draft.federation.name = name;

} );

rename( 'A' );
undo( context );   // the old name
redo( context );   // A

// a step makes one undo step of all its changes
await step( context, 'Rename twice', () => {

	rename( 'B' );
	rename( 'C' );

} );
undo( context );   // A
const { redos } = undoHistory( context );   // the labels of the steps: redos is [ 'Rename twice' ]

// a change that is not in the context: in a step, give its undo and redo
let count = 0;
await step( context, 'Count', () => {

	count += 1;
	addUndo( context, { undo: () => void ( count -= 1 ), redo: () => void ( count += 1 ) } );

} );
undo( context );   // count is 0

clearUndo( context );   // remove the history, as an open does
detach();               // stop the undo
// end::example

import { check } from '../check.js';

check( context.federation.name === 'A', 'undo reverts the step as one' );
check( redos.length === 1 && redos[ 0 ] === 'Rename twice', 'undoHistory gives the labels' );
check( count === 0, 'undo calls the undo of addUndo' );
check( context.undo.undo === 0 && context.undo.redo === 0, 'clearUndo removes the history' );
