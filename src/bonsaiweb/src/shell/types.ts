// This file was generated with the assistance of an AI coding tool.
//
// The data of the shell: the GUI around a context. A shell is a record, as
// a context is; the functions of this folder take it.

import type { Dock, Workspace, WorkspaceOptions } from './gui.js';
import type { FileEntry } from '../context/files/ifcfed.js';
import type { Operation, OperationInfo } from '../context/operation.js';
import type { Context } from '../context/types.js';
import type { SubscribeOptions } from '../context/context.js';
import type { Storage } from '../storage/storages.js';

// THE RIBBON

/**
 * A ribbon control does one thing:
 *
 * - `operation: fitAll, args: [ … ]` runs an operation with these arguments
 * - `action: 'save'` runs a shell action
 * - `panel: 'settings'` shows or hides a panel
 *
 * A Checkbox or Search gives its value to `value`, which returns the
 * arguments of the operation. A control with `pressed` shows what it
 * returns, and a button gives `value` its opposite. A failure goes to the
 * footer.
 */
export interface RibbonControl {
	id: string;
	type: 'Button' | 'Checkbox' | 'Search';
	name?: string;
	icon?: string;
	operation?: Operation;
	/** the arguments of the operation (a list), or of the action */
	args?: unknown;
	/** the arguments of the operation (a list) from the value of the control */
	value?: ( value: unknown ) => unknown[];
	/** whether the control shows pressed, from the context */
	pressed?: ( context: Context ) => boolean;
	action?: string;
	panel?: string;
	placeholder?: string;
	title?: string;
}

/**
 * A category of the ribbon; `name` is the label under it. It shows in the
 * work mode `workMode`, or in each work mode with none.
 */
export interface RibbonGroup {
	id: string;
	type: 'RibbonGroup';
	name: string;
	workMode?: string;
	children: RibbonControl[];
}

/** A tab of the ribbon: its groups show when it is the work mode. */
export interface WorkMode {
	id: string;
	name: string;
}

/** The ribbon: its work modes, the one it opens on, and its groups. */
export interface RibbonConfig {
	workModes: WorkMode[];
	defaultWorkMode: string;
	buttons: RibbonGroup[];
}

/**
 * What createShell() takes: the ribbon, the sizes of the docks, and the
 * behaviour of the page. Each one has a default.
 */
export interface ShellOptions {
	/** the default is defaultRibbon */
	ribbon?: RibbonConfig;
	/** the sizes of the docks, and the panel a small screen shows first (workspace() of the gui, shell/gui.ts). The default shows the properties first */
	layout?: WorkspaceOptions;
	/** the URL of an image for the footer */
	logo?: string;
	/** the page title; a • marks unsaved changes */
	title?: string;
	/** Ctrl+Z / Y / S / O; on by default */
	keyboard?: boolean;
	/** ask before leaving with unsaved changes; on by default */
	confirmUnload?: boolean;
}

// THE PANELS

/** Where a docked panel goes. */
export interface PanelSpec {
	position: Dock;
	label: string;
	icon: string;
	title?: string;
	/** false: mounted hidden, shown from the Panels dialog */
	autoShow?: boolean;
}

/**
 * A panel in a floating dialog. A ribbon button with `panel: id` shows
 * whether it is open.
 */
export interface DialogSpec {
	title: string;
	icon: string;
	width?: string;
	maxHeight?: string;
}

/** What a panel's mount() gets. watch() and onCleanup() end with the panel. */
export interface PanelTools {
	context: Context;
	shell: Shell;
	/** calls fn with the context; a failure is reported and resolves undefined */
	run<A extends unknown[], R>( operation: ( ( context: Context, ...args: A ) => R ) & OperationInfo, ...args: A ): Promise<Awaited<R> | undefined>;
	/** subscribe() for the life of the panel: calls fn when what selector picks changes */
	watch<T>( selector: ( context: Context ) => T, fn: ( next: T, previous: T | undefined ) => void, options?: SubscribeOptions<T> ): void;
	/** runs fn when the panel is destroyed */
	onCleanup( fn: () => void ): void;
}

/**
 * What mount() returns. `root` is the element the shell docks or puts in a
 * dialog. With no root, the panel draws itself (over the viewport, in the
 * footer).
 */
export interface MountedPanel {
	root?: HTMLElement | null;
	/** shell.panels request( id, data ) hands it data */
	request?( data: Record<string, unknown> ): void;
	/** the dialog opened */
	shown?(): void;
	/** the panel is removed; what it made outside its root goes */
	destroy?(): void;
}

/**
 * A panel: its id, where it shows, and mount(), which draws it. definePanel()
 * checks one.
 */
