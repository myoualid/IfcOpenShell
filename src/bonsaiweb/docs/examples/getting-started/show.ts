// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

// the viewer fills this element; the assets are in public/bonsai/
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await loadModel( context, '/model.ifc' );
// end::example

import { check } from '../check.js';

check( context.models.length === 1, 'one model is open' );
check( document.querySelector( '#viewer canvas' ), 'the viewer draws in a canvas' );
