// This file was generated with the assistance of an AI coding tool.
// tag::example
import { readFile } from 'node:fs/promises';
import { createContext, createEngine, describeContext, loadModel } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( null );
const context = createContext( engine );

const bytes = await readFile( 'model.ifc' );
await loadModel( context, new File( [ bytes ], 'model.ifc' ) );
console.log( await describeContext( context ) );
// end::example

import { fitAll, isBonsaiError } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

check( context.models[ 0 ]?.live, 'the model is open as a live file' );
const refused = await Promise.resolve().then( () => fitAll( context ) ).then( () => null, ( error: unknown ) => error );
check( isBonsaiError( refused ) && refused.code === 'NOT_ALLOWED', 'fitAll needs the viewer' );
