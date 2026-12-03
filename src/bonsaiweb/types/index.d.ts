// This file was generated with the assistance of an AI coding tool.
//
// Types of @aeco-dev/bonsaiweb, the headless library. The operation arguments
// and the events come from the code (types/operations.d.ts, written by
// `npm run docs`); the rest is written here.
//
//   const bonsai = await createBonsai( { container: document.body } );
//   await bonsai.ops.run( 'object.setColor', { ids: [ guid ], color: '#ff0000' } );   // checked
//   bonsai.events.on( 'modelLoaded', ( payload ) => … );
//
// A plugin adds its operations, events and tools by augmenting the interfaces:
//
//   declare module '@aeco-dev/bonsaiweb' {
//       interface Operations { 'myPlugin.doIt': { count?: number } }
//       interface Tools { MyTool: typeof MyTool }
//   }
//

import type { CoreOperations, CoreEvents } from './operations.js';
import type {
	FilesTool, GeometryTool, IfcTool, MeasureTool, ModelsTool, SessionTool, ViewerTool,
} from './tool.js';

export type {
	FilesTool, GeometryTool, IfcTool, MeasureTool, ModelsTool, Opened, SessionTool, ViewerTool,
} from './tool.js';

// COMMANDS

/** The arguments of every operation, by id. Plugins add theirs. */
export interface Operations extends CoreOperations {}

/** The payload of every event, by name. Plugins add theirs. */
export interface Events extends CoreEvents {}

export type OperationId = keyof Operations & string;
export type EventName = keyof Events & string;

/** An operation id as a tool name for an agent: 'object.setColor' → 'object_setColor'. Only callTool takes it. */
export type ToolName<K extends string = OperationId> = K extends `${ infer D }.${ infer V }` ? `${ D }_${ V }` : never;

type DomainOf<K extends string> = K extends `${ infer D }.${ string }` ? D : never;
type VerbOf<K extends string, D extends string> = K extends `${ D }.${ infer V }` ? V : never;

/** The domains of bonsai.ops: every operation as a call, bonsai.ops.object.setColor( { ids, color } ). */
export type OperationCalls = {
	[ D in DomainOf<OperationId> ]: {
		[ V in VerbOf<OperationId, D> ]: ( ...args: ArgsOf<Extract<`${ D }.${ V }`, OperationId>> ) => RunResult
	}
};

/** No argument list when every argument is optional. */
type ArgsOf<K extends OperationId> = Record<string, never> extends Operations[ K ] ? [ args?: Operations[ K ] ] : [ args: Operations[ K ] ];

export type ErrorCode = 'ABORTED' | 'INVALID_ARGUMENT' | 'NOT_FOUND' | 'NOT_ALLOWED' | 'NO_TRANSACTION' | 'UNKNOWN_OPERATION' | 'FAILED';

export declare const ERROR_CODES: readonly ErrorCode[];

/** Why a run did not finish. name is 'AbortError' when code is ABORTED. */
export declare class BonsaiError extends Error {
	constructor( code: ErrorCode, message: string, options?: { cause?: unknown; operation?: string | null } );
	readonly code: ErrorCode;
	/** The id of the operation that rejected. */
	operation: string | null;
	toJSON(): { code: ErrorCode; message: string; operation: string | null };
}

/** A run resolves with what execute() returns, or rejects with a BonsaiError. */
export type RunResult<T = unknown> = Promise<T>;

/** What callTool gives an agent: JSON, never a throw. */
export type ToolResult<T = unknown> =
	| { ok: true; result: T }
	| { ok: false; error: { code: ErrorCode; message: string; operation: string | null } };

/** objectIds, or IFC GlobalIds. Used in the JSDoc typedef of an operation. */
export type Ids = Array<number | string>;

/** A colour, '#rrggbb'. Used in the JSDoc typedef of an operation. */
export type Color = string;

export type ParamType = 'string' | 'number' | 'boolean' | 'enum' | 'ids' | 'color' | 'object' | 'file' | 'array';

/**
 * One argument of an operation, as scripts/params.mjs writes it into a
 * params.js file from the JSDoc typedef <ClassName>Args.
 */
export interface Param {
	name: string;
	type: ParamType;
	description?: string;
	options?: readonly string[];
	properties?: Record<string, { type: string; description?: string; enum?: string[] }>;
	/** The JSON Schema of each item, for the type 'array'. */
	items?: Record<string, unknown>;
	optional?: boolean;
	default?: unknown;
}

