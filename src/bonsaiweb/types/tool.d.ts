// This file was generated with the assistance of an AI coding tool.
//
// The session tools of bonsai.tool (src/tools/create.js): each is a class of
// static methods bound to one Bonsai instance. Tools, in index.d.ts, puts
// them with the pure tools and the tools of the plugins. A model is named by
// its document model id (doc.project.models[].id) everywhere.

import type { Bonsai, Doc, ElementState, MeasureReadout, Measurement, ModelRecord, Pick, ProjectFile, ProjectEntry, ProjectStorage } from './index.js';

/** A tool of one session: a class of static methods, with `bonsai` set. */
export interface SessionTool {
	readonly bonsai: Bonsai;
}

/** What an open gives: the model ids it added. */
export interface Opened {
	name: string;
	modelIds: string[];
	warnings: string[];
}

/** The live ifcopenshell files, by model id. */
export interface IfcTool extends SessionTool {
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
	models(): ModelRecord[];
	/** 'window' → 'IfcWindow'; an empty name gives ''. */
	className( name: string ): string;
	activePick(): Pick | null;
	createBlank( name?: string ): Promise<Opened>;
	/** An edit of a model's file: the panels that show it read it again. */
	changed( modelId: string ): void;
}

/** The model records, in state.session.models. Each change writes a new list. */
export interface ModelsTool extends SessionTool {
	list(): ModelRecord[];
	/** The id of every model, in load order. */
	ids(): string[];
	get( modelId: string | null | undefined ): ModelRecord | null;
	byName( name: string ): ModelRecord | null;
	/** A model with a live file and no viewer source, such as a blank or a test model. */
	add( record: { name: string; file?: any; modelId?: string } ): ModelRecord;
	write( models: ModelRecord[] ): void;
	/** Counts an edit of a model's live file. */
	touch( modelId: string ): void;
	/** The .ifc to save: the live file when it was edited. */
	ifcBytes( record: ModelRecord ): ProjectFile | null;
	/** The .ifcview to save while it matches the live file. */
	view( record: ModelRecord ): { name: string; file: File } | null;
}

/** The viewer. api() is the IfcViewer adapter, or null before the viewer is ready. */
export interface ViewerTool extends SessionTool {
	api(): any | null;
	ready(): Promise<any>;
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
export interface FilesTool extends SessionTool {
	/** A File (any model or project type), a URL, or project entries. */
	open( source: File | string | ProjectEntry[], options?: { label?: string; name?: string } ): Promise<Opened>;
	/** Opens IFC bytes as the live file of a model that is drawn. null when ifcopenshell cannot open them. */
	attachLive( modelId: string, bytes: Uint8Array, name: string ): Promise<unknown | null>;
	/** Reads the storage of the page and opens what it gives. null when it gives nothing. */
	read( storage?: ProjectStorage ): Promise<Opened | null>;
	/** The project as files. Marks it saved. */
	save(): Promise<{ name: string; files: ProjectFile[]; warnings: string[] }>;
	/** The project as one zip. Marks it saved. */
	saveZip(): Promise<{ file: File; warnings: string[] }>;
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
export interface GeometryTool extends SessionTool {
	/** Times one IFC stream with no viewer. */
	warm(): void;
	destroy(): void;
}

/** The measure tool. The measurement is in state.session.measure. */
export interface MeasureTool extends SessionTool {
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
