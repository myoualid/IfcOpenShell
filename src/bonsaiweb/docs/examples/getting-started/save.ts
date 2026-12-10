// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, downloadStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

document.getElementById( 'save' )!.addEventListener( 'click', () => void writeContext( context, downloadStorage() ) );
// end::example

import { on } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

const saved = new Promise( ( resolve ) => on( context, 'contextSaved', resolve ) );
document.getElementById( 'save' )!.click();
check( await saved, 'the click saves the context' );
