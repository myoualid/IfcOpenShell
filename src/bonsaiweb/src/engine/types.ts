// This file was generated with the assistance of an AI coding tool.
//
// The engine: the resources of a page that are not data. The viewer, the
// open IFC files and their bytes, and the convert worker. A context names a
// model by its id; the engine keeps what that model holds outside the
// context, keyed by the same id.

import type { File as IfcFile } from '@aeco-dev/ifcopenshell';
import type { Camera, Context } from '../context/types.js';
import type { GeoRuntime } from '../geo/runtime.js';
import type { ViewerApi } from './viewer-api.js';

/** A file as bytes, with its name. */
export interface NamedBytes {
	name: string;
	data: Uint8Array;
}

/** What the engine holds for one model of the context. */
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
	/** done when the .ifcview that the viewer writes after the draw is in view (or failed) */
	viewWritten: Promise<void>;
	/** the element assemblies the viewer selects as a whole, or null until they are known */
	assemblies: unknown[] | null;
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
 * A store of .ifcview files, by the IFC bytes they come from. With it, the next
 * open of the same IFC draws the stored .ifcview and does not convert the
 * geometry again. opfsViewCache() makes one.
 */
export interface ViewCache {
	/** the .ifcview kept for these IFC bytes, or null */
	get( ifc: Uint8Array ): Promise<NamedBytes | null>;
	/** keeps the .ifcview of these IFC bytes */
	put( ifc: Uint8Array, view: NamedBytes ): Promise<void>;
}

/** What createEngine() takes besides the container. */
export interface EngineOptions {
	/**
	 * The URL of the assets folder of the package (`dist/assets/`): the viewer
	 * scripts and the convert worker. The default is beside the package. An
	 * app that bundles the package copies the folder to its server and gives
	 * its URL here, or its path from the page, such as `/bonsai/`.
	 */
	assets?: string | URL;
	/** @internal an object with the IfcViewer methods, used in place of it (the tests) */
	viewerApi?: ViewerApi;
	/** @internal makes a convert worker (the tests give a fake one) */
	createWorker?: () => WorkerLike;
	/**
	 * How many workers convert a large .ifc at the same time: each one takes a
	 * part of its shapes. The default is 1: no file is split. Each worker
	 * opens the whole file and loads ifcopenshell, so a higher number uses
	 * more memory, and it is faster only when a worker starts fast.
	 */
	workerCount?: number;
	/** where loadIfc finds and keeps the .ifcview of each IFC */
	viewCache?: ViewCache;
	/**
	 * The kernels that make the geometry of an .ifc, in order: each element
	 * goes to the first kernel that converts it. The default is
	 * `[ 'manifold', 'opencascade' ]`, the kernels that the build copies to
	 * `dist/assets/wasm/`. A kernel that is not in that folder fails to load:
	 * copy its wasm there from the wasm build.
	 */
	kernels?: string[];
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
	/** @internal the context the viewer draws, or null */
	context: Context | null;
	/** @internal per model id */
	models: Map<string, EngineModel>;
	/** @internal the viewer changes in order: each change of the context waits for the one before */
	queue: Promise<void>;
	/** @internal a slower lookup of an earlier click does not publish after a later one */
	pickSerial: number;
	/** @internal */
	boxSerial: number;
	/** @internal the camera that an open sets when its first model is drawn */
	homeView: Camera | null;
	/** @internal sources drawn before they had a model (trackModel adopts them) */
	early: Set<number>;
	/** @internal the convert worker that stays, and the jobs of each convert worker */
	worker: WorkerLike | null;
	/** @internal */
	spawning: Promise<WorkerLike> | null;
	/** @internal */
	jobs: Map<number, Job>;
	/** @internal */
	lastJob: number;
	/** @internal */
	createWorker: () => WorkerLike;
	/** @internal how many workers share a large file */
	workerCount: number;
	/** @internal settles when the stream that converts now ends: one file converts at a time */
	streaming: Promise<void>;
	/** @internal */
	viewCache: ViewCache | null;
	/** @internal the kernels option: the worker and the redraw use it */
	kernels: string[] | undefined;
	/** @internal false for a GlobalId that a click must not select (the globe sets it), or null */
	selectable: ( ( guid: string ) => boolean ) | null;
	/** @internal the globe, once its module has loaded for a context with one */
	geo: GeoRuntime | null;
	/** @internal resolves the globe, or null; set the first time a context has a globe */
	geoLoading: Promise<GeoRuntime | null> | null;
	/** @internal what destroyEngine() and the next attach undo */
	cleanups: Array<() => void>;
	/** @internal createContext( engine ) calls it: the viewer follows that context */
	attach: ( context: Context ) => void;
}

// THE VIEWER BUILD

/**
 * Must match IFCVIEW_VERSION (ifcviewer/IfcViewFormat.h). IfcViewer.create
 * refuses to start without it, and the .ifcview cache drops files of
 * another version.
 */
export const SIDECAR_FORMAT_VERSION = 19;

export const NAV_PRESET = 'blender';

/**
 * The size names that snapshot() accepts, with the scale or the pixel size of
 * each. 'viewport' is the size on screen.
 *
 * @example
 * ```ts
 * import { SNAPSHOT_SIZES, createContext, createEngine, loadModel, setPreferences, snapshot } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * console.log( Object.keys( SNAPSHOT_SIZES ) );   // [ 'viewport', 'viewport2x', 'hd', 'uhd', 'uhd8k' ]
 * setPreferences( context, { snapshot: { size: 'hd' } } );
 * const image = await snapshot( context );         // 1920 x 1080
 * ```
 */
export const SNAPSHOT_SIZES: Readonly<Record<string, { scale?: number, width?: number, height?: number }>> = /* @__PURE__ */ Object.freeze( {
	viewport: {},
	viewport2x: { scale: 2 },
	hd: { width: 1920, height: 1080 },
	uhd: { width: 3840, height: 2160 },
	uhd8k: { width: 7680, height: 4320 },
} );

/**
 * The elements a function acts on: one GlobalId or a list. A GlobalId
 * names the element in every model that has it.
 */
export type Ids = string | readonly string[];
