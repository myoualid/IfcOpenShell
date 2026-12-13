// This file was generated with the assistance of an AI coding tool.
//
// Starts one of the apps in a container: the shell, the engine, the context,
// and what a library leaves to its page: Save to a file on the disk, the
// geometry cache, shared links and recovery. Each app gives its title and
// its ribbon.
//
// It puts { shell, engine, context, lib, … } on window.bonsai, for the
// console and the browser tests.

import * as lib from '@aeco-dev/bonsaiweb';
import { attachUndo, autosave, createContext, createEngine, createShell, defaultRibbon, fileSystemStorage, loadModel, markSaved, measureReadout, on, opfsStorage, opfsViewCache, panelVisible, recoveryCopies, requestPanel, showContext, togglePanel } from '@aeco-dev/bonsaiweb';
import type { Context, Engine, PluginDefinition, RibbonConfig, Shell } from '@aeco-dev/bonsaiweb';
import { fetchSharedFile, sharedSrc } from './remote.js';
import { chooseSession } from './sessions.js';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

export interface AppOptions {
	title: string;
	/** the default is defaultRibbon */
	ribbon?: RibbonConfig;
	plugins?: PluginDefinition[];
	/** one model stays live, for viewing and editing (ShellOptions.keepLive) */
	keepLive?: boolean;
	/** a model baked into the viewer (ViewerApi.sampleFile) that a visit opens when it starts with no model */
	startSample?: string;
}

export interface App {
	shell: Shell;
	engine: Engine;
	context: Context;
}

/** The sample model of the apps: the steel frame of an office building of three storeys. */
export const SAMPLE_IFC_URL = new URL( '../../files/ifc/office_frame.ifc', import.meta.url ).href;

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

export async function bootApp( container: HTMLElement, { title, ribbon = defaultRibbon, plugins = [], keepLive = false, startSample }: AppOptions ): Promise<App> {

	// The page draws at once; the viewer loads into it.
	const shell = await createShell( container, { title, ribbon, keepLive, logo: new URL( '../../files/images/BonsaiWeb.svg', import.meta.url ).href } );
	const engine = await createEngine( shell.canvas, { viewCache: opfsViewCache() } );
	const context = createContext( engine );
	attachUndo( context );
	await showContext( shell, context, { plugins, storage: fileSystemStorage() } );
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
	await recover( context, startSample );
	return { shell, engine, context };

}

// A shared link (?src=) opens that file. Otherwise, when earlier visits left
// unsaved work, a dialog shows each session and the user opens one or starts
// a new one. Each session has its own copy in the private storage of the
// browser: autosave writes it a few seconds after each change, and a save of
// the context removes it. A visit that starts with no model opens the start
// sample, which is no unsaved work.
async function recover( context: Context, startSample?: string ): Promise<void> {

	let backup = opfsStorage( `autosave-${ Date.now() }` );
	const src = sharedSrc( location.search );
	if ( src ) {

		try {

			await loadModel( context, await fetchSharedFile( src, document.baseURI ) );

		} catch ( error ) {

			console.error( `[bonsai] shared link: ${ ( error as Error ).message }` );

		}

	} else if ( backup.supported ) {

		const copies = await recoveryCopies();
		const chosen = copies.length ? await chooseSession( copies ) : null;
		const saved = chosen && await chosen.storage.read();
		if ( chosen && saved ) {

			await loadModel( context, saved );
			backup = chosen.storage;

		}

	}

	const start = ! context.models.length && startSample ? context.engine?.viewer?.sampleFile( startSample ) : null;
	if ( start ) {

		await loadModel( context, start );
		markSaved( context );

	}

	if ( ! backup.supported ) return;
	const session = backup;
	autosave( context, session );
	on( context, 'contextSaved', () => void session.clear() );

}
