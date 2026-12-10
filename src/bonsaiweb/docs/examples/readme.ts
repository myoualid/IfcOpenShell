// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, loadModel, selectByClass, setColor } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

await loadModel( context, '/model.ifc' );
await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );
// end::example

import { check } from './check.js';

check( context.selection.length === 2, 'the two walls are selected' );
check( Object.values( context.objects ).some( ( entry ) => Object.keys( entry.colors ).length > 0 ), 'the walls have a colour' );
