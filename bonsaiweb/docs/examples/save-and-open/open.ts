// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, loadModel, pickFile } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

const open = document.createElement( 'button' );
open.textContent = 'Open';
open.onclick = async () => {

	const file = await pickFile( '.ifc,.ifcview,.ifcfed,.zip' );   // a file dialog; null when the user cancels
	if ( file ) await loadModel( context, file );

};

document.body.append( open );
// end::example

import { fetchFile } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

// a test cannot answer the file dialog: it opens the same file as a File
await loadModel( context, await fetchFile( '/model.ifc' ) );
check( context.models.length === 1, 'a File opens' );
