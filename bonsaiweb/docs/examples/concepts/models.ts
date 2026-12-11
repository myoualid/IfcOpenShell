// This file was generated with the assistance of an AI coding tool.
// tag::example
import {
	addGroup, clearContext, createContext, createEngine, describeContext, exportModel, listModels, loadModel, newModel,
	removeGroup, removeModel, renameModel, setGeoreference, setGroupHidden, setModelGroup, setModelHidden, setModelTransform, setUnits,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

const { modelIds } = await loadModel( context, '/model.ifc' );   // also .ifcview, .ifcfed and .zip
const modelId = modelIds[ 0 ]!;
const empty = await newModel( context );                          // an empty IFC model

renameModel( context, modelId, 'Architecture' );
await setModelTransform( context, modelId, { a: [ 0, 0, 0 ], b: [ 10, 0, 0 ] } );   // move it 10 m along X; null puts it back
await setModelHidden( context, empty.modelId );                   // hide it; false shows it again

// groups of models
const group = addGroup( context, 'Building A' );
setModelGroup( context, modelId, group );
await setGroupHidden( context, group, true );                     // hide all models of the group

// the federation
await setUnits( context, { name: 'METRE', prefix: 'MILLI' } );                // the length unit
await setGeoreference( context, { xyz: [ 1000, 2000, 0 ], rzDeg: 30 } );      // the false origin, and its turn about Z

console.log( listModels( context ) );              // name, visible, live, edited of each model
console.log( await describeContext( context ) );   // the context as plain data

const ifc = await exportModel( context, modelId, 'ifc' );   // a File, with each edit; also 'view' and 'zip'
console.log( ifc.name, ifc.size );

removeGroup( context, group );
await removeModel( context, empty.modelId );
clearContext( context );                           // remove all models
// end::example

import { check } from '../check.js';

check( ifc.size > 0 && ifc.name.endsWith( '.ifc' ), 'the export gives an .ifc file' );
check( context.models.length === 0, 'clearContext removes all models' );
