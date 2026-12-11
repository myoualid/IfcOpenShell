// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, fileSystemStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

const storage = fileSystemStorage();
document.getElementById( 'save' )!.addEventListener( 'click', () => void writeContext( context, storage ) );
// end::example

import { on } from '@aeco-dev/bonsaiweb';
import { check } from '../check.js';

// a test cannot answer the file dialog: with no file system access, the storage downloads
delete ( window as { showSaveFilePicker?: unknown } ).showSaveFilePicker;
const saved = new Promise( ( resolve ) => on( context, 'contextSaved', resolve ) );
document.getElementById( 'save' )!.click();
check( await saved, 'the click saves the context' );
