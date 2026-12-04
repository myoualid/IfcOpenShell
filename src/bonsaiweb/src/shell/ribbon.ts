// This file was generated with the assistance of an AI coding tool.
//
// Wires the ribbon controls the gui built from the configuration
// (ribbon-config.ts says what each sends), and builds the work-mode tabs.
// A pressed state follows the project, as a panel does. In the compact
// shell the work modes sit in the bottom bar and the ribbon is a tray.

import { findOperation, run } from '../catalog/catalog.js';
import { subscribe } from '../project/project.js';
import type { Project } from '../project/types.js';
import { runAction } from './actions.js';
import { TabView, World } from './gui.js';
import { togglePanel } from './panels/host.js';
import { reportFailure, runFromUi } from './report.js';
import { pointerMode, valueArgs } from './ribbon-config.js';
import type { RibbonControl, RibbonGroup, Shell } from './types.js';

const flag = ( project: Project, name: string ): boolean => Boolean( project.current.viewerFlags?.[ name ] );

async function argsOf( project: Project, control: RibbonControl, value: unknown ): Promise<Record<string, unknown>> {

	return valueArgs( control.operation ? await findOperation( project, control.operation ) : null, control, value );

}

// What a click on a plain button does.
async function press( shell: Shell, project: Project, control: RibbonControl ): Promise<unknown> {

	if ( control.panel ) return togglePanel( shell, control.panel );
	if ( control.action ) return runAction( shell, control.action, control.args );
	if ( control.pointer ) return runFromUi( project, 'pointer.set', { mode: pointerMode( project.current ) === control.pointer ? 'select' : control.pointer } );
	if ( ! control.operation ) return undefined;
	if ( control.param && control.state ) return runFromUi( project, control.operation, await argsOf( project, control, ! flag( project, control.state ) ) );
	return runFromUi( project, control.operation, control.args ?? {} );

}

// Enter in a Search runs the operation with the text; a refusal shows on the field.
function bindSearch( project: Project, element: HTMLElement, control: RibbonControl ): void {

	const input = element.querySelector( 'input' );
	if ( ! input || ! control.operation ) return;
	const operation = control.operation;
	input.addEventListener( 'keydown', ( event ) => {

		if ( event.key !== 'Enter' ) return;
		event.preventDefault();
		const value = input.value.trim();
		if ( ! value ) return;
		void argsOf( project, control, value ).then( ( args ) => run( project, operation, args ) ).then( () => input.setCustomValidity( '' ), ( error: unknown ) => {

			if ( ( error as Error | null )?.name === 'AbortError' ) return;
			input.setCustomValidity( ( error as Error | null )?.message || 'Not found' );
			input.reportValidity();

		} );

	} );
	input.addEventListener( 'input', () => input.setCustomValidity( '' ) );

}

// A change of a Checkbox sends the checked value; the box follows the viewer flag.
function bindCheckbox( project: Project, element: HTMLElement, control: RibbonControl ): Array<() => void> {

	const input = element.querySelector( 'input' );
	if ( ! input || ! control.operation ) return [];
	const operation = control.operation;
	input.addEventListener( 'change', () => {

		const want = input.checked;
		void argsOf( project, control, want ).then( ( args ) => run( project, operation, args ) ).catch( ( error: unknown ) => {

			input.checked = ! want;
			reportFailure( project, operation, error );

		} );

	} );
	if ( ! control.state ) return [];
	const state = control.state;
	return [ subscribe( project, ( p ) => flag( p, state ), ( on ) => void ( input.checked = on ), { immediate: true } ) ];

}

function bindControl( shell: Shell, project: Project, control: RibbonControl ): Array<() => void> {

	const element = document.getElementById( control.id );
	if ( ! element ) return [];
	if ( control.type === 'Search' ) {

		bindSearch( project, element, control );
		return [];

	}

	if ( control.type === 'Checkbox' ) return bindCheckbox( project, element, control );
	if ( control.type === 'Dropdown' ) {

		const operation = control.operation;
		if ( operation ) element.addEventListener( 'change', () => void argsOf( project, control, ( element as HTMLSelectElement ).value ).then( ( args ) => runFromUi( project, operation, args ) ) );
		return [];

	}

	if ( ! control.operation && ! control.action && ! control.panel && ! control.pointer ) return [];
	( element as HTMLButtonElement ).type = 'button';
	element.addEventListener( 'click', () => void press( shell, project, control ) );
	const state = control.state;
	const pressed = control.pointer ? ( p: Project ) => pointerMode( p.current ) === control.pointer
		: control.param && state ? ( p: Project ) => flag( p, state )
			: null;
	return pressed ? [ subscribe( project, pressed, ( on ) => void element.classList.toggle( 'selected', on ), { immediate: true } ) ] : [];

}

// The ribbon groups of the plugins, built by the gui as it builds the
// page's (a World is the only builder it has), then moved into the bar.
export function addRibbonGroups( shell: Shell, groups: RibbonGroup[] ): void {

	const bar = shell.world.dom?.querySelector( '.RibbonBar' );
	if ( ! bar || ! groups.length ) return;
	const built = new World( { id: 'World', type: 'World', children: [ { id: 'PluginRibbonBar', type: 'RibbonBar', children: groups } ] } );
	const source = built.dom?.querySelector( '.RibbonBar' );
	for ( const group of [ ...( source?.children ?? [] ) ] ) bar.appendChild( group );

}

export function setWorkMode( shell: Shell, id: string ): void {

	shell.workMode = id;
	for ( const group of shell.ribbon.buttons ) {

		for ( const node of [ group, ...group.children ] ) {

			const element = document.getElementById( node.id );
			if ( element && node.workMode ) element.hidden = node.workMode !== id;

		}

	}

}

// Wires every control and builds the work-mode tabs. Returns the functions that unwire.
export function bindRibbon( shell: Shell, project: Project ): Array<() => void> {

	const cleanups = shell.ribbon.buttons.flatMap( ( group ) => group.children.flatMap( ( control ) => bindControl( shell, project, control ) ) );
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
