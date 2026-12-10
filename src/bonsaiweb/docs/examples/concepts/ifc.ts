// This file was generated with the assistance of an AI coding tool.
// tag::example
import {
	assemblyTree, attributesOf, blankIfc, className, closeLiveFile, createContext, createEngine, describeElement, displayName,
	findEntity, georefOf, isSpatial, liveFile, loadModel, openLiveFile, projectLengthToMeters, psetsOf, psetValues,
	spatialElements, spatialTree, storeyOf, summarizeElement, summarizeFile,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
const { modelIds } = await loadModel( context, '/model.ifc' );
const modelId = modelIds[ 0 ]!;

await openLiveFile( context, modelId );          // load the IFC data of the model
const file = liveFile( context, modelId )!;      // the IfcOpenShell file
const wall = file.byType( 'IfcWall' )[ 0 ]!;
const guid = wall.get( 'GlobalId' ) as string;

// one element
console.log( findEntity( context, guid ) );      // the model, the file and the entity of a GlobalId
console.log( await displayName( wall ), await className( wall ) );
console.log( await summarizeElement( wall ) );   // a short summary
console.log( await describeElement( wall ) );    // attributes and property sets, for a panel
console.log( await attributesOf( wall ) );       // each attribute as a row
console.log( await psetsOf( wall ) );            // the property sets as text, with those of its type
console.log( await psetValues( wall ) );         // the property sets, with their values

// the spatial structure
console.log( await spatialTree( file ) );        // project, site, building, storeys, spaces
const storey = ( await storeyOf( wall ) )!;
const contents = await spatialElements( file, storey.id() );   // the elements in the storey
console.log( await isSpatial( storey ), contents );          // true, [ ... ]
console.log( await assemblyTree( file ) );       // the elements made of parts

// the file
console.log( await summarizeFile( file ) );      // the schema, the project and the counts of each class
console.log( await georefOf( file ) );           // the map conversion, in metres
console.log( await summarizeFile( await blankIfc( 'New project' ) ) );   // an empty IFC file

const meters = await projectLengthToMeters( file );
closeLiveFile( context, modelId );               // free the memory; the edits stay in the context
// end::example

import { check } from '../check.js';

check( contents.some( ( node ) => node.guid === guid ), 'the storey contains the wall' );
check( meters > 0, 'the file has a length unit' );
check( ! context.models[ 0 ]!.live, 'closeLiveFile closes the file' );
