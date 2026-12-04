// This file was generated with the assistance of an AI coding tool.
//
// The engine: the resources of a page that are not data. The viewer, the
// open IFC files and their bytes, and the convert worker. A project names a
// model by its id; the engine keeps what that model holds outside the
// project, keyed by the same id.

import type { File as IfcFile } from 'ifcopenshell';
import type { Project } from '../project/types.js';
import type { ViewerApi } from './viewer-api.js';

/** A file as bytes, with its name. */
export interface NamedBytes {
	name: string;
	data: Uint8Array;
}

/** What the engine holds for one model of the project. */
export interface EngineModel {
	modelId: string;
	/** the viewer's handle, or null for a model the viewer does not draw */
	sourceId: number | null;
	/** the live ifcopenshell file, or null (an .ifcview alone) */
	file: IfcFile | null;
	/** the .ifc bytes as loaded, or null */
	ifc: NamedBytes | null;
	/** the .ifcview bytes, or null */
	view: NamedBytes | null;
}

/** The part of a Worker the engine uses: a test gives a fake one. */
export interface WorkerLike {
	onmessage: ( ( event: { data: unknown } ) => void ) | null;
	onerror: ( ( event: unknown ) => void ) | null;
	postMessage( message: unknown, transfer?: Transferable[] ): void;
	terminate(): void;
}

/** A job of the convert worker. */
export interface Job {
	worker: WorkerLike;
	resolve: ( data: Record<string, unknown> ) => void;
	reject: ( error: Error ) => void;
	onShapes?: ( shapes: never[] ) => void;
	onProgress?: ( ratio: number ) => void;
}

/**
 * The .ifcview of IFC bytes, kept from one open to the next, as the desktop
 * viewer keeps <stem>.ifcview beside an IFC. storage/ gives one.
 */
export interface ViewCache {
	/** the .ifcview kept for these IFC bytes, or null */
	get( ifc: Uint8Array ): Promise<NamedBytes | null>;
	/** keeps the .ifcview of these IFC bytes */
	put( ifc: Uint8Array, view: NamedBytes ): Promise<void>;
}

/** What createEngine() takes besides the container. */
export interface EngineOptions {
	/** @internal an object with the IfcViewer methods, used in place of it (the tests) */
	viewerApi?: ViewerApi;
	/** @internal makes the convert worker (the tests give a fake one) */
	createWorker?: () => WorkerLike;
	/** where loadIfc finds and keeps the .ifcview of each IFC */
	viewCache?: ViewCache;
}

/**
 * The engine of a page: the viewer, the open IFC files and the convert
 * worker. createEngine() makes it; its fields are the library's own.
 */
export interface Engine {
	/** false once destroyEngine() ran */
	alive: boolean;
	/** where the viewer draws, or null for a headless engine */
	container: HTMLElement | null;
	/** @internal */
	viewer: ViewerApi | null;
	/** @internal */
	disposeViewer: ( () => void ) | null;
	/** @internal the project the viewer draws, or null */
	project: Project | null;
	/** @internal per model id */
	models: Map<string, EngineModel>;
	/** @internal the viewer changes in order: each change of the project waits for the one before */
	queue: Promise<void>;
	/** @internal a slower lookup of an earlier click does not publish after a later one */
	pickSerial: number;
	/** @internal */
	boxSerial: number;
	/** @internal run when a source is drawn (drawn()) */
	waiters: Set<( sourceId: number ) => void>;
	/** @internal sources drawn before they had a model (trackModel adopts them) */
	early: Set<number>;
	/** @internal the convert worker and its jobs */
	worker: WorkerLike | null;
	/** @internal */
	spawning: Promise<WorkerLike> | null;
	/** @internal */
	jobs: Map<number, Job>;
	/** @internal */
	lastJob: number;
	/** @internal */
	createWorker: () => WorkerLike;
	/** @internal */
	viewCache: ViewCache | null;
	/** @internal what destroyEngine() and the next attach undo */
	cleanups: Array<() => void>;
	/** @internal createProject( engine ) calls it: the viewer follows that project */
	attach: ( project: Project ) => void;
}

// THE VIEWER BUILD

/**
 * Must match IFCVIEW_VERSION (ifcviewer/IfcViewFormat.h). IfcViewer.create
 * refuses to start without it, and the .ifcview cache drops files of
 * another version.
 */
export const SIDECAR_FORMAT_VERSION = 19;

export const NAV_PRESET = 'blender';

/** The snapshot sizes, in the options the viewer's snapshot takes. */
export const SNAPSHOT_SIZES: Readonly<Record<string, { scale?: number, width?: number, height?: number }>> = /* @__PURE__ */ Object.freeze( {
	viewport: {},
	viewport2x: { scale: 2 },
	hd: { width: 1920, height: 1080 },
	uhd: { width: 3840, height: 2160 },
	uhd8k: { width: 7680, height: 4320 },
} );
