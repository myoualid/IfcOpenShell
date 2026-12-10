// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, findEntity, loadModel, openLiveFile, psetValues, subscribe } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const { modelIds } = await loadModel( context, '/model.ifc' );
await openLiveFile( context, modelIds[ 0 ]! );   // the IFC data, for the properties

// a click makes an element active: context.active changes, and this function runs
subscribe( context, ( data ) => data.active, async ( active ) => {

	const found = active ? findEntity( context, active.guid ) : null;
	if ( found ) console.log( found.entity.get( 'Name' ), await psetValues( found.entity ) );

} );
// end::example

import { liveFile, setActive } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

// a click on a wall does this
const wall = liveFile( context, modelIds[ 0 ]! )!.byType( 'IfcWall' )[ 0 ]!;
await setActive( context, { guid: wall.get( 'GlobalId' ) as string } );
check( findEntity( context, context.active!.guid )?.entity.id() === wall.id(), 'the active element is the wall' );
