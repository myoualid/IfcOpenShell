// This file was generated with the assistance of an AI coding tool.
// tag::example
import { attachUndo, createContext, createEngine, createShell, showContext } from '@aeco-dev/bonsaiweb';
import { fire } from './fire.js';

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
attachUndo( context );
await showContext( shell, context, { plugins: [ fire ] } );
// end::example

import { pluginData, runOperation } from '@aeco-dev/bonsaiweb';
import { setRating } from './fire.js';
import { check } from '../check.js';

check( document.querySelector( '[title="Fire"], [aria-label="Fire"]' ) || document.body.textContent?.includes( 'Fire' ), 'the ribbon has the Fire button' );
await runOperation( context, setRating, 'EI30' );
check( pluginData( context, fire ).rating === 'EI30', 'the operation changes the plugin data' );
