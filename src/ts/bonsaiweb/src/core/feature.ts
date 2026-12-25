// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import type { Federation, FederationModel } from 'ifcopenshell/toolkit/federation';
import type { Eye, Point2, UiEvents, UiParts } from 'ui-kit';
import type { Look } from '../model/shapes.js';
import type { Fields } from './input.js';
import type { Session } from './session.js';
import type { Signal } from './signal.js';

export interface Given { name: string; bytes: Uint8Array }

/** A folder of the person, with the IFC files and the projects in it. Paths start at the folder. */
export interface Folder {
	name: string;
	paths: readonly string[];
	read( path: string ): Promise<Uint8Array<ArrayBuffer>>;
	/** When the file was changed: another program can do that too. */
	modified( path: string ): Promise<number>;
	write( path: string, data: string | Uint8Array<ArrayBuffer> ): Promise<void>;
}

/** Where a project is kept: its folder, the path of the .ifcfed file in it, and what that file holds. */
export interface Place { folder: Folder; path: string; saved: Federation; warnings: readonly string[] }

/** What the app asks of the place that it runs in. A page has pickers and a view for it, and a test has almost nothing. */
export interface Host {
	/** A file that the person chooses, or null when they do not. `kinds` is like ".ifc,.bcf". */
	ask( kinds: string ): Promise<Given | null>;
	/** A folder that the person chooses, to read and to write. */
	folder(): Promise<Folder | null>;
	/** One of some answers. */
	choose( question: string, answers: readonly string[] ): Promise<string>;
	/** A file for the person to keep. */
	give( name: string, data: string | Uint8Array<ArrayBuffer> ): void;
	/** Whether the person agrees to something that cannot be taken back. */
	agree( question: string ): Promise<boolean>;
	/** Where the person looks from, and a picture of what they see. */
	eye(): Promise<Eye>;
	picture(): Promise<Uint8Array | undefined>;
	look( eye: Eye ): void;
	/** Turns the view to what is selected. */
	frame(): void;
	/** Shows these elements only, or all of them with null. */
	only( ids: readonly string[] | null ): void;
}

/** BonsaiWeb without a page. */
export interface App {
	readonly host: Host;
	/** The models that belong together, as the .ifcfed file has them. A single file is a project of one model. */
	readonly federation: Signal<Federation>;
	/** The models that are open, by their id in the project. */
	readonly sessions: Signal<ReadonlyMap<string, Session>>;
	/** The id of the model that the tools and the panels work on. */
	readonly active: Signal<string>;
	/** Of the active model. */
	readonly session: Session;
	readonly place: Signal<Place | null>;
	readonly unsaved: boolean;
	/** The GlobalId of the storey that new elements go to, in the active model. */
	readonly storey: Signal<string>;
	/** What the view shows of each element. */
	readonly look: Signal<Look>;
	/** Elements that have another colour for now, such as two that clash. */
	readonly colours: Signal<ReadonlyMap<string, string>>;
	readonly tool: Signal<{ tool: Tool, state: unknown } | null>;
	/** The panel that is open, or nothing. */
	readonly panel: Signal<string>;
	/** What the app works on, for the person who waits for it. */
	readonly busy: Signal<string>;
	/** All that the app can do. A page adds what it does with its view. */
	readonly actions: Action[];
	/** Goes on with another project. */
	open( federation: Federation, sessions: ReadonlyMap<string, Session>, place?: Place | null ): void;
	/** Opens a model of the project, and adds it when it is new. */
	join( model: FederationModel, file: File ): void;
	/** Makes a model that is open the active one. */
	use( id: string ): void;
	/** Runs an action and gives what it made, as plain data. An error says what is wrong. */
	run( id: string, input?: Record<string, unknown> ): unknown;
	/** Runs the action of this key, if there is one and it is not off. */
	press( key: string ): boolean;
	/** A click or a move in the view goes to the tool that is on. */
	point( event: ToolEvent ): void;
	/** Runs something that takes long, and says so before it starts. */
	work<T>( name: string, run: () => T | Promise<T> ): Promise<T>;
}

/** One thing that the app can do. A button, a key, a tool, a script and an AI all run the same one. */
export interface Action {
	id: string;
	/** With it, there is a button. */
	label?: string;
	/** Where the button is: with the files, the lists, the view, the tools, the selection or the app. */
	bar?: 'file' | 'lists' | 'view' | 'tools' | 'act' | 'app';
	icon?: string;
	/** The label shows on the button. */
	text?: boolean;
	/** A line before the button. */
	split?: boolean;
	help?: string;
	key?: string;
	/** What it does and gives. With it, an AI may use the action. */
	about?: string;
	/** What it needs. */
	input?: Fields;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	run( app: App, input: any ): unknown;
	isEnabled?( app: App ): boolean;
	isOn?( app: App ): boolean;
}

/** `at` is on the storey, in metres, and `on` is the element that a click hits, with the place there. */
export interface ToolEvent { type: 'move' | 'click'; at: Point2; on?: { id: string, at: Point2 } | null }

/** What clicks in the view mean while it is on. `next` is pure: it draws nothing and edits nothing. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface Tool<State = any, Done = any> {
	id: string;
	start: State;
	next( state: State, event: ToolEvent ): { state: State, done?: Done };
	line( state: State ): readonly Point2[];
	/** What to do now, or how long it is. */
	say( state: State ): string;
	finish( app: App, done: Done ): unknown;
}

/** One part of a panel: what goes into it, and what happens when a person uses it. */
export type Block = {
	[ Tag in keyof UiParts ]: {
		tag: Tag;
		set: UiParts[ Tag ];
		onAction?( id: string ): unknown;
		onChange?( change: UiEvents[ 'ui-change' ] ): unknown;
		onRow?( id: string ): unknown;
	}
}[ keyof UiParts ] | { tag: 'p', set: { textContent: string } } | { tag: 'img', set: { src: string, alt: string } };

/** A list beside the model. `show` gives plain data. It runs again after each step in the file, and when a signal that it read changes. */
export interface Panel {
	id: string;
	title: string;
	/** With it, there is a button. Without it, the panel opens by itself. */
	icon?: string;
	/** It has a table, which needs more room. */
	wide?: boolean;
	show( app: App ): Block[];
}

/** What one folder of `features` adds. */
export interface Feature { actions?: Action[]; panel?: Panel }
