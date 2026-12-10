// This file was generated with the assistance of an AI coding tool.
//
// The geometry of a file, as the desktop viewer makes it (GeometryStreamer):
// the same iterator settings, element filter, void limit and order of
// representation contexts. The viewer does the rest (streamShapes): one
// mesh per distinct representation, one instance per placement, and the
// .ifcview for the next open.

import type { File } from '@aeco-dev/ifcopenshell';
import { Iterator, Settings } from '@aeco-dev/ifcopenshell/geom';
import type { SettingInput } from '@aeco-dev/ifcopenshell/geom';
import { georefOf } from './georef.js';
import type { Georef } from './georef.js';
import { KERNEL_PLUGINS, ensurePlugin, geometryLibrary, ifcRuntime } from './runtime.js';
import { asNumber, asString } from './values.js';

/**
 * One shape in the form that streamShapes of the viewer takes. When an earlier
 * shape had the same geometry id, the arrays are empty: the viewer uses the
 * earlier geometry.
 */
export interface Shape {
	geometryId: string;
	verts: Float64Array;
	faces: Int32Array;
	materialIds: Int32Array;
	/** rgba per material */
	materials: Float32Array;
	/** 4x4, column-major */
	placement: Float64Array;
	id: number;
	guid: string;
	name: string;
	type: string;
}

/**
 * One part of the work of a file. The iterator plans the work as tasks: one
 * task is one shape, with every element that has it (the occurrences of a
 * mapped shape). A part is each `count`-th task, from the `index`-th: `count`
 * workers that each take one part convert each shape once.
 */
export interface Part {
	index: number;
	count: number;
}

export interface StreamOptions {
	/** only these entity ids */
	only?: Iterable<number> | null;
	/** only this part of the work: the other parts are for other workers */
	part?: Part | null;
	numThreads?: number;
	/** the kernels, in order. The default is KERNEL_PLUGINS */
	kernels?: readonly string[];
	onShape: ( shape: Shape ) => void;
	onProgress?: ( ratio: number ) => void;
	signal?: AbortSignal;
}

export interface StreamResult {
	georef: Georef;
	shapeCount: number;
}

// AppSettings defaults of the desktop viewer.
const VOID_LIMIT = 30;
const DEFAULT_RGBA = [ 0.75, 0.75, 0.78, 1 ];
const EMPTY_F64 = /* @__PURE__ */ new Float64Array( 0 );
const EMPTY_I32 = /* @__PURE__ */ new Int32Array( 0 );
const EMPTY_F32 = /* @__PURE__ */ new Float32Array( 0 );

// The desktop's iterator settings (GeometryStreamer::run).
const baseSettings = (): Record<string, SettingInput> => ( {
	'use-world-coords': false,
	'weld-vertices': true,
	'apply-default-materials': false,
	'reorient-shells': true,
	'layerset-first': true,
	'mesher-linear-deflection': 0.002,
	'mesher-angular-deflection': 1.0,
	'no-wire-intersection-check': true,
} );

function makeSettings( values: Record<string, SettingInput> ): Settings {

	const settings = new Settings();
	for ( const [ key, value ] of Object.entries( values ) ) settings.set( key, value );
	return settings;

}

const TYPE_ORDER = [ 'Model', 'Plan', 'Annotation' ];
const IDENTIFIER_ORDER = [ 'Body', 'Body-FallBack', 'Facetation', 'FootPrint', 'Profile', 'Surface', 'Reference', 'Axis', 'Clearance', 'Box', 'Lighting', 'Annotation', 'CoG' ];
const TARGET_VIEW_ORDER = [ 'MODEL_VIEW', 'PLAN_VIEW', 'REFLECTED_PLAN_VIEW', 'ELEVATION_VIEW', 'SECTION_VIEW', 'GRAPH_VIEW', 'SKETCH_VIEW', 'USERDEFINED', 'NOTDEFINED' ];

function rank( order: string[], value: string ): number {

	const index = value ? order.indexOf( value ) : - 1;
	return index < 0 ? 0 : order.length - index;

}

type Triangulation = ReturnType<NonNullable<ReturnType<NonNullable<ReturnType<Iterator[ 'get' ]>>[ 'asTriangulationElement' ]>>[ 'geometry' ]>;
type Colour = ReturnType<ReturnType<Triangulation[ 'materialAt' ]>[ 'diffuse' ]>;

function colourOf( colour: Colour ): number[] | null {

	try {

		const data = colour.getData();
		return data.length >= 3 ? data : null;

	} catch {

		return null;

	} finally {

		colour.destroy();

	}

}

