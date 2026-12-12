// This file was generated with the assistance of an AI coding tool.
// tag::example
import { autosave, createContext, createEngine, loadModel, on, opfsStorage, recoveryCopies } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

// the unsaved work of earlier visits, newest first
const copies = await recoveryCopies();
for ( const copy of copies ) console.log( copy.savedAt.toLocaleString(), copy.models.join( ', ' ) );

// open the last one, or start a session with its own copy
const last = copies[ 0 ];
const copy = last && await last.storage.read();
if ( copy ) await loadModel( context, copy );
const recovery = copy ? last.storage : opfsStorage( `autosave-${ Date.now() }` );

autosave( context, recovery, { delay: 1000 } );                 // a copy 1 s after each change
on( context, 'contextSaved', () => void recovery.clear() );    // a real save removes the copy
// end::example

import { check } from '../check.js';

await loadModel( context, '/model.ifc' );
await new Promise( ( resolve ) => setTimeout( resolve, 3000 ) );
check( await recovery.read(), 'autosave writes a copy' );
await recovery.clear();
