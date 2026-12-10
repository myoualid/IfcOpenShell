// This file was generated with the assistance of an AI coding tool.
//
// The shell: the GUI around a context. The page of the gui (its ribbon,
// docks and footer), the panels, the progress bar, drops, keyboard
// shortcuts and the unsaved-changes prompt. The package loads this module, and the gui with it, in the first
// createShell() (load.ts).
//
// createShell() draws the page before the viewer loads, so the page shows
// at once; showContext() wires it to the context.

import { el, shortcuts, statusBar, workspace } from './gui.js';
import fontsCss from '@aeco-dev/gui/fonts.css?inline';
import guiCss from '@aeco-dev/gui/gui.css?inline';
import shellCss from './css/bonsai.css?inline';
import { isDirty, subscribe } from '../context/context.js';
import { on } from '../context/signals.js';
import type { Context } from '../context/types.js';
import { createActions, runAction } from './actions.js';
import { defaultRibbon } from './default-ribbon.js';
import { enableDrop } from './drop.js';
import { mountPanel } from './panels/host.js';
import { BUILT_IN_PANELS } from './panels/index.js';
import { followProgress } from './progress.js';
import { addRibbonGroups, followRibbon } from './ribbon.js';
import { withPluginRibbons } from './ribbon-config.js';
import { requestPanel } from './state.js';
import type { PluginDefinition, Shell, ShellOptions, ShowOptions } from './types.js';

// The action of each keyboard shortcut. Ctrl is also ⌘.
const SHORTCUTS: Record<string, string> = {
	'ctrl+z': 'undo',
	'ctrl+shift+z': 'redo',
	'ctrl+y': 'redo',
	'ctrl+s': 'save',
	'ctrl+shift+s': 'saveAs',
	'ctrl+o': 'open',
};

// The styles of the gui and the shell, first in <head> so the page
// overrides them: the fonts, the gui, then the shell's own. The fonts have
// their own <style>: the other styles do not wait for the font host.
function addStylesheets(): void {

	if ( document.querySelector( 'style[data-bonsai]' ) ) return;
	for ( const css of [ shellCss, guiCss, fontsCss ] ) document.head.prepend( el( 'style', { data: { bonsai: '' } }, css ) );

}

/**
 * Draws the page in `container`. The viewer goes in shell.canvas. With no
 * ribbon, it is defaultRibbon; with no layout, a small screen shows the
 * properties first.
 */
export function createShell( container: HTMLElement, options: ShellOptions = {} ): Shell {

	addStylesheets();
	const ribbon = options.ribbon ?? defaultRibbon;
	const page = workspace( options.layout ?? { compactPanel: 'properties' } );
	const canvas = el( 'div', { class: 'bonsai-viewport' } );
	const progress = statusBar();
	page.viewport.append( canvas );
	page.footer.append( options.logo ? el( 'div', { class: 'Logo' }, el( 'img', { class: 'Image', src: options.logo, alt: '' } ) ) : '', progress );
	container.append( page );
	progress.show( 'Loading viewer…' );
	const shell: Shell = {
		options,
		workspace: page,
		canvas,
		progress,
		ribbon,
		controls: new Map(),
		panels: new Map(),
		actions: new Map(),
		context: null,
		storage: null,
		plugins: [],
		cleanups: [],
	};
	shell.actions = createActions( shell );
	for ( const mode of ribbon.workModes ) page.ribbon.addTab( mode.id, mode.name );
	addRibbonGroups( shell, ribbon.buttons );
	page.ribbon.select( ribbon.defaultWorkMode );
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
	// the work modes and groups of the plugins, after those of the page
	const page = shell.ribbon;
	shell.ribbon = withPluginRibbons( page, plugins );
	for ( const mode of shell.ribbon.workModes.slice( page.workModes.length ) ) shell.workspace.ribbon.addTab( mode.id, mode.name );
	addRibbonGroups( shell, shell.ribbon.buttons.slice( page.buttons.length ) );
	shell.cleanups.push(
		...followRibbon( shell, context ),
		followProgress( context, shell.progress ),
		enableDrop( context, shell.canvas, plugins ),
		trackTitle( context, shell.options.title ?? document.title ),
		// a function that wants a panel shown asks for it
		on( context, 'panelRequested', ( { panel, ...data } ) => void requestPanel( shell, panel, data ) ),
	);
	if ( shell.options.keyboard !== false ) shell.cleanups.push( shortcuts( Object.fromEntries( Object.entries( SHORTCUTS ).map( ( [ keys, action ] ) => [ keys, () => void runAction( shell, action ) ] ) ) ) );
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
