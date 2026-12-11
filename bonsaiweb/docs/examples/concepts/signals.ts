// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, loadModel, on } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

// a signal tells that something occurred; on returns a function that stops it
const drawn: string[] = [];
const stop = on( context, 'modelLoaded', ( { modelId } ) => drawn.push( modelId ) );

await loadModel( context, '/model.ifc' );
console.log( drawn );   // the id of the model
stop();
// end::example

import { check } from '../check.js';

check( drawn.length === 1 && drawn[ 0 ] === context.models[ 0 ]!.id, 'the signal gives the id of the model' );