export interface OperationEntry {
	id: string;
	/** The plugin that gives the operation; null for a built-in one. */
	plugin: string | null;
	label: string;
	description: string;
	kind: 'action' | 'query';
	undoable: boolean;
	params: Param[];
}

export interface Tool {
	name: string;
	operation: string;
	description: string;
	inputSchema: { type: 'object'; properties: Record<string, unknown>; required: string[] };
}

/**
 * The base class of every operation. An operation is a function of its
 * arguments (with their defaults) and of the session; it keeps
 * nothing on `this`.
 */
export declare class Operation {

	static id: string;
	static label: string;
	static description: string;
	static kind: 'action' | 'query';
	static undoable: boolean;
	/** false runs it outside the history: no transaction and no step (history.undo, history.redo). */
	static recorded: boolean;
	/** Set by typed() from the generated params.js. null: the arguments are not checked. */
	static params: Param[] | null;
	/** true to run; a string refuses and says why. */
	poll( args: Record<string, any>, bonsai: Bonsai ): true | string | false;
	/** Its result is what the run resolves with; a throw rejects the run with a BonsaiError. */
	execute( args: Record<string, any>, bonsai: Bonsai ): unknown;

}

export type OperationClass = typeof Operation;

/**
 * Gives each operation class its params, from a generated params.js (by id,
 * or by class name for a class made at run time). Throws when one is missing:
 * run npm run params.
 */
export declare function typed<T extends OperationClass[]>( operations: T, params: Record<string, Param[]> ): T;

/** The arguments of a run, checked against OperationClass.params, with the defaults. Throws INVALID_ARGUMENT. */
export declare function argumentsOf( OperationClass: OperationClass, args: Record<string, unknown>, name?: string ): Record<string, unknown>;
/** What poll() gave, as a BonsaiError (NOT_ALLOWED), or null when the operation may run. */
export declare function refusal( ready: unknown, name: string ): BonsaiError | null;
/** The error a run rejects with: a BonsaiError as it is, an AbortError as ABORTED, anything else as FAILED. */
export declare function toBonsaiError( error: unknown, operation?: string | null ): BonsaiError;

// TOOLS

/** bonsai.tool: the pure tools, the session tools and the tools of the plugins. */
export interface Tools {
	Element: typeof tool.Element;
	Pset: typeof tool.Pset;
	Spatial: typeof tool.Spatial;
	Aggregate: typeof tool.Aggregate;
	Project: typeof tool.Project;
	Doc: typeof tool.Doc;
	Ifc: IfcTool;
	Models: ModelsTool;
	Viewer: ViewerTool;
	Files: FilesTool;
	Geometry: GeometryTool;
	Measure: MeasureTool;
}

/** A tool of a plugin whose methods have no types. */
export interface PluginTool extends SessionTool {
	[ method: string ]: any;
}

/**
 * bonsai.ops: the operations of the session. Each domain is also a property,
 * so bonsai.ops.object.setColor( args ) is bonsai.ops.run( 'object.setColor', args ).
 * Undo and redo are the operations history.undo and history.redo; the size of
 * each stack is in bonsai.state, session.history.
 */
/** bonsai.history: the undo steps of the session. A page runs the operations history.undo and history.redo. */
export interface History {
	/** Adds a change made outside the document and the IFC files to the step of the running operation. */
	add( change: { undo(): unknown; redo(): unknown } ): void;
	/** Undoes the last step: the id of its operation, or null. The operation history.undo calls it. */
	undo(): string | null;
	redo(): string | null;
	/** Forgets every step. */
	clear(): void;
	/** The most steps kept. */
	limit: number;
}

/** bonsai.events: what happens and is not state. */
export interface EventHost {
	/** Subscribes. Returns the function that unsubscribes. */
	on<E extends EventName>( name: E, fn: ( payload: Events[ E ] ) => void ): () => void;
	once<E extends EventName>( name: E, fn: ( payload: Events[ E ] ) => void ): () => void;
	off<E extends EventName>( name: E, fn: ( payload: Events[ E ] ) => void ): void;
	emit<E extends EventName>( name: E, payload?: Events[ E ] ): void;
	/** Whether something listens to this event. */
	listens( name: EventName ): boolean;
	/** The events, the core ones and the plugins', by name. */
	describe(): Array<{ name: string; type: string; payload: string }>;
}

