// This file was generated with the assistance of an AI coding tool.
//
// GeometryStreamer (src/ifcviewer/GeometryStreamer.cpp) on the `ifcopenshell`
// package: the geometry iterator over an IFC with the settings, element filter,
// void limit and representation-context priority of the desktop viewer. Each
// shape goes to a sink. The viewer's stream (viewer.streamShapes) does the rest
// of what the desktop does: one mesh per distinct representation, one instance
// per placement, and the .ifcview for the next open.
//
// The worker (../worker.js) streams a whole model. The main thread streams the
// products an edit changed, from the live file.

import * as ifcopenshell from 'ifcopenshell';
import * as ifcopenshellGeom from 'ifcopenshell/geom';
import { computeModelGeoref } from './georef.js';
import { KERNEL, KERNEL_PLUGINS, resolveNumThreads } from '../kernel.js';
import { initIfcOpenShell } from '../../runtime.js';

// AppSettings defaults of the desktop viewer (the kernel: see ../geometry.js).
const VOID_LIMIT = 30;
const LINEAR_DEFLECTION = 0.002;
const ANGULAR_DEFLECTION = 1.0;

const DEFAULT_RGBA = [ 0.75, 0.75, 0.78, 1 ];
const EMPTY_F64 = new Float64Array( 0 );
const EMPTY_I32 = new Int32Array( 0 );
const EMPTY_F32 = new Float32Array( 0 );

let runtime = null;

async function ensurePlugin( kind, id ) {

	if ( runtime.loadedPlugins().includes( `${ kind }:${ id }` ) ) return;
	await runtime.loadPlugin( kind, id );

}

function readSchema( bytes ) {

	const stream = runtime.raw.parse.streamFromString( new TextDecoder().decode( bytes.slice( 0, 4096 ) ) );
	let header, declaration;
	try {

		header = stream.header();
		declaration = header.fileSchema();
		return declaration.schemaIdentifiers()[ 0 ].toLowerCase();

	} finally {

		declaration?.destroy();
		header?.destroy();
		stream.destroy();

	}

}

/**
 * Load the plugins a stream needs, so the first model does not pay for them.
 * Never call this on several workers at once: parallel plugin loads contend.
 */
export async function warmRuntime( schema = 'ifc4' ) {

	runtime ??= await initIfcOpenShell();
	await ensurePlugin( 'schema', schema );
	await ensurePlugin( 'mapping', schema );
	for ( const plugin of KERNEL_PLUGINS ) await ensurePlugin( 'kernel', plugin );
	return runtime;

}

/** Open IFC bytes for streaming, with the plugins its schema and the kernel need. */
export async function openIfc( bytes, filename ) {

	runtime ??= await initIfcOpenShell();
	await warmRuntime( readSchema( bytes ) );
	return ifcopenshell.open( bytes, filename );

}

// The desktop's iterator settings (GeometryStreamer::run).
function baseSettings() {

	return {
		'use-world-coords': false,
		'weld-vertices': true,
		'apply-default-materials': false,
		'reorient-shells': true,
		'layerset-first': true,
		'mesher-linear-deflection': LINEAR_DEFLECTION,
		'mesher-angular-deflection': ANGULAR_DEFLECTION,
		'no-wire-intersection-check': true,
	};

}

function makeSettings( values ) {

	const settings = new ifcopenshellGeom.Settings();
	for ( const [ key, value ] of Object.entries( values ) ) settings.set( key, value );
	return settings;

}

// Bonsai's IfcImporter.process_element_filter, as the desktop runs it: every
// IfcElement (plus IfcProxy on IFC2X3 and IFC4) and spatial element, without
// IfcFeatureElement except IfcSurfaceFeature. An element with more openings
// than the void limit goes to `gross`, drawn without opening subtractions.
export function elementFilter( file, voidLimit = VOID_LIMIT ) {

	const schema = file.schema();
	const elements = [ ...file.byType( 'IfcElement' ) ];
	if ( schema === 'IFC2X3' || schema === 'IFC4' ) elements.push( ...file.byType( 'IfcProxy' ) );
	elements.push( ...file.byType( schema === 'IFC2X3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' ) );

	const net = new Set();
	const gross = new Set();
	for ( const element of elements ) {

		if ( element.isA( 'IfcFeatureElement' ) && ! element.isA( 'IfcSurfaceFeature' ) ) continue;
		let openings = 0;
		if ( element.isA( 'IfcElement' ) ) openings = element.inverse( 'HasOpenings' ).length;

		( openings > voidLimit ? gross : net ).add( element.id() );

	}

	return { net, gross };

}

const TYPE_ORDER = [ 'Model', 'Plan', 'Annotation' ];
const IDENTIFIER_ORDER = [ 'Body', 'Body-FallBack', 'Facetation', 'FootPrint', 'Profile', 'Surface', 'Reference', 'Axis', 'Clearance', 'Box', 'Lighting', 'Annotation', 'CoG' ];
const TARGET_VIEW_ORDER = [ 'MODEL_VIEW', 'PLAN_VIEW', 'REFLECTED_PLAN_VIEW', 'ELEVATION_VIEW', 'SECTION_VIEW', 'GRAPH_VIEW', 'SKETCH_VIEW', 'USERDEFINED', 'NOTDEFINED' ];

