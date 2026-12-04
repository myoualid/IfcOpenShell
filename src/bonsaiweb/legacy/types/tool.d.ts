// This file was generated with the assistance of an AI coding tool.
//
// The tools of bonsai.tool (src/tools/index.js): each is a class of static
// methods bound to one Bonsai instance. Tools, in index.d.ts, lists them. A model is named by
// its model id (state.project.models[].id) everywhere.

import type { Bonsai, Camera, ElementState, MeasureReadout, Measurement, ModelRecord, Pick, ProjectFile, ProjectEntry, ProjectStorage, StateValue } from './index.js';

/** A tool: a class of static methods. In bonsai.tool, `bonsai` is the session. */
export interface Tool {
	readonly bonsai: Bonsai;
}

/** What an open gives: the model ids it added. */
export interface Opened {
	name: string;
	modelIds: string[];
	warnings: string[];
}

/** A shape of the geometry stream, in the form viewer.streamShapes takes. */
export interface Shape {
	geometryId: string;
	verts: Float64Array;
	faces: Int32Array;
	materialIds: Int32Array;
	materials: Float32Array;
	placement: Float64Array;
	id: number;
	guid: string;
	name: string;
	type: string;
}

/** Where the georeferencing of a model places it. The matrix is column-major, in metres. */
export interface Georef {
	hasCoordinateOperation: boolean;
	matrix: Float64Array;
	projectLengthToMeters: number;
	mapUnitToMeters: number;
}

/** The live ifcopenshell files, by model id, and IFC to shapes. */
export interface IfcTool extends Tool {
	get( modelId: string | null | undefined ): any;
	/** The model id of the only live file; null when there are none or several. */
	only(): string | null;
	byId( modelId: string | null | undefined, id: number, ifcClass?: string ): any;
	byGuid( modelId: string | null | undefined, guid: string ): any;
	byType( modelId: string | null | undefined, ifcClass: string ): any[];
	/** The entity of a GlobalId in any live file, with its model, or null. */
	find( guid: string ): { entity: any; model: ModelRecord } | null;
	/** The active element, or the one a pick names. */
	entity( pick?: Pick | null ): any;
	globalId( pick?: Pick | null ): string | null;
	/** What the properties panel shows of a pick. null describes nothing. */
	describe( pick?: Pick | null ): ElementState;
	summary( record: ModelRecord ): { modelId: string; name: string; schema: string | null; project: string | null; products: number | null; types: Record<string, number> | null };
	/** 'window' → 'IfcWindow'; an empty name gives ''. */
	className( name: string ): string;
	activePick(): Pick | null;
	createBlank( name?: string ): Promise<Opened>;
	/** An edit of a model's file: the panels that show it read it again. */
	changed( modelId: string ): void;
	/** The geometry kernel of the iterator, and the plugins it loads. */
	readonly KERNEL: string;
	readonly KERNEL_PLUGINS: readonly string[];
	/** The iterator threads: 1 unless the runtime has threads and the page is cross-origin isolated. */
	threads( requested?: number, env?: object, threadsSupported?: boolean ): number;
	/** Loads the plugins a stream of this schema needs. */
	warm( schema?: string ): Promise<unknown>;
	/** The ifcopenshell runtime: its wasm starts once for the page, on the first call. */
	runtime(): Promise<any>;
	loadSchema( schema: string ): Promise<void>;
	/** Opens IFC bytes with the plugins they need: for a stream, or `lazy` as a live file. */
	open( bytes: Uint8Array, filename?: string, options?: { lazy?: boolean } ): Promise<any>;
	/** The entity ids to draw: `gross` without opening subtractions. */
	elementFilter( file: any, voidLimit?: number ): { net: Set<number>; gross: Set<number> };
	/** The ids of the representation contexts, the preferred one first. */
	prioritisedContexts( file: any ): number[];
	/** Streams the geometry of a file as shapes. `only` limits it to those entity ids. */
	stream( file: any, options?: { only?: number[] | null; numThreads?: number; onShape?: ( shape: Shape ) => void; onProgress?: ( ratio: number ) => void; signal?: AbortSignal } ): Promise<{ georef: Georef; shapeCount: number }>;
	georef( file: any ): Georef;
}

/** The model records, in context.models. Each change writes a new list. */
export interface ModelsTool extends Tool {
	list(): ModelRecord[];
	/** The id of every model, in load order. */
	ids(): string[];
	get( modelId: string | null | undefined ): ModelRecord | null;
	byName( name: string ): ModelRecord | null;
	/** A model with a live file and no viewer source, such as a blank or a test model. */
	add( record: { name: string; file?: any; modelId?: string } ): ModelRecord;
	write( models: ModelRecord[] ): void;
	/** The record of a viewer source, or null. */
	bySource( sourceId: number ): ModelRecord | null;
	/** The model id of a viewer source, or null. */
	modelIdOf( sourceId: number ): string | null;
	/** Changes the record of a model. A new `file` disposes the previous one. Returns the new record. */
	set( modelId: string, changes?: Partial<ModelRecord> ): ModelRecord | null;
	/** Removes every model and disposes its live file. */
	clear(): void;
	/** The .ifc to save: the live file when it was edited. */
	ifcBytes( record: ModelRecord ): ProjectFile | null;
	/** The .ifcview to save while it matches the live file. */
	view( record: ModelRecord ): { name: string; file: File } | null;
}

