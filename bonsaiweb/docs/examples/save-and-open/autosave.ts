// This file was generated with the assistance of an AI coding tool.
// tag::example
import { autosave, createContext, createEngine, loadModel, on, opfsStorage } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
const recovery = opfsStorage();

const copy = await recovery.read();
if ( copy && confirm( 'Open the unsaved work?' ) ) await loadModel( context, copy );

autosave( context, recovery, { delay: 1000 } );                 // a copy 1 s after each change
on( context, 'contextSaved', () => void recovery.clear() );    // a real save removes the copy
// end::example

import { check } from '../check.js';

await loadModel( context, '/model.ifc' );
await new Promise( ( resolve ) => setTimeout( resolve, 3000 ) );
check( await recovery.read(), 'autosave writes a copy' );
await recovery.clear();
