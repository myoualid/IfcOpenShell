// This file was generated with the assistance of an AI coding tool.
// tag::example
import { addModel, createContext, createEngine, destroyEngine, exportModel, fetchFile, loadIfc, loadView, whenSettled } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

// loadModel does these steps. Do them yourself to show the progress, or to load before a context takes the model
const file = await fetchFile( '/model.ifc' );
const loaded = await loadIfc( engine, file, { onProgress: ( ratio ) => console.log( Math.round( ratio * 100 ), '%' ) } );
const modelId = addModel( context, loaded );

// an .ifcview draws at once: it has the geometry
const view = await exportModel( context, modelId, 'view' );
addModel( context, await loadView( engine, view ) );

await whenSettled( engine );   // the viewer has drawn all
console.log( context.models.length, 'models' );
destroyEngine( engine );       // remove the viewer from the page
// end::example

import { check } from '../check.js';

check( context.models.length === 2, 'the .ifc and its .ifcview are two models' );
check( ! engine.alive, 'the engine is destroyed' );
