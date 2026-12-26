// This file was generated with the assistance of an AI coding tool.
//
// What the viewer shows of one file: an IfcView. It comes from an .ifcview
// blob, or from a stream of plain data (meshes and instances), and it follows
// the changes that a page gives it. It knows no IFC.

import type { Georef, StreamedShape, ViewerApi, ViewerTransform } from './viewer-api.js';

/** One geometry: C++ StreamedMesh. It comes once, before the first instance that shows it. */
export interface StreamedMesh {
	geometryId: string;
	verts: Float64Array;
	faces: Int32Array;
	materialIds: Int32Array;
	/** rgba per material */
	materials: Float32Array;
}

/** One element that shows a mesh: C++ StreamedInstance. */
export interface StreamedInstance {
	geometryId: string;
	/** 4x4, column-major, in metres */
	placement: Float64Array;
	id: number;
	guid: string;
	name: string;
	type: string;
}

/** One part of a stream of shapes. */
export interface StreamBatch {
	meshes: StreamedMesh[];
	instances: StreamedInstance[];
	/** the share that is done, from 0 to 1 */
	progress?: number;
	/** where the file is on the map; the last batch has it */
	georef?: Georef;
}

/** What changed in a file since the view last followed it. */
export interface ViewChanges {
	/** elements with the same shape in a new place: `matrix` (4x4, column-major, metres) goes before their placement */
	moved: Array<{ guids: string[], matrix: ArrayLike<number> }>;
	/** the new shapes */
	added: { meshes: StreamedMesh[], instances: StreamedInstance[], georef?: Georef };
	/** the GlobalIds whose old objects go */
	removed: string[];
}

/** What the viewer shows of one file. */
export interface IfcView {
	/** the file in the viewer */
	readonly sourceId: number;
	/**
	 * Shows the changes: it moves what moved, draws what was added and takes
	 * away the old objects. An element that was selected stays selected.
	 * `onDrawn` runs when the new objects are there and the old ones still are.
	 * Null is no change.
	 */
	update( changes: ViewChanges | null, options?: { onDrawn?: () => void | Promise<void> } ): Promise<void>;
	/** the .ifcview of what the view shows; null when the load did not ask for it, or after an update */
	save(): Promise<File | null>;
	/** moves the whole file; null puts it back where the file has it */
	setTransform( transform: ViewerTransform | null ): void;
	/** shows or hides the objects of the file: all of them, or each by its GlobalId */
	setVisible( visible: boolean | ( ( guid: string ) => boolean ) ): Promise<void>;
	/** takes the objects of the file out of the viewer */
	remove(): Promise<void>;
}

/** What load() takes. */
export interface LoadOptions {
	/** the name of the .ifcview that save() gives; the default is model.ifcview */
	name?: string;
	/** gets the share that is done, from 0 to 1 */
	onProgress?: ( ratio: number ) => void;
	/** true keeps the .ifcview of a stream for save() */
	save?: boolean;
}

/** What load() reads: an .ifcview, or a stream of shapes. */
export type LoadSource = Blob | Iterable<StreamBatch> | AsyncIterable<StreamBatch>;

const EMPTY_F64 = /* @__PURE__ */ new Float64Array( 0 );
const EMPTY_I32 = /* @__PURE__ */ new Int32Array( 0 );
const EMPTY_F32 = /* @__PURE__ */ new Float32Array( 0 );

// The engine takes each instance with its mesh: the first instance of a
// geometry carries the arrays, the others carry none.
function toShapes( { meshes, instances }: Pick<StreamBatch, 'meshes' | 'instances'>, pending: Map<string, StreamedMesh> ): StreamedShape[] {

	for ( const mesh of meshes ) pending.set( mesh.geometryId, mesh );
	return instances.map( ( instance ) => {

		const mesh = pending.get( instance.geometryId );
		pending.delete( instance.geometryId );
		return {
			...instance,
			verts: mesh?.verts ?? EMPTY_F64,
			faces: mesh?.faces ?? EMPTY_I32,
			materialIds: mesh?.materialIds ?? EMPTY_I32,
			materials: mesh?.materials ?? EMPTY_F32,
		};

	} );

}

/**
 * The engine under a viewer: the calls of the viewer, and the calls for one
 * file that only an IfcView makes. A viewer of a test gives these.
 */
export interface ViewerEngine extends Omit<ViewerApi, 'load'> {
	addFile( file: File, options?: { replace?: boolean } ): Promise<number>;
	/** reserves a source id for a model that streams nothing yet */
	registerFileSource( blob: Blob ): number;
	streamBegin( options?: { name?: string, sourceId?: number } ): { sourceId: number, sessionModelId: number };
	streamShapes( sessionModelId: number, shapes: StreamedShape[] ): void;
	streamEnd( sessionModelId: number, options?: { georef?: Georef, sidecar?: boolean } ): Promise<Uint8Array | null>;
	streamCancel( sessionModelId: number ): void;
	setModelTransform( sourceId: number, transform: ViewerTransform ): void;
	clearModelTransform( sourceId: number ): void;
}