/** The viewer. api() is the IfcViewer adapter, or null before the viewer is ready. */
export interface ViewerTool extends Tool {
	api(): any | null;
	ready(): Promise<any>;
	/** Creates the viewer in the viewport. bonsai.start() calls it. Rejects with NOT_SUPPORTED where there is no WebGPU. */
	create( viewport: HTMLElement ): Promise<any>;
	/** A session with no viewport has no viewer: ready() resolves with null. bonsai.start() calls it. */
	none(): void;
	/** Ends the viewer: its frame loop, its listeners, the WebGPU device and the wasm instance. */
	destroy(): void;
	/** Sets context.active. */
	setActive( pick: Pick | null ): void;
	/** Gives a record to a source that drew before it had one. */
	adopt( sourceId: number ): void;
	/** Applies the change from one state to the next, after the changes before it. The session calls it on each change. */
	reconcile( previous: StateValue, next: StateValue ): Promise<void>;
	/** Reports a failure of the viewer as the `error` signal. */
	failed( source: string, error: unknown ): void;
	/** Applies the unit and the false origin of the state now. */
	applyPlacement(): void;
	/** Applies everything the state says, from scratch. A project open calls it. */
	applyState(): Promise<void>;
	/** What the state cannot follow as it happens: a save reads it. */
	capture(): { camera: Camera; origin: unknown; sections: unknown };
	/** Removes every model from the scene. */
	clear(): void;
	/** Makes a click select an element assembly of the live file as a whole. */
	useIfcAssemblies( modelId: string ): Promise<void>;
	/** Resolves once the viewer shows the document. */
	settled(): Promise<void>;
	/** Resolves once a model is drawn, or after the timeout. */
	drawn( modelId: string, timeoutMs?: number ): Promise<void>;
	objects(): Promise<Array<{ objectId: number; guid: string; name: string; type: string; modelId: string | null }>>;
	objectIds( modelId: string, guids: string[] ): Promise<number[]>;
	selectedGuids( modelId: string ): Promise<string[]>;
	/** Document model id → GlobalIds, for objectIds or GlobalIds. */
	guidsByModel( ids: Array<number | string> ): Promise<Map<string, string[]>>;
	publishPick( pick: Pick | null ): Promise<void>;
	/** Draws again the products of a live file with these entity ids, and removes these GlobalIds. */
	redraw( modelId: string, ids: number[], removed?: string[] ): Promise<void>;
	addMeshes( meshes: unknown[], options?: { name?: string; metadata?: Map<string, unknown> } ): Promise<number>;
	removeSource( sourceId: number ): Promise<void>;
	projectPoint( xyz: number[] ): { x: number; y: number } | null;
	georef( modelId: string ): unknown;
	snapshotSize( name: string ): { width: number; height: number } | undefined;
	fromViewerTransform( transform: unknown ): unknown;
}

/** Opening and saving. */
export interface FederationTool extends Tool {
	/** A File (any model or project type), a URL, or project entries. */
	open( source: File | string | ProjectEntry[], options?: { label?: string; name?: string } ): Promise<Opened>;
	/** Opens IFC bytes as the live file of a model that is drawn. null when ifcopenshell cannot open them. */
	attachLive( modelId: string, bytes: Uint8Array, name: string ): Promise<unknown | null>;
	/** Reads the storage of the page and opens what it gives. null when it gives nothing. */
	read( storage?: ProjectStorage ): Promise<Opened | null>;
	/** The bytes of each model, by model id. The .ifc is the live file when it was edited; the .ifcview is there while it matches. */
	modelFiles(): Promise<Map<string, { ifc: ProjectFile | null; view: ProjectFile | null }>>;
	/** The project as files. Marks it saved. */
	save(): Promise<{ name: string; files: ProjectFile[]; warnings: string[] }>;
	/** The project as one zip. Marks it saved. */
	saveZip(): Promise<{ file: File; warnings: string[] }>;
	/** The project as one zip Blob, as it is now. Nothing is marked saved. */
	copy(): Promise<{ name: string; blob: Blob }>;
	/** The project, to the storage of the page. null when the user cancelled. */
	write( storage?: ProjectStorage ): Promise<{ filename: string; warnings: string[] } | null>;
	/** Changed since the last save or open. */
	dirty(): boolean;
	markSaved(): void;
	hasStorage(): boolean;
	/** Removes every model and gives a blank document. */
	clear(): void;
	/** A zip of { name, data } entries, stored without compression. */
	zip( entries: Array<{ name: string; data: Uint8Array | string }> ): Uint8Array;
}

/** The worker that makes the geometry. */
export interface GeometryTool extends Tool {
	/** Times one IFC stream with no viewer. */
	warm(): void;
	/** Streams the geometry of IFC bytes from the worker. `bytes` is transferred: keep a copy if the IFC is needed after. */
	stream( bytes: Uint8Array, filename: string, options?: { onShapes?: ( shapes: Shape[] ) => void; onProgress?: ( progress: unknown ) => void } ): Promise<{ georef: Georef | null; shapeCount: number; timings: unknown }>;
	/** Streams some products of a live file, by entity id: the part of a model that an edit changed. */
	streamProducts( file: any, ids: number[], onShapes: ( shapes: Shape[] ) => void ): Promise<{ georef: Georef | null; shapeCount: number }>;
	destroy(): void;
}

/** The measure tool. The measurement is in context.measure. */
export interface MeasureTool extends Tool {
	/** The modes of the measure tool. */
	readonly MODES: readonly [ 'length', 'volume' ];
	get(): Measurement;
	mode(): 'length' | 'volume' | null;
	readout(): MeasureReadout;
	setMode( mode: 'length' | 'volume' | null ): void;
	/** The surface under a canvas point (CSS pixels), from the viewer. */
	pick( x: number, y: number ): Promise<{ objectId: number; point: number[]; normal: number[] } | null>;
	addPoint( x: number, y: number ): Promise<{ objectId: number; point: number[]; normal: number[] } | null>;
	undo(): void;
	clear(): void;
	syncVolume( ids?: number[] ): void;
}
