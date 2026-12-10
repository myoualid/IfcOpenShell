// This file was generated with the assistance of an AI coding tool.
// tag::example
import { bonsaiError, createContext, createEngine, defineOperation, ERROR_CODES, isBonsaiError, needsEngine, needsViewer, runOperation, update } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

// an operation: a function with a label, and a test that tells if it can run now
const renameFederation = defineOperation( {
	id: 'renameFederation',
	label: 'Rename Federation',             // the button text, and the name of the undo step
	undoable: true,
	available: needsEngine,                 // true, or the reason; needsViewer also needs the viewer
	run: ( context: Context, name: string ) => {

		if ( ! name ) throw bonsaiError( 'INVALID_ARGUMENT', 'give a name' );
		update( context, ( draft ) => {

			draft.federation.name = name;

		} );

	},
} );

// with no engine, the operation cannot run
const empty = createContext();
try {

	await runOperation( empty, renameFederation, 'Site A' );

} catch ( error ) {

	if ( isBonsaiError( error ) ) console.log( error.code, error.message );   // NOT_ALLOWED the context has no engine

}

// a headless engine is sufficient
const context = createContext( await createEngine( null ) );
await runOperation( context, renameFederation, 'Site A' );
console.log( context.federation.name );   // Site A
console.log( needsViewer( context ) );    // the viewer is not ready
console.log( ERROR_CODES );               // the codes of a BonsaiError
// end::example

import { check } from '../check.js';

check( context.federation.name === 'Site A', 'the operation runs with an engine' );
const refused = await runOperation( empty, renameFederation, 'Site A' ).then( () => null, ( error: unknown ) => error );
check( isBonsaiError( refused ) && refused.code === 'NOT_ALLOWED', 'the operation is refused with no engine' );
