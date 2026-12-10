// This file was generated with the assistance of an AI coding tool.
// tag::example
import { attachUndo, createContext, createEngine, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );                            // the page: ribbon, docks, footer
const engine = await createEngine( shell.canvas, { assets: '/bonsai/' } );   // the viewer goes in the middle
const context = createContext( engine );
attachUndo( context );
await showContext( shell, context, { storage: fileSystemStorage() } );       // connect the ribbon and panels to the context
// end::example

import { check } from '../check.js';

check( shell.canvas.querySelector( 'canvas' ), 'the viewer is in the shell' );