export interface PanelDefinition {
	id: string;
	spec?: PanelSpec;
	dialog?: DialogSpec;
	/** draws the panel; watch() and onCleanup() end with it */
	mount( tools: PanelTools ): MountedPanel | void;
}

/**
 * Loads a panel module: `() => import( './panel.js' )`. A panel's code
 * loads only when the shell mounts it.
 */
export type PanelLoader = () => Promise<{ default: PanelDefinition }>;

/**
 * Where a mounted panel shows: a docked panel, a dialog, or nowhere.
 *
 * @internal
 */
export interface PanelHost {
	visible(): boolean;
	show( show: boolean ): void;
	destroy(): void;
}

/**
 * A mounted panel, in shell.panels.
 *
 * @internal
 */
export interface PanelEntry {
	definition: PanelDefinition;
	mounted: MountedPanel;
	host: PanelHost | null;
	cleanups: Array<() => void>;
	/** the plugin that gave it, or null */
	owner: string | null;
}

// THE PLUGINS

/** A drop that carries something other than files: [ drag type, parse( text ) ]. */
export type DropType = [ string, ( text: string ) => DropPayload | null ];

/**
 * What a drop gives: the files, the entries of a dropped folder, or what a
 * drop type parsed.
 */
export interface DropPayload {
	file?: File;
	files?: File[];
	entries?: FileEntry[];
	label?: string;
	[ key: string ]: unknown;
}

/**
 * A button a plugin adds to the ribbon. It runs `operation` with `args`,
 * shows or hides `panel`, or runs the shell's `action`.
 */
export interface PluginRibbonButton {
	operation?: Operation;
	args?: unknown;
	panel?: string;
	action?: string;
	icon?: string;
	label?: string;
	id?: string;
	type?: RibbonControl[ 'type' ];
}

/**
 * `{ tab, group, buttons }` is one group; `{ tab, tabName, groups }` is
 * several, and a group may go to another work mode.
 */
export interface PluginRibbon {
	tab: string;
	tabName?: string;
	group?: string;
	buttons?: PluginRibbonButton[];
	groups?: Array<{ name?: string, tab?: string, buttons: PluginRibbonButton[] }>;
}

/**
 * A plugin: what it saves, its panels, its ribbon buttons, the drops it takes,
 * and setup(). definePlugin() checks one; showContext() mounts it.
 */
export interface PluginDefinition<S = unknown> {
	id: string;
	name?: string;
	/** the data the plugin keeps in the context: plugins[ id ], with this version */
	data?: { version: number, initial: S };
	panels?: PanelLoader[];
	ribbon?: PluginRibbon;
	/** the drops it takes */
	drop?: {
		/** the drag types it reads besides files */
		types?: DropType[],
		/** takes a drop; true when it did, so the shell does not open it */
		handle?( payload: DropPayload, context: Context ): boolean,
	};
	/** once its panels are up; returns what undoes it */
	setup?( args: { context: Context, shell: Shell } ): ( () => void ) | void;
}

// THE SHELL

/** What showContext() takes besides the shell and the context. */
export interface ShowOptions {
	plugins?: PluginDefinition[];
	/** where Save writes and Open reads; with none, Save downloads a zip */
	storage?: Storage | null;
	/** the panels besides the plugins'; BUILT_IN_PANELS by default */
	panels?: readonly PanelLoader[];
}

/**
 * A command of the shell, by name in shell.actions: open, save, undo… runAction()
 * runs one.
 */
export type Action = ( args?: Record<string, unknown> ) => unknown;

/** The progress bar in the footer. */
export interface Progress {
	/** ratio 0 to 1, or null while the end is not known */
	show( message: string, ratio?: number | null ): void;
	/** a last message, then the bar hides */
	settle( message: string, delay?: number ): void;
}

/**
 * The GUI around a context, as createShell() made it. Pass it to the shell
 * functions; its fields are for reading.
 */
export interface Shell {
	options: ShellOptions;
	/** the page: its ribbon, docks, viewport and footer (workspace() of the gui, shell/gui.ts) */
	workspace: Workspace;
	/** where the viewer draws: createEngine( shell.canvas ) */
	canvas: HTMLElement;
	progress: Progress;
	/** the ribbon with the plugins' groups */
	ribbon: RibbonConfig;
	/** @internal the element of each ribbon control, by its id */
	controls: Map<string, HTMLElement>;
	/** @internal by panel id */
	panels: Map<string, PanelEntry>;
	/** @internal by action name: open, save, saveAs, new, snapshot, exportModel, undo, redo, panels */
	actions: Map<string, Action>;
	/** the context showContext() shows, and where it saves */
	context: Context | null;
	storage: Storage | null;
	plugins: PluginDefinition[];
	/** @internal what destroyShell() undoes */
	cleanups: Array<() => void>;
}