export interface OpsMembers {
	run<K extends OperationId>( id: K, ...args: ArgsOf<K> ): RunResult;
	register( OperationClass: OperationClass, pluginId?: string | null ): this;
	has( id: string ): boolean;
	get( id: string ): OperationClass | null;
	/** Would the operation run now, with these arguments? */
	poll<K extends OperationId>( id: K, ...args: ArgsOf<K> ): boolean;
	describe(): OperationEntry[];
	/** Every operation as a tool for an agent (JSON Schema). */
	agentTools(): Tool[];
	/** Runs a tool by its name for an agent: { ok, result } or { ok: false, error }. */
	callTool( name: string, args?: Record<string, unknown> ): Promise<ToolResult>;
	readonly registry: Map<string, OperationClass>;
}

export type Ops = OpsMembers & OperationCalls;

// STATE

export interface ObjectState {
	base: 'shown' | 'hidden';
	/** GlobalIds that differ from base. */
	except: string[];
	/** GlobalIds by colour, '#rrggbb'. */
	colors: Record<string, string[]>;
}

/** What a project saves: plain JSON. */
export interface Doc {
	/** The .ifcfed part: models, groups, transforms, unit, false origin, home view. */
	project: { name?: string; models: Array<{ id: string; path: string; displayName?: string; visible?: boolean; [ key: string ]: unknown }>; [ key: string ]: unknown };
	views: Array<{ name: string; camera: unknown }>;
	/** By model id. */
	objects: Record<string, ObjectState>;
	render: Record<string, unknown>;
	sections: unknown;
	/** What each plugin saves, by plugin id. */
	plugins: Record<string, unknown>;
}

/** One loaded model, in state.session.models. bonsai.tool.Models reads and writes them. */
export interface ModelRecord {
	/** The document's id (doc.project.models), stable across saves. The one key of a model. */
	modelId: string;
	/** The viewer's handle, inside the Viewer and Files tools only. */
	sourceId: number;
	name: string;
	/** The live ifcopenshell file, or null while only the .ifcview is loaded. */
	file: any;
	ifc: { name: string; data: Uint8Array } | null;
	view: { name: string; file: File } | null;
	/** The .ifcview no longer matches the live file. */
	viewStale: boolean;
	/** Counts edits of the live file, undo and redo included. */
	revision: number;
	/** The geometry is drawn. */
	drawn: boolean;
}

/** A measurement, in state.session.measure. The viewer picks the points and makes the readout. */
export interface Measurement {
	mode: 'length' | 'volume' | null;
	points: number[][];
	normals: number[][];
	volume: { total: number; count: number } | null;
}

export interface MeasureSegment { a: number[]; b: number[]; label: string; color: string; dashed: boolean }

/** What a panel draws of a measurement. */
export interface MeasureReadout {
	mode: Measurement[ 'mode' ];
	points: number[][];
	lines: string[];
	segments: MeasureSegment[];
}

/** What is current and not saved. Panels watch it. */
export interface Session {
	ready: boolean;
	selection: unknown[];
	active: Pick | null;
	/** One record per loaded model, a new array on every change. */
	models: ModelRecord[];
	/** The number of steps on each undo stack. */
	history: { undo: number; redo: number };
	/** The viewer's tool flags, or null before the viewer runs. */
	tools: Record<string, boolean> | null;
	measure: Measurement | null;
	/** What the last save or open wrote: the document revision and the revision of each model. Files.dirty() compares it. */
	saved: { revision: number; models: Record<string, number> };
	/** Each plugin's working state, by plugin id: bonsai.plugins.session( id ). */
	plugins: Record<string, Record<string, unknown>>;
	[ key: string ]: unknown;
}

export interface State {
	doc: Doc;
	session: Session;
	revision: number;
}

export interface Store {
	get(): State;
	/** Runs the recipe on a copy of the document and keeps it when it changed. */
	updateDoc( recipe: ( doc: Doc ) => void ): void;
	replaceDoc( doc: Doc, options?: { revision?: number } ): void;
	setSession( patch: Partial<Session> ): void;
	subscribe<T>( selector: ( state: State ) => T, fn: ( next: T, previous: T ) => void, options?: { equals?: ( a: T, b: T ) => boolean; immediate?: boolean } ): () => void;
}

// PLUGINS AND PICKS

