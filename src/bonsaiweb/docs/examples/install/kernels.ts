// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

// OpenCASCADE makes the geometry of each element
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/', kernels: [ 'opencascade' ] } );
await loadModel( createContext( engine ), '/model.ifc' );
// end::example

import { whenSettled } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

await whenSettled( engine );
check( engine.alive, 'the model opens with OpenCASCADE' );
