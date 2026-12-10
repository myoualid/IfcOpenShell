// This file was generated with the assistance of an AI coding tool.
// tag::example
import {
	clearStyle, createContext, createEngine, hideAll, isolate, listObjects, loadModel,
	reveal, select, selectAll, selectByClass, setActive, setColor, setHidden, showAll,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

const objects = await listObjects( context );   // the GlobalId, name, class and model of each element
const walls = objects.filter( ( row ) => row.type === 'IfcWall' ).map( ( row ) => row.guid );

// select
select( context, walls );                       // replace the selection; [] clears it
select( context, walls[ 0 ]!, 'remove' );       // 'add' and 'remove' change it
await selectAll( context );                     // false clears the selection
const doors = await selectByClass( context, 'IfcDoor' );
console.log( doors.matched, 'doors' );

// the active element: the one that the Properties panel shows
await setActive( context, { guid: walls[ 0 ]! } );
await reveal( context, walls[ 1 ]! );           // show it, select it, and move the camera to it

// a function with no ids acts on the selection
await setColor( context, '#40a0d0', walls );
await setHidden( context, walls );              // false shows them
await isolate( context, walls );                // hide all other elements
await hideAll( context );
await showAll( context );
await clearStyle( context );                    // remove all colours
console.log( ( await listObjects( context, { hidden: true } ) ).length, 'elements are hidden' );
// end::example

import { check } from '../check.js';

check( walls.length === 2 && doors.matched === 2, 'the model has two walls and two doors' );
check( context.selection.length === 1 && context.selection[ 0 ] === walls[ 1 ], 'reveal selects the wall' );
check( ( await listObjects( context, { hidden: true } ) ).length === 0, 'showAll shows all elements' );