// One rgba per material, as the desktop reads a style (taxonomy style
// get_color): the surface colour when the style says so, else the diffuse
// one, else grey; alpha from the transparency.
function materialColours( geometry: Triangulation ): Float32Array {

	const count = geometry.materialCount();
	if ( ! count ) return EMPTY_F32;
	const rgba = new Float32Array( count * 4 );
	for ( let i = 0; i < count; i ++ ) {

		const style = geometry.materialAt( i );
		try {

			const surface = style.useSurfaceColor() ? colourOf( style.surface() ) : null;
			const colour = surface ?? colourOf( style.diffuse() );
			const value = colour ? [ colour[ 0 ]!, colour[ 1 ]!, colour[ 2 ]!, 1 ] : [ ...DEFAULT_RGBA ];
			if ( style.hasTransparency() ) value[ 3 ] = 1 - style.transparency();
			rgba.set( value, i * 4 );

		} finally {

			style.destroy();

		}

	}

	return rgba;

}

/**
 * Native iterator threads. They need a pthreads build of the wasm and
 * cross-origin isolation; without both the count is 1, and a request is
 * clamped the same way.
 */
export function iteratorThreads( requested: number | undefined, env: { crossOriginIsolated?: boolean, navigator?: { hardwareConcurrency?: number } } = globalThis, threadsSupported = false ): number {

	if ( ! threadsSupported || ! env.crossOriginIsolated ) return 1;
	const cores = Math.max( 1, Math.min( env.navigator?.hardwareConcurrency || 1, 8 ) );
	const count = Number( requested );
	if ( Number.isInteger( count ) && count > 0 ) return Math.min( count, cores );
	return cores;

}

/**
 * Bonsai's IfcImporter.process_element_filter, as the desktop runs it: every
 * IfcElement (and IfcProxy on IFC2X3 and IFC4) and spatial element, without
 * IfcFeatureElement except IfcSurfaceFeature. An element with more openings
 * than the void limit goes to `gross`, drawn without opening subtractions.
 */
export function elementFilter( file: File, voidLimit = VOID_LIMIT ): { net: Set<number>, gross: Set<number> } {

	const schema = file.schema();
	const elements = [ ...file.byType( 'IfcElement' ) ];
	if ( schema === 'IFC2X3' || schema === 'IFC4' ) elements.push( ...file.byType( 'IfcProxy' ) );
	elements.push( ...file.byType( schema === 'IFC2X3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' ) );
	const net = new Set<number>();
	const gross = new Set<number>();
	for ( const element of elements ) {

		if ( element.isA( 'IfcFeatureElement' ) && ! element.isA( 'IfcSurfaceFeature' ) ) continue;
		const openings = element.isA( 'IfcElement' ) ? element.inverse( 'HasOpenings' ).length : 0;
		( openings > voidLimit ? gross : net ).add( element.id() );

	}

	return { net, gross };

}

/**
 * ifcopenshell.util.representation.get_prioritised_contexts: every
 * IfcGeometricRepresentationContext ranked by (ContextType,
 * ContextIdentifier, TargetView, TargetScale), highest first.
 */
export function prioritisedContexts( file: File ): number[] {

	const infos = file.byType( 'IfcGeometricRepresentationContext' ).map( ( context ) => {

		const sub = context.isA( 'IfcGeometricRepresentationSubContext' );
		return {
			id: context.id(),
			type: rank( TYPE_ORDER, asString( context.get( 'ContextType' ) ) ),
			identifier: rank( IDENTIFIER_ORDER, asString( context.get( 'ContextIdentifier' ) ) ),
			targetView: sub ? rank( TARGET_VIEW_ORDER, asString( context.get( 'TargetView' ) ) ) : 0,
			targetScale: sub ? asNumber( context.get( 'TargetScale' ), 0 ) : 0,
		};

	} );
	infos.sort( ( a, b ) => ( b.type - a.type ) || ( b.identifier - a.identifier ) || ( b.targetView - a.targetView ) || ( b.targetScale - a.targetScale ) );
	return infos.map( ( info ) => info.id );

}

// The tasks the iterator plans for these elements, each one as the ids of
// its elements. Nothing converts.
function planTasks( file: File, library: string, values: Record<string, SettingInput>, ids: Set<number> ): number[][] {

	let settings: Settings | null = null;
	let iterator: Iterator | null = null;
	try {

		settings = makeSettings( { ...values, 'defer-processing-first-element': true } );
		iterator = new Iterator( settings, file, { geometryLibrary: library, include: [ ...ids ] } );
		return iterator.initialize() ? iterator.getTaskProducts().map( ( products ) => products.map( ( product ) => product.id() ) ) : [];

	} finally {

		iterator?.dispose();
		settings?.destroy();

	}

}

// The elements of one part: those of each count-th task. The plan follows
// the contexts as the stream does, so an element is of the first context
// that has a task for it. The plan of a file is the same in each worker.
function partOf( file: File, library: string, ids: Set<number>, values: Record<string, SettingInput>, contexts: number[], { index, count }: Part ): Set<number> {

	const left = new Set( ids );
	const part = new Set<number>();
	let task = 0;
	for ( const context of contexts.length ? contexts : [ null ] ) {

		if ( ! left.size ) break;
		for ( const elements of planTasks( file, library, context === null ? values : { ...values, 'context-ids': [ context ] }, left ) ) {

			const mine = task ++ % count === index;
			for ( const id of elements ) if ( left.delete( id ) && mine ) part.add( id );

		}

	}

	return part;

}