function createIfcView( engine: ViewerEngine, sourceId: number, georef: Georef | undefined, saved: Promise<File | null> ): IfcView {

	const objectsOfFile = async (): Promise<Array<{ objectId: number, guid: string }>> => ( await engine.getObjects() ).filter( ( row ) => row.sourceId === sourceId && row.objectId > 0 );

	return {
		sourceId,
		save: () => saved,
		setTransform( transform ) {

			if ( transform ) engine.setModelTransform( sourceId, transform );
			else engine.clearModelTransform( sourceId );

		},
		async setVisible( visible ) {

			const shown = typeof visible === 'function' ? visible : () => visible;
			const groups: [ number[], number[] ] = [ [], [] ];
			for ( const row of await objectsOfFile() ) groups[ shown( row.guid ) ? 1 : 0 ].push( row.objectId );
			groups.forEach( ( ids, on ) => ids.length && engine.setVisible( ids, on === 1 ) );

		},
		async remove() {

			const ids = ( await objectsOfFile() ).map( ( row ) => row.objectId );
			if ( ids.length ) engine.removeObjects( ids );
			engine.clearAssemblies( sourceId );
			engine.requestRedraw();

		},
		async update( changes, { onDrawn } = {} ) {

			if ( ! changes ) return;
			const { moved, added, removed } = changes;
			if ( ! moved.length && ! added.instances.length && ! removed.length ) return;
			// the view no longer has the shapes of its .ifcview
			saved = Promise.resolve( null );
			// one element can be several objects of the viewer
			const objects = new Map<string, number[]>();
			for ( const row of await engine.getObjects() ) if ( row.sourceId === sourceId ) objects.set( row.guid, [ ...objects.get( row.guid ) ?? [], row.objectId ] );
			const idsOf = ( guids: string[] ): number[] => guids.flatMap( ( guid ) => objects.get( guid ) ?? [] );

			for ( const { guids, matrix } of moved ) engine.moveObjects( idsOf( guids ), matrix );

			const old = new Set( idsOf( removed ) );
			const selected = new Set( engine.getSelectedObjects().filter( ( row ) => old.has( row.objectId ) ).map( ( row ) => row.guid ) );
			if ( added.instances.length ) {

				const { sessionModelId } = engine.streamBegin( { sourceId } );
				engine.streamShapes( sessionModelId, toShapes( added, new Map() ) );
				await engine.streamEnd( sessionModelId, { georef: added.georef ?? georef } );
				// the new objects are there before the old ones go: nothing blinks
				const fresh = ( await engine.getObjects() ).filter( ( row ) => row.sourceId === sourceId && selected.has( row.guid ) && ! old.has( row.objectId ) );
				await onDrawn?.();
				if ( fresh.length ) engine.addToSelection( fresh.map( ( row ) => row.objectId ) );

			}

			if ( old.size ) engine.removeObjects( [ ...old ] );
			engine.requestRedraw();

		},
	};

}

/**
 * The load() of a viewer, for an object with the methods of the engine: a
 * viewer of a test uses it. createIfcViewer() gives each viewer its load().
 */
export async function loadIfcView( engine: ViewerEngine, source: LoadSource, { name = 'model.ifcview', onProgress, save = false }: LoadOptions = {} ): Promise<IfcView> {

	if ( source instanceof Blob ) {

		const file = source instanceof File ? source : new File( [ source ], name );
		const sourceId = await engine.addFile( file );
		onProgress?.( 1 );
		return createIfcView( engine, sourceId, undefined, Promise.resolve( file ) );

	}

	let session: { sourceId: number, sessionModelId: number } | null = null;
	let georef: Georef | undefined;
	const pending = new Map<string, StreamedMesh>();
	try {

		for await ( const batch of source ) {

			const shapes = toShapes( batch, pending );
			if ( shapes.length ) {

				session ??= engine.streamBegin( { name } );
				engine.streamShapes( session.sessionModelId, shapes );

			}

			if ( batch.georef ) georef = batch.georef;
			if ( batch.progress !== undefined ) onProgress?.( batch.progress );

		}

	} catch ( error ) {

		if ( session ) engine.streamCancel( session.sessionModelId );
		throw error;

	}

	// a file with no shapes: its shapes come with its edits
	if ( ! session ) return createIfcView( engine, engine.registerFileSource( new Blob() ), georef, Promise.resolve( null ) );
	const written = engine.streamEnd( session.sessionModelId, { georef, sidecar: save } ).then( ( bytes ) => ( bytes ? new File( [ bytes as Uint8Array<ArrayBuffer> ], name ) : null ) );
	if ( ! save ) await written;
	return createIfcView( engine, session.sourceId, georef, written.catch( () => null ) );

}
