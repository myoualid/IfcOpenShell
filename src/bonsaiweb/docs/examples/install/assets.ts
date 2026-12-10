// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createEngine } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
// end::example

import { check } from '../check.js';

check( engine.viewer, 'the engine has a viewer' );
