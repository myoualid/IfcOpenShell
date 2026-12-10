// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, createShell, defaultRibbon, showContext } from '@aeco-dev/bonsaiweb';

const groups = new Set( [ 'RG_File', 'RG_Views', 'RG_Camera', 'RG_Visibility' ] );
const shell = await createShell( document.body, {
	title: 'My viewer',
	ribbon: { ...defaultRibbon, buttons: defaultRibbon.buttons.filter( ( group ) => groups.has( group.id ) ) },
} );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context );
// end::example

import { check } from '../check.js';

check( document.title === 'My viewer' || document.body.textContent?.includes( 'My viewer' ), 'the shell shows the title' );
