// This file was generated with the assistance of an AI coding tool.
// tag::example
import { attachUndo, createContext, createEngine, editPset, liveFile, loadModel, openLiveFile, psetValues, step, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );

const { modelIds } = await loadModel( context, '/model.ifc' );
const modelId = modelIds[ 0 ]!;
await openLiveFile( context, modelId );
const wall = liveFile( context, modelId )!.byType( 'IfcWall' )[ 0 ]!;

// an edit of IFC data goes in a step: undo then reverts it
await step( context, 'Set fire rating', () => editPset( wall, 'Pset_WallCommon', { FireRating: 'REI60' } ) );
console.log( ( await psetValues( wall ) ).Pset_WallCommon );

undo( context );
console.log( ( await psetValues( wall ) ).Pset_WallCommon );
// end::example

import { redo } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

check( ( await psetValues( wall ) ).Pset_WallCommon?.FireRating === undefined, 'undo removes the rating' );
redo( context );
check( ( await psetValues( wall ) ).Pset_WallCommon?.FireRating === 'REI60', 'redo writes the rating again' );
