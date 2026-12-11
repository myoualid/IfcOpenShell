// This file was generated with the assistance of an AI coding tool.
// tag::example
import { attachUndo, createContext, createEngine, isolate, loadModel, selectByClass, setColor, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );                         // each change is now one undo step

await loadModel( context, '/model.ifc' );
await selectByClass( context, 'IfcWall' );     // select all walls
await setColor( context, '#d04040' );          // colour the selection
await isolate( context );                      // hide all other elements
undo( context );                               // show them again

console.log( context.selection.length, 'walls are selected' );
// end::example

import { check } from '../check.js';

check( context.selection.length === 2, 'the two walls are selected' );
check( Object.values( context.objects ).every( ( entry ) => entry.base === 'shown' && entry.except.length === 0 ), 'undo shows all elements again' );
