// This file was generated with the assistance of an AI coding tool.
//
// Starts one of the apps in a container: the shell, the engine, the context,
// and what a library leaves to its page. Each app gives its title, its
// ribbon, and where it keeps files.
//
// It puts { shell, engine, context, lib, … } on window.bonsai, for the
// console and the browser tests.

import * as lib from '@aeco-dev/bonsaiweb';
import { attachUndo, autosave, createContext, createEngine, createShell, defaultRibbon, fileSystemStorage, loadModel, measureReadout, on, opfsStorage, opfsViewCache, panelVisible, requestPanel, showContext, togglePanel } from '@aeco-dev/bonsaiweb';
import type { Context, Engine, PluginDefinition, RibbonConfig, Shell, Storage, ViewCache } from '@aeco-dev/bonsaiweb';
import { fetchSharedFile, sharedSrc } from './remote.js';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

export interface AppOptions {
	title: string;
	/** the default is defaultRibbon */
	ribbon?: RibbonConfig;
	plugins?: PluginDefinition[];
	/** where Save writes and Open reads; the default is a file on disk */
	storage?: Storage;
	/** where the .ifcview of each IFC is kept; the default is the private storage of the browser */
	viewCache?: ViewCache;
	/** a ?src= link opens that file, and unsaved work is kept for the next visit; on by default */
	recovery?: boolean;
}

export interface App {
	shell: Shell;
	engine: Engine;
	context: Context;
}

/** The sample model of the apps, a small house with a window and a wall. */
export const SAMPLE_IFC_URL = new URL( '../files/ifc/window_wall.ifc', import.meta.url ).href;

/** A ribbon group with one button that loads the sample model. */
export const sampleGroup = {
	id: 'RG_Sample',
	type: 'RibbonGroup' as const,
	name: 'Sample',
	workMode: 'Federation',
	children: [ { id: 'RB_LoadSample', type: 'Button' as const, name: 'Load sample', icon: 'draft', operation: loadModel, args: [ SAMPLE_IFC_URL ] } ],
};

// no new model and no georeferencing: they edit IFC data
const VIEWER_GROUPS = new Set( [ 'RG_File', 'RG_History', 'RG_Settings', 'RG_Views', 'RG_Camera', 'RG_Viewport', 'RG_Section', 'RG_Measure', 'RG_Visibility', 'RG_Workspace' ] );

/** The small ribbon of a viewer: the groups of defaultRibbon that edit no IFC data, and the sample. */
export const viewerRibbon = (): RibbonConfig => ( { ...defaultRibbon, buttons: [ ...defaultRibbon.buttons.filter( ( group ) => VIEWER_GROUPS.has( group.id ) ), sampleGroup ] } );

export async function bootApp( container: HTMLElement, { title, ribbon = defaultRibbon, plugins = [], storage = fileSystemStorage(), viewCache = opfsViewCache(), recovery = true }: AppOptions ): Promise<App> {

	// The page draws at once; the viewer loads into it.
	const shell = await createShell( container, { title, ribbon, logo: new URL( '../files/images/BonsaiWeb.svg', import.meta.url ).href } );
	const engine = await createEngine( shell.canvas, { viewCache } );
	const context = createContext( engine );
	attachUndo( context );
	await showContext( shell, context, { plugins, storage } );
	window.bonsai = {
		shell,
		engine,
		context,
		// the package, for the console: bonsai.lib.fitAll( bonsai.context )
		lib,
		measureReadout: () => measureReadout( context ),
		togglePanel: ( id: string, show?: boolean ) => togglePanel( shell, id, show ),
		panelVisible: ( id: string ) => panelVisible( shell, id ),
		requestPanel: ( id: string, data?: Record<string, unknown> ) => requestPanel( shell, id, data ),
		ready: true,
	};
	if ( recovery ) await recover( context );
	return { shell, engine, context };

}

// A shared link (?src=) opens that file. Otherwise the page offers the work
// that the last visit did not save. Unsaved work is copied to the private
// storage of the browser a few seconds after each change, and dropped once
// the context is saved.
async function recover( context: Context ): Promise<void> {

	const backup = opfsStorage();
	const src = sharedSrc( location.search );
	if ( src ) {

		try {

			await loadModel( context, await fetchSharedFile( src, document.baseURI ) );

		} catch ( error ) {

			console.error( `[bonsai] shared link: ${ ( error as Error ).message }` );

		}

	} else if ( backup.supported ) {

		const saved = await backup.read();
		if ( saved && confirm( 'Bonsai Web found unsaved work from your last visit. Open it?' ) ) await loadModel( context, saved );
		else if ( saved ) await backup.clear();

	}

	if ( ! backup.supported ) return;
	autosave( context, backup );
	on( context, 'contextSaved', () => void backup.clear() );

}
