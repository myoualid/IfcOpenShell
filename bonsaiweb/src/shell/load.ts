// This file was generated with the assistance of an AI coding tool.
//
// createShell() and showContext() as the package gives them: the first call
// loads the shell module, and the gui and layout code with it. A page that
// shows no shell never downloads them.

import type { Context } from '../context/types.js';
import type * as ShellModule from './shell.js';
import type { Shell, ShellOptions, ShowOptions } from './types.js';

const shellModule = (): Promise<typeof ShellModule> => import( './shell.js' );

/**
 * Draws the layout, the ribbon and the progress bar in `container`, before
 * the viewer loads, so the page shows at once. The viewer goes in
 * shell.canvas: `createEngine( shell.canvas )`. With no options, the ribbon
 * is {@link defaultRibbon}.
 *
 * @example
 * ```ts
 * import { attachUndo, createContext, createEngine, createShell, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body, { title: 'My viewer' } );   // the ribbon, the docks, the footer
 * const engine = await createEngine( shell.canvas, { assets: '/bonsai/' } );   // the viewer goes in the middle
 * const context = createContext( engine );
 * attachUndo( context );
 * await showContext( shell, context );
 * ```
 */
export async function createShell( container: HTMLElement, options: ShellOptions = {} ): Promise<Shell> {

	return ( await shellModule() ).createShell( container, options );

}

/**
 * Shows a context in the shell: the ribbon changes it, the panels follow
 * it, a drop opens into it. Resolves once the panels and the plugins' panels
 * are up.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body );
 * const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
 *
 * // connect the ribbon and the panels to the context; Save writes to a file on the disk
 * await showContext( shell, context, { storage: fileSystemStorage() } );
 * ```
 */
export async function showContext( shell: Shell, context: Context, options: ShowOptions = {} ): Promise<void> {

	return ( await shellModule() ).showContext( shell, context, options );

}