export interface ProjectFile {
	name: string;
	data: Uint8Array;
}

export interface PluginHost {
	get( id: string ): Plugin | null;
	/** What a plugin gives others, or null when it is not installed. */
	list(): Array<{ id: string; name: string; error: string | null }>;
	/** The plugins that installed. */
	all(): Plugin[];
	/** The plugin's working state for this session (state.session.plugins[ id ]), not saved. */
	session<T extends object = Record<string, any>>( id: string ): Readonly<T>;
	/** Shallow-merges into the plugin's working state. */
	setSession<T extends object = Record<string, any>>( id: string, patch: Partial<T> | ( ( current: Readonly<T> ) => Partial<T> ) ): void;
	/** What the plugin saves in the project. */
	doc<T = unknown>( id: string ): T;
	setDoc<T = unknown>( id: string, recipe: ( state: T ) => T | void ): void;
}

/** A pick: what the viewer or the selection points at. */
export interface Pick { objectId?: number; guid?: string; modelId?: string; name?: string; type?: string }

// THE SESSION

export interface BonsaiOptions {
	/** Where the viewport goes; document.body by default. */
	container?: HTMLElement;
	/** false: no viewer and no DOM, for Node, a worker or an agent server. */
	viewport?: boolean;
	plugins?: Plugin[];
	/** Where bonsai.tool.Files.write() saves. */
	storage?: ProjectStorage;
	/** Log every event. */
	debug?: boolean;
	/** Replaces the IfcViewer, as the tests do. */
	viewerApi?: unknown;
}

export declare class Bonsai {

	constructor( options?: BonsaiOptions );
	readonly options: BonsaiOptions;
	/** The element the viewer draws in, or null with viewport: false. */
	readonly viewport: HTMLElement | null;
	readonly container: HTMLElement | null;
	readonly state: Store;
	readonly events: EventHost;
	readonly ops: Ops;
	readonly history: History;
	readonly plugins: PluginHost;
	/** The tools: the work of the session (bonsai.tool.Files, Viewer, Models, Ifc), the pure tools, and those of the plugins. */
	readonly tool: Tools;
	/** Creates the viewer and starts ifcopenshell. */
	start(): Promise<this>;
	destroy(): void;

}

/** new Bonsai( options ), started. */
export declare function createBonsai( options?: BonsaiOptions ): Promise<Bonsai>;

// PLUGINS

export interface PluginSpec {
	id: string;
	name?: string;
	version?: string;
	description?: string;
	operations?: OperationClass[];
	/** Event names: [ payload type, what it means ]. */
	events?: Record<string, [ string, string ] | string>;
	/** What the plugin saves in the project. */
	doc?: { version: number; initial: unknown };
	/** Plugins installed first. When one is missing, this plugin is not installed. */
	requires?: string[];
	/** Tools added to bonsai.tool, by name: classes of static methods. `this.bonsai` is the session. */
	tools?: Record<string, object>;
	setup?: ( bonsai: Bonsai ) => void | ( () => void );
	drop?: { types: Array<[ string, ( data: string ) => unknown ]>; handle( payload: unknown, bonsai: Bonsai ): unknown };
	/** Only a shell calls it. */
	ui?: () => Promise<unknown>;
	ribbon?: unknown;
}

export type Plugin = Readonly<PluginSpec>;

export declare function definePlugin( spec: PluginSpec ): Plugin;
/** Loads plugins by URL (a folder loads its index.js). One that fails is skipped with an error. */
export declare function loadPlugins( urls?: Array<string | Plugin>, options?: { base?: string } ): Promise<Plugin[]>;

export declare const EVENTS: Record<string, [ string, string ]>;

// PERSISTENCE

export interface ProjectEntry {
	path: string;
	bytes: Uint8Array;
}

/** Where a project goes. */
export interface ProjectStorage {
	/** false when the user cancelled. */
	write( save: { filename: string; blob: Blob; files?: ProjectFile[] } ): Promise<boolean | void>;
	read(): Promise<File | ProjectEntry[] | null>;
	supported?: boolean;
	clear?(): Promise<void>;
}

