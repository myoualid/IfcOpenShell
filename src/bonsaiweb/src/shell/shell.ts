// This file was generated with the assistance of an AI coding tool.
//
// The shell: the GUI around a project. The layout, the ribbon, the panels,
// the progress bar, drops, keyboard shortcuts and the unsaved-changes
// prompt.
//
//   const shell = createShell( document.body, { ui, ribbon } );
//   const engine = await createEngine( shell.canvas );
//   const project = createProject( engine );
//   attachUndo( project );
//   await showProject( shell, project, { plugins: [ counts ], storage: fileSystemStorage() } );
//
// createShell() draws the page before the viewer loads, so the page shows
// at once; showProject() wires it to the project.

import guiCss from '@aeco-dev/gui/gui.css?url';
import layoutCss from '@aeco-dev/layout/layout.css?url';
import { addOperations } from '../catalog/catalog.js';
import { isDirty, subscribe } from '../project/project.js';
import { on } from '../project/signals.js';
import type { Project } from '../project/types.js';
import type { Storage } from '../storage/storages.js';
import { bindKeyboard, createActions, saveOperation } from './actions.js';
import { enableDrop } from './drop.js';
import { Layout, World } from './gui.js';
import { destroyPanel, mountPanel, panelsDialog, requestPanel } from './panels/host.js';
import { BUILT_IN_PANELS } from './panels/index.js';
import { createProgress, followProgress } from './progress.js';
import { addRibbonGroups, bindRibbon } from './ribbon.js';
import { withPluginRibbons } from './ribbon-config.js';
import type { PanelDefinition, PluginDefinition, Shell, ShellOptions } from './types.js';

// The gui and layout stylesheets, first in <head> so the page overrides them.
function addStylesheets(): void {

	for ( const href of [ layoutCss, guiCss ] ) {

		if ( document.querySelector( `link[rel="stylesheet"][href="${ href }"]` ) ) continue;
		const link = document.createElement( 'link' );
		link.rel = 'stylesheet';
		link.href = href;
		document.head.prepend( link );

	}

}

function regionOf( world: World, id: string ): HTMLElement {

	const element = world.dom?.querySelector<HTMLElement>( `#${ id }` );
	if ( ! element ) throw new Error( `createShell: the World has no #${ id } region` );
	return element;

}

// Draws the layout in `container`. The viewer goes in shell.canvas.
export function createShell( container: HTMLElement, options: ShellOptions ): Shell {

	addStylesheets();
	const world = new World( options.ui.WorldComponent );
	world.root.addClass( 'World' );
	world.mount( container );
	const layout = new Layout( options.ui.layout ).init( world );
	const canvas = document.createElement( 'div' );
	canvas.className = 'bonsai-viewport';
	regionOf( world, 'Viewport' ).appendChild( canvas );
	const footer = regionOf( world, 'Footer' );
	const progress = createProgress( footer );
	progress.show( 'Loading viewer…', null );
	const shell: Shell = {
		options,
		world,
		layout,
		canvas,
		footer,
		progress,
		ribbon: options.ribbon,
		workMode: options.ribbon.defaultWorkMode,
		panels: new Map(),
		actions: new Map(),
		project: null,
		storage: null,
		plugins: [],
		cleanups: [],
	};
	shell.actions = createActions( shell );
	return shell;

}

function trackTitle( project: Project, base: string ): () => void {

	const paint = (): void => {

		const name = project.current.models.length ? project.saved.federation.name : '';
		document.title = `${ isDirty( project ) ? '• ' : '' }${ name ? `${ name } — ` : '' }${ base }`;

	};

	return subscribe( project, ( p ) => [ p.revision, p.current.lastSave, p.current.models ], paint, { immediate: true } );

}

function confirmUnload( project: Project ): () => void {

	const onBeforeUnload = ( event: BeforeUnloadEvent ): void => {

		if ( ! isDirty( project ) ) return;
		event.preventDefault();
		event.returnValue = '';

	};

	window.addEventListener( 'beforeunload', onBeforeUnload );
	return () => window.removeEventListener( 'beforeunload', onBeforeUnload );

}

async function mountPlugin( shell: Shell, project: Project, plugin: PluginDefinition ): Promise<void> {

	if ( plugin.operations ) shell.cleanups.push( addOperations( project, ( await plugin.operations() ).default ) );
	for ( const load of plugin.panels ?? [] ) mountPanel( shell, project, ( await load() ).default, plugin.id );
	const undo = plugin.setup?.( { project, shell } );
	if ( undo ) shell.cleanups.push( undo );

}

export interface ShowOptions {
	plugins?: PluginDefinition[];
	// where Save writes and Open reads; with none, Save downloads a zip
	storage?: Storage | null;
	// the panels besides the plugins'; the built-in ones by default
	panels?: readonly PanelDefinition[];
}

// Shows a project in the shell: the ribbon runs its operations, the panels
// follow it, a drop opens into it. Resolves once the plugins' panels are up.
export async function showProject( shell: Shell, project: Project, { plugins = [], storage = null, panels = BUILT_IN_PANELS }: ShowOptions = {} ): Promise<void> {

	if ( shell.project ) throw new Error( 'showProject: the shell already shows a project' );
	shell.project = project;
	shell.storage = storage;
	shell.plugins = plugins;
	const merged = await withPluginRibbons( project, shell.options.ui, shell.options.ribbon, plugins );
	addRibbonGroups( shell, merged.ribbon.buttons.slice( shell.options.ribbon.buttons.length ) );
	shell.ribbon = merged.ribbon;
	shell.actions.set( 'panels', panelsDialog( shell ) );
	shell.cleanups.push(
		addOperations( project, [ saveOperation( storage ) ] ),
		...bindRibbon( shell, project ),
		followProgress( project, shell.progress ),
		enableDrop( project, shell.canvas, plugins ),
		trackTitle( project, shell.options.title ?? document.title ),
		// an operation that wants a panel shown asks for it
		on( project, 'panelRequested', ( { panel, ...data } ) => void requestPanel( shell, panel, data ) ),
	);
	if ( shell.options.keyboard !== false ) shell.cleanups.push( bindKeyboard( shell ) );
	if ( shell.options.confirmUnload !== false ) shell.cleanups.push( confirmUnload( project ) );
	for ( const panel of panels ) mountPanel( shell, project, panel );
	for ( const plugin of plugins ) {

		try {

			await mountPlugin( shell, project, plugin );

		} catch ( error ) {

			console.error( `[bonsai] plugin ${ plugin.id }:`, error );

		}

	}

	shell.progress.settle( 'Ready', 400 );

}

// Removes the shell from the page. The project and the engine stay.
export function destroyShell( shell: Shell ): void {

	for ( const id of [ ...shell.panels.keys() ] ) destroyPanel( shell, id );
	for ( const cleanup of shell.cleanups.splice( 0 ).reverse() ) cleanup();
	shell.layout.destroy();
	shell.world.dom?.remove();
	shell.project = null;

}
