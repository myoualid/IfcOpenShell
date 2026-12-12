// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, isDirty, loadModel, openContext, readContextData, saveContextZip, setColor, selectByClass } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );
await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );
console.log( isDirty( context ) );                         // true: there are changes after the last save

const { file, warnings } = await saveContextZip( context );   // the zip as a File, with no dialog
console.log( file.name, warnings );                        // a warning tells what the save could not write

await openContext( context, file );                        // the same models, colours and selection
console.log( isDirty( context ) );                         // false

const data = await readContextData( file );                 // the data of the zip, and no model opens
console.log( data.federation.models.length );               // 1
// end::example

import { check } from '../check.js';

check( ! isDirty( context ), 'an open is not a change' );
check( context.models.length === 1 && context.selection.length === 2, 'the zip gives the model and the selection again' );