export declare const DOC_SCHEMA: string;
export declare function blankDoc(): Doc;
export declare function readProject( entries: ProjectEntry[], label?: string ): { doc: Doc; files: unknown; warnings: string[] };
export declare function writeProject( doc: Doc, payload: unknown, now?: string ): { stem: string; files: ProjectFile[]; warnings: string[]; doc: Doc };
export declare function parseIfcfed( text: string ): unknown;
export declare function serializeIfcfed( project: unknown, now?: string ): string;
export declare function download( blob: Blob, filename: string ): void;
export declare function downloadStorage(): ProjectStorage;
export declare function fileSystemStorage(): ProjectStorage;
export declare function opfsStorage( name?: string ): ProjectStorage;
export declare function pickFile( accept?: string ): Promise<File | null>;
/** Copies unsaved work to the storage a few seconds after each change. Returns a function that stops it. */
export declare function autosave( bonsai: Bonsai, storage: ProjectStorage, options?: { delay?: number } ): () => void;

// PURE TOOLS
//
// Stateless functions over IFC entities and files, shared by the operations,
// the plugins and the page: import { tool } from '@aeco-dev/bonsaiweb', or
// bonsai.tool in an operation. A tool takes what it works on as arguments.

export interface ElementState {
	entity: { entity_class: string; predefined_type: string };
	attributes: Array<{ key: string; value: string }>;
	relationships: Array<{ key: string; value: string }>;
	property_sets: Array<{ title: string; rows: Array<{ key: string; value: string }> }>;
	quantity_sets: Array<{ title: string; rows: Array<{ key: string; value: string }> }>;
}

export interface SpatialNode {
	id: number;
	type: string;
	name: string;
	guid: string;
	isContainer: boolean;
	children: SpatialNode[];
}

export declare namespace tool {

	export class Element {
		static formatScalar( value: unknown ): string | null;
		/** true when the class has the attribute, direct or inverse. */
		static has( entity: any, name: string ): boolean;
		/** The attribute's value, or undefined when the class has no such attribute. */
		static get( entity: any, name: string ): any;
		/** The direct attributes whose value is a text, a number or a boolean. */
		static scalars( entity: any ): Record<string, string | number | boolean>;
		static getAttributes( entity: any ): Array<[ string, string ]>;
		static displayName( entity: any ): string;
		static storey( element: any ): any | null;
		/** What the properties panel shows of an element. */
		static describe( element: any ): ElementState;
		/** An element in names only: class, STEP id, a few attributes, property set names. */
		static summary( element: any ): { class: string; step: number; attrs: Record<string, string>; psets: string[] };
	}

	export class Pset {
		static values( entity: any ): Record<string, Record<string, unknown>>;
		static getPsets( entity: any, options?: { psetsOnly?: boolean; qtosOnly?: boolean; shouldInherit?: boolean } ): Record<string, Record<string, string>>;
		static edit( file: any, entity: any, name: string, properties: Record<string, unknown> ): unknown;
	}

	export class Spatial {
		static isSpatial( entity: any ): boolean;
		static tree( file: any ): SpatialNode[];
		/** Adds a container's elements to its children, once. */
		static expand( node: SpatialNode ): SpatialNode[];
	}

	export class Aggregate {
		/** The aggregation tree IfcViewer.setAssemblies takes, by GlobalId. */
		static tree( file: any ): Array<{ objects: string[]; children: unknown[] }>;
	}

	export class Doc {
		/** A blank document. */
		static blank(): Doc;
		/** The recipes below change a document inside state.updateDoc( ( doc ) => … ). */
		static addView( doc: Doc, name: string, camera: unknown ): unknown;
		static setObjectsVisible( doc: Doc, guids: Map<string, string[]>, on: boolean ): void;
		static setAllObjectsVisible( doc: Doc, modelIds: string[], on: boolean ): void;
		static isolateObjects( doc: Doc, modelIds: string[], guids: Map<string, string[]> ): void;
		static setObjectsColor( doc: Doc, guids: Map<string, string[]>, color: string | null ): void;
		static clearColors( doc: Doc ): void;
	}

	export class Project {
		/** A blank IFC4 file: project, site, building, storey. */
		static blank( name?: string ): any;
		static summary( file: any ): { schema: string; project: string | null; products: number; types: Record<string, number> };
	}

}

/** Starts the ifcopenshell runtime once per thread; bonsai.start() does it. */
export declare function initIfcOpenShell(): Promise<any>;
export declare function basename( path: string ): string;
export declare function isProjectPath( path: string ): boolean;
export declare function sidecarPath( path: string ): string | null;
export declare function textOf( bytes: Uint8Array ): string;
