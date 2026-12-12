// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, isDirty, markSaved, same, subscribe, update } from '@aeco-dev/bonsaiweb';

const context = createContext();

// subscribe calls the function when the value that the selector gives changes
const names: string[] = [];
const stop = subscribe( context, ( data ) => data.federation.name, ( name ) => names.push( name ) );

// update changes the data in one call
update( context, ( draft ) => {

	draft.federation.name = 'Site A';

} );
console.log( names );                                  // [ 'Site A' ]
console.log( isDirty( context ) );                     // true: there are changes after the last save
markSaved( context );                                  // a page that opens a start model marks it saved
console.log( isDirty( context ) );                     // false

// a selector can give an array: same compares it item by item
console.log( same( [ 'a', 'b' ], [ 'a', 'b' ] ) );     // true

stop();   // stop watching
// end::example

import { check } from '../check.js';

check( same( names, [ 'Site A' ] ), 'subscribe sees the change' );
check( ! isDirty( context ), 'markSaved makes the context clean' );
