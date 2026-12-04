// This file was generated with the assistance of an AI coding tool.
//
// Types of @aeco-dev/bonsaiweb/full: the headless library plus the shell.

import type { Bonsai, StateView } from './index.js';

export * from './index.js';

/** The GUI around a session: layout, ribbon, panels, actions, shortcuts. */
export declare class Shell {
	constructor( bonsai: Bonsai, options: { ui: unknown; ribbon: unknown; [ key: string ]: unknown } );
	readonly bonsai: Bonsai;
	readonly panels: { toggle( id: string, open?: boolean ): void; request( id: string, data?: unknown ): void };
	readonly actions: ShellActions;
	destroy(): void;
}

/** What the shell does that is not an operation: open, save, saveAs, new, snapshot, exportModel, undo, redo, panels. */
export interface ShellActions {
	/** Adds an action, or replaces one. */
	add( name: string, fn: ( args?: any ) => unknown ): void;
	has( name: string ): boolean;
	/** Runs an action. Throws for an unknown name; a failure is logged. */
	run( name: string, args?: unknown ): Promise<unknown>;
	/** True when nothing is unsaved, or the user accepts to lose it. */
	confirmDiscard(): boolean;
}

/** The base of a docked panel. It follows the state with watch(), undone by destroy(). */
export declare class Panel {
	constructor( context: { bonsai: Bonsai; shell: Shell } );
	readonly bonsai: Bonsai;
	readonly shell: Shell;
	/** fn( value, previous ) when the selected part changes; arrays compare item by item. */
	watch<T>( selector: ( view: StateView ) => T, fn: ( next: T, previous: T ) => void, options?: { equals?: ( a: T, b: T ) => boolean; immediate?: boolean } ): void;
	/** Runs an operation and reports a failure on the console. */
	run( id: string, args?: Record<string, unknown> ): unknown;
	destroy(): void;
}

/** Reports a failure that has no caller: a cancel says nothing, any other goes to the `error` signal. */
export declare function reportFailure( bonsai: Bonsai, source: string, error: unknown ): void;
/** Runs an operation for the GUI: resolves with its result, or with undefined once a failure is reported. */
export declare function runFromUi( bonsai: Bonsai, id: string, args?: Record<string, unknown> ): Promise<unknown>;

export declare const gui: any;
