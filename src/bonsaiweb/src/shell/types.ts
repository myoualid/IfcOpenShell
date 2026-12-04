// This file was generated with the assistance of an AI coding tool.
//
// The data of the shell: the GUI around a project. A shell is a record, as
// a project is; the functions of this folder take it.
//
//   const shell = createShell( document.body, { ui, ribbon } );
//   const engine = await createEngine( shell.canvas );
//   const project = createProject( engine );
//   await showProject( shell, project, { plugins: [ counts ] } );

import type { Control } from '@aeco-dev/gui';
import type { Layout, LayoutOptions, LayoutPosition, World } from '@aeco-dev/layout';
import type { FileEntry } from '../project/files/ifcfed.js';
import type { Operation, RunArgs } from '../operations/operation.js';
import type { Project } from '../project/types.js';
import type { SubscribeOptions } from '../project/project.js';
import type { Storage } from '../storage/storages.js';

// THE RIBBON

/**
 * A ribbon control does one thing:
 *
 * - `operation: view.fitAll, args: { … }` runs an operation
 * - `pointer: 'measure.length'` sets what a click does, or goes back to select
 * - `action: 'save'` runs a shell action
 * - `panel: 'settings'` shows or hides a panel
 *
 * A Checkbox, Dropdown or Search gives its value to `value`, which returns
 * the arguments of the operation. A button with `state` shows that viewer
 * flag and gives `value` its opposite. A failure goes to the footer.
 */
export interface RibbonControl {
	id: string;
	type: 'Button' | 'Checkbox' | 'Search' | 'Dropdown';
	name?: string;
	icon?: string;
	workMode?: string;
	operation?: Operation<unknown>;
	/** the arguments of the operation or of the action */
	args?: unknown;
	/** the arguments of the operation from the value of the control */
	value?: ( value: unknown ) => unknown;
	state?: string;
	pointer?: string;
	action?: string;
	panel?: string;
	placeholder?: string;
	title?: string;
}

/** A category of the ribbon; `name` is the label under it. */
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

/** A node of the layout's World: the regions, the ribbon bar, the footer. */
export interface WorldNode {
	id: string;
	type?: string;
	name?: string;
	children?: Array<WorldNode | RibbonGroup>;
	[ key: string ]: unknown;
}

/**
 * The page layout: the World of regions and the layout options of
 * @aeco-dev/layout.
 */
export interface UiConfig {
	WorldComponent: WorldNode;
	layout: LayoutOptions;
}

/**
 * What createShell() takes: the layout, the ribbon, and the behaviour of the
 * page.
 */
export interface ShellOptions {
	ui: UiConfig;
	ribbon: RibbonConfig;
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
	position: LayoutPosition;
	label: string;
	icon: string;
	title?: string;
	group?: string;
	/** false: mounted hidden, shown from the Panels dialog */
	autoShow?: boolean;
}

/**
 * A panel in a floating dialog. The ribbon button `ribbonButton` shows
 * whether it is open.
 */
export interface DialogSpec {
	title: string;
	icon: string;
	width?: string;
	maxHeight?: string;
	ribbonButton?: string;
}

/** What a panel's mount() gets. watch() and onCleanup() end with the panel. */
export interface PanelContext {
	project: Project;
	shell: Shell;
	/** calls fn with the project; a failure is reported and resolves undefined */
	run<A, R>( operation: Operation<A, R>, ...args: RunArgs<A> ): Promise<R | undefined>;
	/** subscribe() for the life of the panel: calls fn when what selector picks changes */
	watch<T>( selector: ( project: Project ) => T, fn: ( next: T, previous: T | undefined ) => void, options?: SubscribeOptions<T> ): void;
	/** runs fn when the panel is destroyed */
	onCleanup( fn: () => void ): void;
}

/**
 * What mount() returns. With no root, the panel draws itself (over the
 * viewport, in the footer).
 */
export interface MountedPanel {
	root?: Control | null;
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
	/** draws the panel; watch() and onCleanup() of the context end with it */
	mount( context: PanelContext ): MountedPanel | void;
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
	operation?: Operation<unknown>;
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
 * and setup(). definePlugin() checks one; showProject() mounts it.
 */
export interface PluginDefinition<S = unknown> {
	id: string;
	name?: string;
	/** what the plugin keeps in the project file: saved.plugins[ id ] */
	saved?: { version: number, initial: S };
	panels?: PanelLoader[];
	ribbon?: PluginRibbon;
	/** the drops it takes */
	drop?: {
		/** the drag types it reads besides files */
		types?: DropType[],
		/** takes a drop; true when it did, so the shell does not open it */
		handle?( payload: DropPayload, project: Project ): boolean,
	};
	/** once its panels are up; returns what undoes it */
	setup?( context: { project: Project, shell: Shell } ): ( () => void ) | void;
}

// THE SHELL

/** What showProject() takes besides the shell and the project. */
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
 * The GUI around a project, as createShell() made it. Pass it to the shell
 * functions; its fields are for reading.
 */
export interface Shell {
	options: ShellOptions;
	world: World;
	layout: Layout;
	/** where the viewer draws: createEngine( shell.canvas ) */
	canvas: HTMLElement;
	footer: HTMLElement;
	progress: Progress;
	/** the ribbon with the plugins' groups */
	ribbon: RibbonConfig;
	workMode: string;
	/** @internal by panel id */
	panels: Map<string, PanelEntry>;
	/** @internal by action name: open, save, saveAs, new, snapshot, exportModel, undo, redo, panels */
	actions: Map<string, Action>;
	/** the project showProject() shows, and where it saves */
	project: Project | null;
	storage: Storage | null;
	plugins: PluginDefinition[];
	/** @internal what destroyShell() undoes */
	cleanups: Array<() => void>;
}
