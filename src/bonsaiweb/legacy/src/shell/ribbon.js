// This file was generated with the assistance of an AI coding tool.

// The shell's ribbon. A control does one of four things:
//
//   { operation: 'view.fit', args: { … } }   runs an operation
//   { pointer: 'measure.length' }          sets what a click does (pointer.set)
//   { action: 'save' }                     runs a shell action (shell/actions.js)
//   { panel: 'settings' }                  shows or hides a panel
//
// A Dropdown, Checkbox or Search passes its value as the operation's first
// parameter, or as `param`. A button with `param` and `state` shows a viewer
// flag and passes its opposite. A pointer button shows whether its mode is
// on, and a click on one that is on goes back to select. A button with no
// `name` takes the operation's label. Work modes swap which groups are shown.
// The gui builds the controls (a Search or Checkbox node has its input
// inside the element of its id); this file only wires them.

import { TabView } from '@aeco-dev/gui';
import { reportFailure, runFromUi } from './report.js';

// The arguments of a control that carries a value.
function valueArgs( bonsai, spec, value ) {

	const param = spec.param ?? bonsai.ops.get( spec.operation )?.params[ 0 ]?.name;
	const given = spec.value ? spec.value( value ) : value;
	return param ? { ...spec.args, [ param ]: given } : { ...spec.args };

}

// What a click does, from the context: a measure mode, fly, or select.
function pointerMode( context ) {

	if ( context.measure?.mode ) return `measure.${ context.measure.mode }`;
	return context.viewerFlags?.fly ? 'fly' : 'select';

}

// What a click on a plain button does.
function trigger( shell, spec ) {

	const { bonsai } = shell;
	if ( spec.panel ) return shell.panels.toggle( spec.panel );
	if ( spec.action ) return shell.actions.run( spec.action, spec.args );
	const context = bonsai.context.get();
	if ( spec.pointer ) return runFromUi( bonsai, 'pointer.set', { mode: pointerMode( context ) === spec.pointer ? 'select' : spec.pointer } );
	if ( spec.operation && spec.param && spec.state ) return runFromUi( bonsai, spec.operation, valueArgs( bonsai, spec, ! context.viewerFlags?.[ spec.state ] ) );
	if ( spec.operation ) return runFromUi( bonsai, spec.operation, spec.args ?? {} );

}

/**
 * Wire every control, and build the work-mode tabs. In the compact shell
 * the work modes sit in the bottom bar and the ribbon is a tray.
 */
export function bindRibbon( shell, ribbon, layout ) {

	const { bonsai } = shell;
	const toggles = [];

	function bindNode( spec ) {

		const el = document.getElementById( spec.id );
		if ( spec.type === 'RibbonGroup' ) {

			if ( el && spec.workMode ) el.dataset.workMode = spec.workMode;
			if ( el ) toggles.push( { el, workMode: spec.workMode } );
			for ( const child of spec.children ?? [] ) bindNode( child );
			return;

		}

		if ( ! el ) return;
		if ( spec.workMode ) {

			el.dataset.workMode = spec.workMode;
			toggles.push( { el, workMode: spec.workMode } );

		}

		if ( spec.type === 'Search' ) return bindRibbonSearch( shell, el, spec );
		if ( spec.type === 'Checkbox' ) return bindRibbonCheckbox( shell, el, spec );
		if ( spec.type === 'Dropdown' ) {

			el.addEventListener( 'change', () => runFromUi( bonsai, spec.operation, valueArgs( bonsai, spec, el.value ) ) );
			return;

		}

		if ( ! spec.operation && ! spec.action && ! spec.panel && ! spec.pointer ) return;
		el.type = 'button';
		el.addEventListener( 'click', () => trigger( shell, spec ) );
		const pressed = spec.pointer ? ( context ) => pointerMode( context ) === spec.pointer : spec.param && spec.state ? ( context ) => Boolean( context.viewerFlags?.[ spec.state ] ) : null;
		if ( pressed ) bonsai.context.subscribe( pressed, ( on ) => el.classList.toggle( 'selected', on ), { immediate: true } );

	}

	for ( const spec of ribbon.buttons ) bindNode( spec );

	const bar = document.getElementById( 'WorkModeBar' );
	const workModes = new TabView();
	workModes.setId( 'RibbonWorkModes' );
	workModes.addClass( 'RibbonWorkModes' );

	for ( const mode of ribbon.workModes ) {

		workModes.addTab( mode.id, mode.name, [] );
		const tab = workModes.tabs.find( ( item ) => item.dom.id === mode.id );
		tab?.onClick( () => {

			const openTray = shell.workMode !== mode.id || ! layout.isRibbonOpen();
			setWorkMode( mode.id );
			if ( layout.isCompact() ) {

				if ( openTray ) layout.openRibbon();
				else layout.closeRibbon();

			}

		} );

	}

	workModes.panelsDiv.dom.style.display = 'none';
	bar?.appendChild( workModes.dom );

	function setWorkMode( id ) {

		shell.workMode = id;
		for ( const item of toggles ) item.el.hidden = Boolean( item.workMode ) && item.workMode !== id;
		if ( workModes.selected !== id ) workModes.select( id );

	}

	setWorkMode( ribbon.defaultWorkMode );
	return setWorkMode;

}