function rank( order, value ) {

	if ( ! value ) return 0;
	const index = order.indexOf( value );
	return index < 0 ? 0 : order.length - index;

}

// ifcopenshell.util.representation.get_prioritised_contexts: every
// IfcGeometricRepresentationContext ranked by (ContextType, ContextIdentifier,
// TargetView, TargetScale), highest first.
export function prioritisedContextIds( file ) {

	const infos = file.byType( 'IfcGeometricRepresentationContext' ).map( ( context ) => {

		const sub = context.isA( 'IfcGeometricRepresentationSubContext' );
		return {
			id: context.id(),
			type: rank( TYPE_ORDER, context.get( 'ContextType' ) ),
			identifier: rank( IDENTIFIER_ORDER, context.get( 'ContextIdentifier' ) ),
			targetView: sub ? rank( TARGET_VIEW_ORDER, context.get( 'TargetView' ) ) : 0,
			targetScale: sub ? Number( context.get( 'TargetScale' ) ) || 0 : 0,
		};

	} );
	infos.sort( ( a, b ) => ( b.type - a.type ) || ( b.identifier - a.identifier ) || ( b.targetView - a.targetView ) || ( b.targetScale - a.targetScale ) );
	return infos.map( ( info ) => info.id );

}

function colourOf( colour ) {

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
function materialColours( geometry ) {

	const count = geometry.materialCount();
	if ( ! count ) return EMPTY_F32;
	const rgba = new Float32Array( count * 4 );
	for ( let i = 0; i < count; i ++ ) {

		const style = geometry.materialAt( i );
		try {

			const surface = style.useSurfaceColor() ? colourOf( style.surface() ) : null;
			const colour = surface ?? colourOf( style.diffuse() );
			const value = colour ? [ colour[ 0 ], colour[ 1 ], colour[ 2 ], 1 ] : [ ...DEFAULT_RGBA ];
			if ( style.hasTransparency() ) value[ 3 ] = 1 - style.transparency();
			rgba.set( value, i * 4 );

		} finally {

			style.destroy();

		}

	}

	return rgba;

}

/**
 * Stream the geometry of `file` as the desktop viewer does. `onShape(shape)`
 * gets each shape in the form viewer.streamShapes takes; a shape whose
 * geometry id came before carries empty arrays. `only` limits the stream to
 * those entity ids. `onProgress(ratio)` follows the yielded elements.
 * Resolves with { georef, shapeCount }.
 */
export async function streamGeometry( file, { only = null, numThreads, onShape, onProgress, signal } = {} ) {

	runtime ??= await initIfcOpenShell();
	await ensurePlugin( 'mapping', file.schema().toLowerCase() );
	for ( const plugin of KERNEL_PLUGINS ) await ensurePlugin( 'kernel', plugin );
	const threads = resolveNumThreads( numThreads, globalThis, runtime.threadsSupported === true );

	let { net, gross } = elementFilter( file );
	if ( only ) {

		const keep = new Set( only );
		net = new Set( [ ...net ].filter( ( id ) => keep.has( id ) ) );
		gross = new Set( [ ...gross ].filter( ( id ) => keep.has( id ) ) );

	}

	const georef = computeModelGeoref( file );
	const total = net.size + gross.size;
	if ( ! total ) return { georef, shapeCount: 0 };

	const contexts = prioritisedContextIds( file );
	const sent = new Set();
	let shapeCount = 0;
	let lastProgress = - 1;

	const runIterator = ( values, remaining ) => {

		if ( ! remaining.size ) return;
		let settings, iterator;
		try {

			settings = makeSettings( values );
			iterator = new ifcopenshellGeom.Iterator( settings, file, { geometryLibrary: KERNEL, include: [ ...remaining ], numThreads: threads } );
			// No geometry survived this context for the remaining ids; a
			// later context picks them up.
			if ( ! iterator.initialize() ) return;
			do {

				if ( signal?.aborted ) throw new Error( 'geometry stream was aborted' );
				const element = iterator.get();
				const triangulation = element.asTriangulationElement();
				const geometry = triangulation?.geometry();
				try {

					if ( ! geometry || ! geometry.vertsBufferSize() || ! geometry.facesBufferSize() ) continue;
					const id = element.id();
					// Once an element yields geometry, lower-priority contexts
					// skip it.
					remaining.delete( id );
					// @ifcopenshell/wasm 0.9 does not give the representation id.
					// Without it every shape carries its arrays and the viewer's
					// MeshDedup folds the copies.
					const geometryId = geometry.id?.() ?? '';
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

	// The high-priority context first, so each element gets its preferred
	// representation; later contexts only take what earlier ones did not.
	const runPass = ( ids, isGross ) => {

		const remaining = new Set( ids );
		const values = baseSettings();
		if ( isGross ) values[ 'disable-opening-subtractions' ] = true;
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
