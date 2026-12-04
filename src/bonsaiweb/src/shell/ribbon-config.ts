// This file was generated with the assistance of an AI coding tool.
//
// The ribbon as data: the groups and work modes plugins add to the page's
// configuration, the arguments a control sends, and the pointer mode a
// pointer button shows. ribbon.ts wires the controls the gui built.

import { findOperation } from '../catalog/catalog.js';
import type { Operation } from '../catalog/operation.js';
import type { Current, Project } from '../project/types.js';
import type { PluginDefinition, RibbonConfig, RibbonControl, RibbonGroup, UiConfig, WorkMode, WorldNode } from './types.js';

// The arguments of a control that carries a value: the value as `param`, or
// as the operation's first parameter.
export function valueArgs( operation: Operation | null, control: RibbonControl, value: unknown ): Record<string, unknown> {

	const param = control.param ?? Object.keys( operation?.params ?? {} )[ 0 ];
	const given = control.value ? control.value( value ) : value;
	return param ? { ...control.args, [ param ]: given } : { ...control.args };

}

// What a click does now: a measure mode, fly or select.
export function pointerMode( current: Current ): string {

	if ( current.measure?.mode ) return `measure.${ current.measure.mode }`;
	return current.viewerFlags?.fly ? 'fly' : 'select';

}

// A plugin's ribbon as groups of the page's ribbon.
async function pluginRibbon( project: Project, plugin: PluginDefinition ): Promise<{ workModes: WorkMode[], groups: RibbonGroup[] }> {

	const ribbon = plugin.ribbon;
	if ( ! ribbon?.tab ) return { workModes: [], groups: [] };
	const groups = ribbon.groups ?? [ { name: ribbon.group, buttons: ribbon.buttons ?? [] } ];
	const tabs = [ ...new Set( [ ribbon.tab, ...groups.map( ( group ) => group.tab ).filter( ( tab ): tab is string => Boolean( tab ) ) ] ) ];
	const labelOf = async ( id: string | undefined ): Promise<string | undefined> => ( id ? ( await findOperation( project, id ) )?.label : undefined );
	return {
		workModes: tabs.map( ( id ) => ( { id, name: id === ribbon.tab ? ribbon.tabName ?? id : id } ) ),
		groups: await Promise.all( groups.map( async ( group, g ) => ( {
			id: `RG_plugin_${ plugin.id }_${ g }`,
			type: 'RibbonGroup' as const,
			name: group.name ?? plugin.name ?? plugin.id,
			workMode: group.tab ?? ribbon.tab,
			children: await Promise.all( group.buttons.map( async ( item, index ): Promise<RibbonControl> => ( {
				...item,
				id: item.id ?? `RB_plugin_${ plugin.id }_${ g }_${ index }`,
				type: item.type ?? 'Button',
				name: item.label ?? await labelOf( item.operation ) ?? item.panel ?? item.action ?? '',
				icon: item.icon ?? 'extension',
			} ) ) ),
		} ) ) ),
	};

}

function appendToRibbonBar( node: WorldNode, groups: RibbonGroup[] ): WorldNode {

	if ( node.type === 'RibbonBar' ) return { ...node, children: [ ...( node.children ?? [] ), ...groups ] };
	if ( ! node.children ) return node;
	return { ...node, children: node.children.map( ( child ) => ( child.type === 'RibbonGroup' ? child : appendToRibbonBar( child as WorldNode, groups ) ) ) };

}

// The page's configuration with every plugin's groups and work modes added.
export async function withPluginRibbons( project: Project, ui: UiConfig, ribbon: RibbonConfig, plugins: readonly PluginDefinition[] ): Promise<{ ui: UiConfig, ribbon: RibbonConfig }> {

	const extra = await Promise.all( plugins.map( ( plugin ) => pluginRibbon( project, plugin ) ) );
	const groups = extra.flatMap( ( item ) => item.groups );
	if ( ! groups.length ) return { ui, ribbon };
	const workModes = [ ...ribbon.workModes ];
	for ( const mode of extra.flatMap( ( item ) => item.workModes ) ) if ( ! workModes.some( ( item ) => item.id === mode.id ) ) workModes.push( mode );
	return {
		ui: { ...ui, WorldComponent: appendToRibbonBar( ui.WorldComponent, groups ) },
		ribbon: { ...ribbon, workModes, buttons: [ ...ribbon.buttons, ...groups ] },
	};

}
