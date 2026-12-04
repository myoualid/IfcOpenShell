// This file was generated with the assistance of an AI coding tool.
//
// The gui and layout widgets the shell uses, with the types their
// declarations leave out. The rest of the shell imports them from here,
// never from @aeco-dev/gui or @aeco-dev/layout.

import * as gui from '@aeco-dev/gui';
import * as layout from '@aeco-dev/layout';

export { Badge, Caption, Checkbox, InputSearch, Kbd, LabeledBoxItem, StackPanel, StatusBar, SummaryCard, Text } from '@aeco-dev/gui';
export type { Control } from '@aeco-dev/gui';
export { Layout, World } from '@aeco-dev/layout';
export type { LayoutPosition } from '@aeco-dev/layout';

type Styles = Record<string, string>;

// The widgets gui.js has and its declarations do not.
const undeclared = gui as unknown as Record<'InputList' | 'InputColor' | 'InputNumber' | 'Tooltip', unknown>;

export interface Operator extends gui.Operator {
	setTooltip( text: string ): Operator;
}

export const Operator = gui.Operator as unknown as new ( icon?: string ) => Operator;

export interface TabView extends gui.TabView {
	tabs: gui.Control[];
	panelsDiv: gui.Control;
	selected: string | null;
}

export const TabView = gui.TabView as unknown as new () => TabView;

export interface InputDropdown extends gui.InputDropdown {
	setOptions( options: Record<string, string> ): InputDropdown;
}

export const InputDropdown = gui.InputDropdown as unknown as new () => InputDropdown;

export interface FloatingDialog extends gui.Control {
	readonly isActive: boolean;
	onShow: ( () => void ) | null;
	onHide: ( () => void ) | null;
	content( body: gui.Control ): FloatingDialog;
	setTitle( title: string ): FloatingDialog;
	show(): FloatingDialog;
	hide(): FloatingDialog;
	toggle(): FloatingDialog;
}

export const FloatingDialog = gui.FloatingDialog as unknown as new ( options: { title: string, icon?: string, panelStyles?: Styles } ) => FloatingDialog;

export type InputList = gui.Control;

export const InputList = undeclared.InputList as new () => InputList;

export interface InputColor extends gui.Control {
	getValue(): string;
	setValue( value: string ): InputColor;
}

export const InputColor = undeclared.InputColor as new () => InputColor;

export interface InputNumber extends gui.Control {
	dom: HTMLInputElement;
	setValue( value: number ): InputNumber;
	setPrecision( digits: number ): InputNumber;
	setStep( step: number ): InputNumber;
	setNudge( nudge: number ): InputNumber;
}

export const InputNumber = undeclared.InputNumber as new ( value?: number ) => InputNumber;

export interface Tooltip {
	attachTo( control: gui.Control ): Tooltip;
}

export const Tooltip = undeclared.Tooltip as new ( text: string ) => Tooltip;

export interface CollapsiblePanel extends gui.Control {
	expand(): CollapsiblePanel;
}

export const CollapsiblePanel = gui.CollapsiblePanel as unknown as new ( options: { title: string, actions?: gui.Control[], collapsed?: boolean, className?: string } ) => CollapsiblePanel;

export type GridRows = Record<string, { label: string, value: string }>;

export interface PropertyGrid extends gui.Control {
	setRows( rows: GridRows ): PropertyGrid;
}

export const PropertyGrid = gui.PropertyGrid as unknown as new ( options: { rows: GridRows, emptyText?: string, title?: string } ) => PropertyGrid;

/** The options a TreeView and a NavigationList share: how to read an item. */
export interface HierarchyOptions<T> {
	getLabel( item: T ): string;
	getChildren( item: T ): T[];
	emptyMessage?: string;
	onItemClick?( item: T, view: unknown, event?: MouseEvent ): void;
	renderItem?( item: T, view: Hierarchy<T>, depth?: number ): gui.Control;
}

export interface Hierarchy<T> extends gui.Control {
	panel: gui.Control;
	rootData: T | T[] | null;
	emptyMessage: string;
	setData( data: T | T[] | null ): void;
	refresh(): void;
	defaultRenderItem( item: T, view: Hierarchy<T>, depth?: number ): gui.Control;
}

export interface TreeView<T> extends Hierarchy<T> {
	expandedIds: Set<string>;
	setSelected( item: T | null ): void;
}

export const TreeView = gui.TreeView as unknown as new <T>( options: HierarchyOptions<T> & { getId( item: T ): string, expandRoot?: boolean } ) => TreeView<T>;

export interface NavigationList<T> extends Hierarchy<T> {
	currentData: T | null;
	showPath( items: T[] ): void;
}

export const NavigationList = gui.NavigationList as unknown as new <T>( options: HierarchyOptions<T> & { getTitle( item: T ): string, autoNavigate?: boolean, onNavigate?( item: T | null ): void } ) => NavigationList<T>;

export type LayoutPanel = layout.Panel;

export const LayoutPanel = layout.Layout.Panel as unknown as new ( options: layout.LayoutPanelOptions & { layout: layout.Layout, panelStyles?: Styles } ) => layout.Panel;