/** Streams the geometry of `file` as the desktop viewer does. */
export async function streamShapes( file: File, { only = null, part = null, numThreads, kernels = KERNEL_PLUGINS, onShape, onProgress, signal }: StreamOptions ): Promise<StreamResult> {

	const runtime = await ifcRuntime();
	await ensurePlugin( runtime, 'mapping', file.schema().toLowerCase() );
	for ( const plugin of kernels ) await ensurePlugin( runtime, 'kernel', plugin );
	const library = geometryLibrary( kernels );

	const threads = iteratorThreads( numThreads, globalThis, ( runtime as { threadsSupported?: boolean } ).threadsSupported === true );
	let { net, gross } = elementFilter( file );
	if ( only ) {

		const keep = new Set( only );
		net = new Set( [ ...net ].filter( ( id ) => keep.has( id ) ) );
		gross = new Set( [ ...gross ].filter( ( id ) => keep.has( id ) ) );

	}

	const contexts = prioritisedContexts( file );
	const settingsOf = ( isGross: boolean ): Record<string, SettingInput> => ( { ...baseSettings(), ...( isGross && { 'disable-opening-subtractions': true } ) } );
	if ( part ) {

		net = partOf( file, library, net, settingsOf( false ), contexts, part );
		gross = partOf( file, library, gross, settingsOf( true ), contexts, part );

	}

	const georef = georefOf( file );
	const total = net.size + gross.size;
	if ( ! total ) {

		onProgress?.( 1 );
		return { georef, shapeCount: 0 };

	}

	const sent = new Set<string>();
	let shapeCount = 0;
	let lastProgress = - 1;

	const runIterator = ( values: Record<string, SettingInput>, remaining: Set<number> ): void => {

		if ( ! remaining.size ) return;
		let settings: Settings | null = null;
		let iterator: Iterator | null = null;
		try {

			settings = makeSettings( values );
			iterator = new Iterator( settings, file, { geometryLibrary: library, include: [ ...remaining ], numThreads: threads } );
			// no geometry for the remaining ids in this context: a later one takes them
			if ( ! iterator.initialize() ) return;
			do {

				if ( signal?.aborted ) throw new Error( 'geometry stream was aborted' );
				const element = iterator.get();
				if ( ! element ) continue;
				const triangulation = element.asTriangulationElement();
				const geometry = triangulation?.geometry() ?? null;
				try {

					if ( ! geometry || ! geometry.vertsBufferSize() || ! geometry.facesBufferSize() ) continue;
					const id = element.id();
					// once an element yields geometry, lower contexts skip it. The
					// iterator gives an element twice when the others of its mapped
					// shape are not in the stream: the second time is not drawn
					if ( ! remaining.delete( id ) ) continue;
					// the representation id: a geometry that was sent comes again with no
					// arrays. The upstream wasm 0.9 has no id: there every shape
					// carries its arrays and the viewer's MeshDedup folds the copies
					const geometryId = ( geometry as { id?: () => string } ).id?.() ?? '';
					const known = geometryId !== '' && sent.has( geometryId );
					if ( geometryId ) sent.add( geometryId );
					onShape( {
						geometryId,
						verts: known ? EMPTY_F64 : geometry.vertsBuffer( Float64Array ),
						faces: known ? EMPTY_I32 : geometry.facesBuffer( Int32Array ),
						materialIds: known ? EMPTY_I32 : geometry.materialIdsBuffer( Int32Array ),
						materials: known ? EMPTY_F32 : materialColours( geometry ),
						placement: element.transformationBuffer( Float64Array ),
						id,
						guid: element.guid(),
						name: element.name(),
						type: element.type(),
					} );
					shapeCount += 1;
					const progress = Math.floor( ( 100 * shapeCount ) / total );
					if ( progress !== lastProgress ) {

						lastProgress = progress;
						onProgress?.( progress / 100 );

					}

				} finally {

					geometry?.destroy();
					triangulation?.destroy();
					element.destroy();

				}

			} while ( iterator.next() );

		} finally {

			iterator?.dispose();
			settings?.destroy();

		}

	};

	// The first context first, so each element gets its preferred
	// representation; later contexts take only what earlier ones did not.
	const runPass = ( ids: Set<number>, isGross: boolean ): void => {

		const remaining = new Set( ids );
		const values = settingsOf( isGross );
		if ( ! contexts.length ) {

			runIterator( values, remaining );
			return;

		}

		for ( const context of contexts ) {

			if ( ! remaining.size ) break;
			runIterator( { ...values, 'context-ids': [ context ] }, remaining );

		}

	};

	runPass( net, false );
	runPass( gross, true );
	onProgress?.( 1 );
	return { georef, shapeCount };

}
