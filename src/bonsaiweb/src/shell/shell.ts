// This file was generated with the assistance of an AI coding tool.
//
// The shell: the GUI around a context. The layout, the ribbon, the panels,
// the progress bar, drops, keyboard shortcuts and the unsaved-changes
// prompt. The package loads this module, and the gui with it, in the first
// createShell() (load.ts).
//
// createShell() draws the page before the viewer loads, so the page shows
// at once; showContext() wires it to the context.

import guiCss from '@aeco-dev/gui/gui.css?inline';
import layoutCss from '@aeco-dev/layout/layout.css?inline';
import shellCss from './css/bonsai.css?inline';
import { isDirty, subscribe } from '../context/context.js';
import { on } from '../context/signals.js';
import type { Context } from '../context/types.js';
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
// page overrides them: gui, layout, then the shell's own. One <style> for
// each: the @import of the gui's fonts must start its sheet.
function addStylesheets(): void {

	if ( document.querySelector( 'style[data-bonsai]' ) ) return;
	for ( const css of [ shellCss, layoutCss, guiCss ] ) {

		const style = document.createElement( 'style' );
		style.dataset.bonsai = '';
		style.textContent = css;
		document.head.prepend( style );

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
		context: null,
		storage: null,
		plugins: [],
		cleanups: [],
	};
	shell.actions = createActions( shell );
	return shell;

}

function trackTitle( context: Context, base: string ): () => void {

	const paint = (): void => {

		const name = context.models.length ? context.federation.name : '';
		document.title = `${ isDirty( context ) ? '• ' : '' }${ name ? `${ name } — ` : '' }${ base }`;

	};

	return subscribe( context, ( p ) => [ p.revision, p.lastSave, p.models ], paint, { immediate: true } );

}

function confirmUnload( context: Context ): () => void {

	const onBeforeUnload = ( event: BeforeUnloadEvent ): void => {

		if ( ! isDirty( context ) ) return;
		event.preventDefault();
		event.returnValue = '';

	};

	window.addEventListener( 'beforeunload', onBeforeUnload );
	return () => window.removeEventListener( 'beforeunload', onBeforeUnload );

}

async function mountPlugin( shell: Shell, context: Context, plugin: PluginDefinition ): Promise<void> {

	for ( const load of plugin.panels ?? [] ) mountPanel( shell, context, ( await load() ).default, plugin.id );
	const undo = plugin.setup?.( { context, shell } );
	if ( undo ) shell.cleanups.push( undo );

}

/**
 * Shows a context in the shell: the ribbon changes it, the panels
 * follow it, a drop opens into it. Resolves once the plugins' panels are up.
 */
export async function showContext( shell: Shell, context: Context, { plugins = [], storage = null, panels = BUILT_IN_PANELS }: ShowOptions = {} ): Promise<void> {

	if ( shell.context ) throw new Error( 'showContext: the shell already shows a context' );
	shell.context = context;
	shell.storage = storage;
	shell.plugins = plugins;
	const merged = withPluginRibbons( shell.options.ui, shell.options.ribbon, plugins );
	addRibbonGroups( shell, merged.ribbon.buttons.slice( shell.options.ribbon.buttons.length ) );
	shell.ribbon = merged.ribbon;
	shell.actions.set( 'panels', panelsDialog( shell ) );
	shell.cleanups.push(
		...bindRibbon( shell, context ),
		followProgress( context, shell.progress ),
		enableDrop( context, shell.canvas, plugins ),
		trackTitle( context, shell.options.title ?? document.title ),
		// a function that wants a panel shown asks for it
		on( context, 'panelRequested', ( { panel, ...data } ) => void requestPanel( shell, panel, data ) ),
	);
	if ( shell.options.keyboard !== false ) shell.cleanups.push( bindKeyboard( shell ) );
	if ( shell.options.confirmUnload !== false ) shell.cleanups.push( confirmUnload( context ) );
	for ( const panel of await Promise.all( panels.map( async ( load ) => ( await load() ).default ) ) ) mountPanel( shell, context, panel );
	for ( const plugin of plugins ) {

		try {

			await mountPlugin( shell, context, plugin );

		} catch ( error ) {

			console.error( `[bonsai] plugin ${ plugin.id }:`, error );

		}

	}

	shell.progress.settle( 'Ready', 400 );

}
