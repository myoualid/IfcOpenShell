// This file was generated with the assistance of an AI coding tool.
//
// The ribbon: a control of the gui for each control of the configuration
// (ribbon-config.ts adds those of the plugins), what a click sends, and
// what shows pressed. The page draws before the viewer loads, so a control
// reads the context when it is used; it does nothing while there is none.
// A pressed state follows the context, as a panel does.

import { button, checkbox, labeled, searchInput } from '@aeco-dev/gui';
import { runOperation } from '../undo/history.js';
import { subscribe } from '../context/context.js';
import type { Context } from '../context/types.js';
import { runAction } from './actions.js';
import { togglePanel } from './state.js';
import { reportFailure, runFromUi } from './report.js';
import type { RibbonControl, RibbonGroup, Shell } from './types.js';

// The arguments of the operation: from the value of the control, or fixed. The
// configuration gives them, so their types are not known here.
const argsOf = ( control: RibbonControl, value: unknown ): never[] => ( control.value ? control.value( value ) : control.args ?? [] ) as never[];

// What a click on a button does.
function press( shell: Shell, context: Context, control: RibbonControl ): unknown {

	if ( control.panel ) return togglePanel( shell, control.panel );
	if ( control.action ) return runAction( shell, control.action, control.args as Record<string, unknown> | undefined );
	if ( ! control.operation ) return undefined;
	return runFromUi( context, control.operation, ...argsOf( control, control.pressed ? ! control.pressed( context ) : undefined ) );

}

// Enter in a Search runs the operation with the text; a refusal shows on the field.
function searchControl( shell: Shell, control: RibbonControl ): HTMLInputElement {

	const input = searchInput( control.placeholder ?? control.name ?? 'Search' );
	input.title = control.title ?? '';
	input.addEventListener( 'input', () => input.setCustomValidity( '' ) );
	input.addEventListener( 'keydown', ( event ) => {

		const value = input.value.trim();
		if ( event.key !== 'Enter' || ! value || ! shell.context || ! control.operation ) return;
		event.preventDefault();
		void runOperation( shell.context, control.operation, ...argsOf( control, value ) ).then( () => input.setCustomValidity( '' ), ( error: unknown ) => {

			if ( ( error as Error | null )?.name === 'AbortError' ) return;
			input.setCustomValidity( ( error as Error | null )?.message || 'Not found' );
			input.reportValidity();

		} );

	} );
	return input;

}

// A change of a Checkbox runs the operation with the checked value; a failure puts the box back.
function checkControl( shell: Shell, control: RibbonControl ): HTMLLabelElement {

	const box = checkbox( false, ( want ) => {

		const context = shell.context;
		const operation = control.operation;
		if ( ! context || ! operation ) return;
		void runOperation( context, operation, ...argsOf( control, want ) ).catch( ( error: unknown ) => {

			box.checked = ! want;
			reportFailure( context, operation.id, error );

		} );

	} );
	return labeled( box, control.name ?? '' );

}

function controlElement( shell: Shell, control: RibbonControl ): HTMLElement {

	const element = control.type === 'Search' ? searchControl( shell, control )
		: control.type === 'Checkbox' ? checkControl( shell, control )
			: button( control.name ?? '', () => void ( shell.context && press( shell, shell.context, control ) ), control.icon );
	element.id = control.id;
	shell.controls.set( control.id, element );
	return element;

}

/** Adds groups to the ribbon of the page. */
export function addRibbonGroups( shell: Shell, groups: readonly RibbonGroup[] ): void {

	for ( const group of groups ) {

		shell.workspace.ribbon.addGroup( group.workMode ?? '', group.name, ...group.children.map( ( control ) => controlElement( shell, control ) ) ).id = group.id;

	}

}

/**
 * Makes each control with `pressed` show it: a button shows pressed, a
 * checkbox shows checked. Returns the functions that stop.
 */
export function followRibbon( shell: Shell, context: Context ): Array<() => void> {

	return shell.ribbon.buttons.flatMap( ( group ) => group.children ).flatMap( ( control ) => {

		const element = shell.controls.get( control.id );
		if ( ! control.pressed || ! element ) return [];
		const box = element.querySelector<HTMLInputElement>( 'input[type="checkbox"]' );
		return [ subscribe( context, control.pressed, ( on ) => void ( box ? box.checked = on : element.classList.toggle( 'selected', on ) ), { immediate: true } ) ];

	} );

}
