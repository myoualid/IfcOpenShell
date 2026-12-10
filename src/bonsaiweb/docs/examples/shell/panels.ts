// This file was generated with the assistance of an AI coding tool.
// tag::example
import {
	BUILT_IN_PANELS, createContext, createEngine, createShell, destroyShell, panelVisible, requestPanel, runAction, setWorkMode, showContext, togglePanel,
} from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context, { panels: BUILT_IN_PANELS } );   // BUILT_IN_PANELS is the default

setWorkMode( shell, 'View' );                   // the ribbon tab: Federation, Navigate or View
togglePanel( shell, 'settings' );               // show it, or hide it
togglePanel( shell, 'properties', true );       // show it
console.log( panelVisible( shell, 'settings' ) );
requestPanel( shell, 'settings', { show: false } );   // show a panel and give it data; show: false hides it
await runAction( shell, 'undo' );               // a command of the ribbon: open, save, snapshot, undo, ...

destroyShell( shell );                          // remove the shell from the page
// end::example

import { check } from '../check.js';

check( ! document.body.contains( shell.canvas ), 'destroyShell removes the shell' );
