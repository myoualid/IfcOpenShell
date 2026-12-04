// This file was generated with the assistance of an AI coding tool.
//
// The shell: the GUI around a project. The layout, the ribbon, the panels,
// the progress bar, drops, keyboard shortcuts and the unsaved-changes
// prompt. The package loads this module, and the gui with it, in the first
// createShell() (load.ts).
//
// createShell() draws the page before the viewer loads, so the page shows
// at once; showProject() wires it to the project.

import guiCss from '@aeco-dev/gui/gui.css?url';
import layoutCss from '@aeco-dev/layout/layout.css?url';
import shellCss from './css/bonsai.css?inline';
import { isDirty, subscribe } from '../project/project.js';
import { on } from '../project/signals.js';
import type { Project } from '../project/types.js';
import { bindKeyboard, createActions } from './actions.js';
import { enableDrop } from './drop.js';
import { Layout, World } from './gui.js';
import { mountPanel, panelsDialog } from './panels/host.js';
import { BUILT_IN_PANELS } from './panels/index.js';
import { createProgress, followProgress } from './progress.js';
import { addRibbonGroups, bindRibbon } from './ribbon.js';
import { withPluginRibbons } from './ribbon-config.js';
import { requestPanel } from './state.js';
import type { PluginDefinition, Shell, ShellOptions, ShowOptions } from './types.js';

// The styles of the gui, the layout and the shell, first in <head> so the
// page overrides them: gui, layout, then the shell's own.
function addStylesheets(): void {

	if ( ! document.querySelector( 'style[data-bonsai]' ) ) {

		const style = document.createElement( 'style' );
		style.dataset.bonsai = '';
		style.textContent = shellCss;
		document.head.prepend( style );

	}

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

/** Draws the layout in `container`. The viewer goes in shell.canvas. */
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

	for ( const load of plugin.panels ?? [] ) mountPanel( shell, project, ( await load() ).default, plugin.id );
	const undo = plugin.setup?.( { project, shell } );
	if ( undo ) shell.cleanups.push( undo );

}

/**
 * Shows a project in the shell: the ribbon changes it, the panels
 * follow it, a drop opens into it. Resolves once the plugins' panels are up.
 */
export async function showProject( shell: Shell, project: Project, { plugins = [], storage = null, panels = BUILT_IN_PANELS }: ShowOptions = {} ): Promise<void> {

	if ( shell.project ) throw new Error( 'showProject: the shell already shows a project' );
	shell.project = project;
	shell.storage = storage;
	shell.plugins = plugins;
	const merged = withPluginRibbons( shell.options.ui, shell.options.ribbon, plugins );
	addRibbonGroups( shell, merged.ribbon.buttons.slice( shell.options.ribbon.buttons.length ) );
	shell.ribbon = merged.ribbon;
	shell.actions.set( 'panels', panelsDialog( shell ) );
	shell.cleanups.push(
		...bindRibbon( shell, project ),
		followProgress( project, shell.progress ),
		enableDrop( project, shell.canvas, plugins ),
		trackTitle( project, shell.options.title ?? document.title ),
		// a function that wants a panel shown asks for it
		on( project, 'panelRequested', ( { panel, ...data } ) => void requestPanel( shell, panel, data ) ),
	);
	if ( shell.options.keyboard !== false ) shell.cleanups.push( bindKeyboard( shell ) );
	if ( shell.options.confirmUnload !== false ) shell.cleanups.push( confirmUnload( project ) );
	for ( const panel of await Promise.all( panels.map( async ( load ) => ( await load() ).default ) ) ) mountPanel( shell, project, panel );
	for ( const plugin of plugins ) {

		try {

			await mountPlugin( shell, project, plugin );

		} catch ( error ) {

			console.error( `[bonsai] plugin ${ plugin.id }:`, error );

		}

	}

	shell.progress.settle( 'Ready', 400 );

}
