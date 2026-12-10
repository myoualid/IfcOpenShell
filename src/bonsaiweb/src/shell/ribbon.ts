// This file was generated with the assistance of an AI coding tool.
//
// Wires the ribbon controls the gui built from the configuration
// (ribbon-config.ts says what each sends), and builds the work-mode tabs.
// A pressed state follows the context, as a panel does. In the compact
// shell the work modes sit in the bottom bar and the ribbon is a tray.

import { runOperation } from '../undo/history.js';
import { subscribe } from '../context/context.js';
import type { Context } from '../context/types.js';
import { runAction } from './actions.js';
import { TabView, World } from './gui.js';
import { setWorkMode, togglePanel } from './state.js';
import { reportFailure, runFromUi } from './report.js';
import type { RibbonControl, RibbonGroup, Shell } from './types.js';

// The arguments of the operation: from the value of the control, or fixed. The
// configuration gives them, so their types are not known here.
const argsOf = ( control: RibbonControl, value: unknown ): never[] => ( control.value ? control.value( value ) : control.args ?? [] ) as never[];

// What a click on a plain button does.
function press( shell: Shell, context: Context, control: RibbonControl ): unknown {

	if ( control.panel ) return togglePanel( shell, control.panel );
	if ( control.action ) return runAction( shell, control.action, control.args as Record<string, unknown> | undefined );
	if ( ! control.operation ) return undefined;
	return runFromUi( context, control.operation, ...argsOf( control, control.pressed ? ! control.pressed( context ) : undefined ) );

}

// Enter in a Search runs the operation with the text; a refusal shows on the field.
function bindSearch( context: Context, element: HTMLElement, control: RibbonControl ): void {

	const input = element.querySelector( 'input' );
	const operation = control.operation;
	if ( ! input || ! operation ) return;
	input.addEventListener( 'keydown', ( event ) => {

		if ( event.key !== 'Enter' ) return;
		event.preventDefault();
		const value = input.value.trim();
		if ( ! value ) return;
		void runOperation( context, operation, ...argsOf( control, value ) ).then( () => input.setCustomValidity( '' ), ( error: unknown ) => {

			if ( ( error as Error | null )?.name === 'AbortError' ) return;
			input.setCustomValidity( ( error as Error | null )?.message || 'Not found' );
			input.reportValidity();

		} );

	} );
	input.addEventListener( 'input', () => input.setCustomValidity( '' ) );

}

// A change of a Checkbox runs the operation with the checked value; the box follows the viewer flag.
function bindCheckbox( context: Context, element: HTMLElement, control: RibbonControl ): Array<() => void> {

	const input = element.querySelector( 'input' );
	const operation = control.operation;
	if ( ! input || ! operation ) return [];
	input.addEventListener( 'change', () => {

		const want = input.checked;
		void runOperation( context, operation, ...argsOf( control, want ) ).catch( ( error: unknown ) => {

			input.checked = ! want;
			reportFailure( context, operation.id, error );

		} );

	} );
	if ( ! control.pressed ) return [];
	return [ subscribe( context, control.pressed, ( on ) => void ( input.checked = on ), { immediate: true } ) ];

}

function bindControl( shell: Shell, context: Context, control: RibbonControl ): Array<() => void> {

	const element = document.getElementById( control.id );
	if ( ! element ) return [];
	if ( control.type === 'Search' ) {

		bindSearch( context, element, control );
		return [];

	}

	if ( control.type === 'Checkbox' ) return bindCheckbox( context, element, control );
	if ( control.type === 'Dropdown' ) {

		const operation = control.operation;
		if ( operation ) element.addEventListener( 'change', () => void runFromUi( context, operation, ...argsOf( control, ( element as HTMLSelectElement ).value ) ) );
		return [];

	}

	if ( ! control.operation && ! control.action && ! control.panel ) return [];
	( element as HTMLButtonElement ).type = 'button';
	element.addEventListener( 'click', () => void press( shell, context, control ) );
	return control.pressed ? [ subscribe( context, control.pressed, ( on ) => void element.classList.toggle( 'selected', on ), { immediate: true } ) ] : [];

}

/**
 * The ribbon groups of the plugins, built by the gui as it builds the
 * page's (a World is the only builder it has), then moved into the bar.
 */
export function addRibbonGroups( shell: Shell, groups: RibbonGroup[] ): void {

	const bar = shell.world.dom?.querySelector( '.RibbonBar' );
	if ( ! bar || ! groups.length ) return;
	const built = new World( { id: 'World', type: 'World', children: [ { id: 'PluginRibbonBar', type: 'RibbonBar', children: groups } ] } );
	const source = built.dom?.querySelector( '.RibbonBar' );
	for ( const group of [ ...( source?.children ?? [] ) ] ) bar.appendChild( group );

}

/** Wires every control and builds the work-mode tabs. Returns the functions that unwire. */
export function bindRibbon( shell: Shell, context: Context ): Array<() => void> {

	const cleanups = shell.ribbon.buttons.flatMap( ( group ) => group.children.flatMap( ( control ) => bindControl( shell, context, control ) ) );
	const workModes = new TabView();
	workModes.setId( 'RibbonWorkModes' );
	workModes.addClass( 'RibbonWorkModes' );
	for ( const mode of shell.ribbon.workModes ) {

		workModes.addTab( mode.id, mode.name, [] );
		workModes.tabs.find( ( tab ) => tab.dom.id === mode.id )?.onClick( () => {

			const openTray = shell.workMode !== mode.id || ! shell.layout.isRibbonOpen();
			setWorkMode( shell, mode.id );
			workModes.select( mode.id );
			if ( ! shell.layout.isCompact() ) return;
			if ( openTray ) shell.layout.openRibbon();
			else shell.layout.closeRibbon();

		} );

	}

	workModes.panelsDiv.dom.style.display = 'none';
	const bar = shell.world.dom?.querySelector( '#WorkModeBar' );
	bar?.replaceChildren( workModes.dom );
	setWorkMode( shell, shell.ribbon.defaultWorkMode );
	workModes.select( shell.ribbon.defaultWorkMode );
	cleanups.push( () => workModes.dom.remove() );
	return cleanups;

}
