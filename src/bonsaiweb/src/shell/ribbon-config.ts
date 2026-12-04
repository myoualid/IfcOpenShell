// This file was generated with the assistance of an AI coding tool.
//
// The ribbon as data: the groups and work modes plugins add to the page's
// configuration, and the pointer mode a pointer button shows. ribbon.ts
// wires the controls the gui built.

import type { Current } from '../project/types.js';
import type { PluginDefinition, RibbonConfig, RibbonControl, RibbonGroup, UiConfig, WorkMode, WorldNode } from './types.js';

/** What a click does now: a measure mode, fly or select. */
export function pointerMode( current: Current ): string {

	if ( current.measure?.mode ) return `measure.${ current.measure.mode }`;
	return current.viewerFlags?.fly ? 'fly' : 'select';

}

// A plugin's ribbon as groups of the page's ribbon.
function pluginRibbon( plugin: PluginDefinition ): { workModes: WorkMode[], groups: RibbonGroup[] } {

	const ribbon = plugin.ribbon;
	if ( ! ribbon?.tab ) return { workModes: [], groups: [] };
	const groups = ribbon.groups ?? [ { name: ribbon.group, buttons: ribbon.buttons ?? [] } ];
	const tabs = [ ...new Set( [ ribbon.tab, ...groups.map( ( group ) => group.tab ).filter( ( tab ): tab is string => Boolean( tab ) ) ] ) ];
	return {
		workModes: tabs.map( ( id ) => ( { id, name: id === ribbon.tab ? ribbon.tabName ?? id : id } ) ),
		groups: groups.map( ( group, g ) => ( {
			id: `RG_plugin_${ plugin.id }_${ g }`,
			type: 'RibbonGroup' as const,
			name: group.name ?? plugin.name ?? plugin.id,
			workMode: group.tab ?? ribbon.tab,
			children: group.buttons.map( ( item, index ): RibbonControl => ( {
				...item,
				id: item.id ?? `RB_plugin_${ plugin.id }_${ g }_${ index }`,
				type: item.type ?? 'Button',
				name: item.label ?? item.operation?.label ?? item.panel ?? item.action ?? '',
				icon: item.icon ?? 'extension',
			} ) ),
		} ) ),
	};

}

function appendToRibbonBar( node: WorldNode, groups: RibbonGroup[] ): WorldNode {

	if ( node.type === 'RibbonBar' ) return { ...node, children: [ ...( node.children ?? [] ), ...groups ] };
	if ( ! node.children ) return node;
	return { ...node, children: node.children.map( ( child ) => ( child.type === 'RibbonGroup' ? child : appendToRibbonBar( child as WorldNode, groups ) ) ) };

}

/** The page's configuration with every plugin's groups and work modes added. */
export function withPluginRibbons( ui: UiConfig, ribbon: RibbonConfig, plugins: readonly PluginDefinition[] ): { ui: UiConfig, ribbon: RibbonConfig } {

	const extra = plugins.map( pluginRibbon );
	const groups = extra.flatMap( ( item ) => item.groups );
	if ( ! groups.length ) return { ui, ribbon };
	const workModes = [ ...ribbon.workModes ];
	for ( const mode of extra.flatMap( ( item ) => item.workModes ) ) if ( ! workModes.some( ( item ) => item.id === mode.id ) ) workModes.push( mode );
	return {
		ui: { ...ui, WorldComponent: appendToRibbonBar( ui.WorldComponent, groups ) },
		ribbon: { ...ribbon, workModes, buttons: [ ...ribbon.buttons, ...groups ] },
	};

}
