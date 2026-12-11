// This file was generated with the assistance of an AI coding tool.
//
// The ribbon as data: the groups and work modes plugins add to the page's
// configuration. ribbon.ts makes the controls.

import type { PluginDefinition, RibbonConfig, RibbonControl, RibbonGroup, WorkMode } from './types.js';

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

/**
 * The ribbon of the page, with the groups and the work modes of each plugin
 * after its own.
 */
export function withPluginRibbons( ribbon: RibbonConfig, plugins: readonly PluginDefinition[] ): RibbonConfig {

	const extra = plugins.map( pluginRibbon );
	const workModes = [ ...ribbon.workModes ];
	for ( const mode of extra.flatMap( ( item ) => item.workModes ) ) if ( ! workModes.some( ( item ) => item.id === mode.id ) ) workModes.push( mode );
	return { ...ribbon, workModes, buttons: [ ...ribbon.buttons, ...extra.flatMap( ( item ) => item.groups ) ] };

}