/** Enter in a Search runs the operation with the text. */
function bindRibbonSearch( shell, el, spec ) {

	const input = el.querySelector( 'input' );
	const submit = () => {

		const value = input.value.trim();
		if ( ! value || ! spec.operation ) return;
		shell.bonsai.ops.run( spec.operation, valueArgs( shell.bonsai, spec, value ) ).then( () => input.setCustomValidity( '' ), ( error ) => {

			if ( error?.name === 'AbortError' ) return;
			input.setCustomValidity( error?.message || 'Not found' );
			input.reportValidity();

		} );

	};

	input.addEventListener( 'keydown', ( event ) => {

		if ( event.key !== 'Enter' ) return;
		event.preventDefault();
		submit();

	} );
	input.addEventListener( 'input', () => input.setCustomValidity( '' ) );

}

/** A change of a Checkbox passes the checked value. */
function bindRibbonCheckbox( shell, el, spec ) {

	const input = el.querySelector( 'input' );
	input.addEventListener( 'change', () => {

		const want = input.checked;
		shell.bonsai.ops.run( spec.operation, valueArgs( shell.bonsai, spec, want ) ).catch( ( error ) => {

			input.checked = ! want;
			reportFailure( shell.bonsai, spec.operation, error );

		} );

	} );

	// Keep the box in step with the viewer when a key press changes it.
	if ( spec.state ) {

		shell.bonsai.context.subscribe( ( context ) => context.viewerFlags?.[ spec.state ], ( on ) => {

			input.checked = Boolean( on );

		}, { immediate: true } );

	}

}

// PLUGIN RIBBONS

/**
 * A plugin's ribbon as shell groups: `{ tab, group, buttons }` is one group;
 * `{ tab, tabName, groups: [ { name, tab?, buttons } ] }` is several, and a
 * group may go to another work mode. A button is
 * { operation, args, icon, label } or { panel } or { action }.
 */
function pluginRibbon( plugin, bonsai ) {

	const ribbon = plugin.ribbon;
	if ( ! ribbon?.tab ) return { workModes: [], buttons: [] };
	const groups = ribbon.groups ?? [ { name: ribbon.group, buttons: ribbon.buttons ?? [] } ];
	const tabs = [ ...new Set( [ ribbon.tab, ...groups.map( ( group ) => group.tab ).filter( Boolean ) ] ) ];
	return {
		workModes: tabs.map( ( id ) => ( { id, name: id === ribbon.tab ? ribbon.tabName ?? id : id } ) ),
		buttons: groups.map( ( group, g ) => ( {
			id: `RG_plugin_${ plugin.id }_${ g }`,
			name: group.name ?? plugin.name ?? plugin.id,
			type: 'RibbonGroup',
			workMode: group.tab ?? ribbon.tab,
			children: ( group.buttons ?? [] ).map( ( item, index ) => ( {
				...item,
				id: item.id ?? `RB_plugin_${ plugin.id }_${ g }_${ index }`,
				name: item.label ?? item.name ?? ( item.operation ? bonsai.ops.get( item.operation )?.label : null ) ?? item.panel ?? item.action,
				type: item.type ?? 'Button',
				icon: item.icon ?? 'extension',
			} ) ),
		} ) ),
	};

}

function appendToRibbonBar( node, groups ) {

	if ( node.type === 'RibbonBar' ) return { ...node, children: [ ...( node.children ?? [] ), ...groups ] };
	if ( ! node.children ) return node;
	return { ...node, children: node.children.map( ( child ) => appendToRibbonBar( child, groups ) ) };

}

// The page configuration with every plugin's groups and work modes added.
export function withPluginRibbons( ui, ribbon, plugins, bonsai ) {

	const extra = plugins.map( ( plugin ) => pluginRibbon( plugin, bonsai ) );
	const groups = extra.flatMap( ( item ) => item.buttons );
	if ( ! groups.length ) return { ui, ribbon };
	const workModes = [ ...ribbon.workModes ];
	for ( const mode of extra.flatMap( ( item ) => item.workModes ) ) {

		if ( ! workModes.some( ( item ) => item.id === mode.id ) ) workModes.push( mode );

	}

	return {
		ui: { ...ui, WorldComponent: appendToRibbonBar( ui.WorldComponent, groups ) },
		ribbon: { ...ribbon, workModes, buttons: [ ...ribbon.buttons, ...groups ] },
	};

}
