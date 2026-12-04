// This file was generated with the assistance of an AI coding tool.

// The IFC files of the session, in two parts.
//
// The live ifcopenshell files of the models. A model is named by its
// model id, and only by it. What an entity or a file is comes
// from the other tools; this part only knows which file to look in. A pick is
// { objectId?, guid, modelId }; without one, the active object
// (the `active` of bonsai.context) is used.
//
// IFC to shapes: the geometry of a file, and where its georeferencing places
// it. This part takes the file, so it also runs where there is no session.

import * as ifcopenshell from 'ifcopenshell';
import * as ifcopenshellGeom from 'ifcopenshell/geom';
import { Tool } from '../core/tool.js';
import { Element } from './element.js';
import { Project } from './project.js';

// ifcopenshell raises for an id or GlobalId that is not in the file, as in
// Python. Here "not in the file" becomes null, as
// ifcopenshell.api.project.append_asset's by_guid does.
function inFile( find ) {

	try {

		return find();

	} catch {

		return null;

	}

}

// Loads a plugin of the ifcopenshell runtime once.
async function ensurePlugin( runtime, kind, id ) {

	if ( ! runtime.loadedPlugins().includes( `${ kind }:${ id }` ) ) await runtime.loadPlugin( kind, id );

}

// The schema that the header of IFC bytes names, in lower case.
function readSchema( runtime, bytes ) {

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

// AppSettings defaults of the desktop viewer.
const VOID_LIMIT = 30;
const LINEAR_DEFLECTION = 0.002;
const ANGULAR_DEFLECTION = 1.0;

const DEFAULT_RGBA = [ 0.75, 0.75, 0.78, 1 ];
const EMPTY_F64 = new Float64Array( 0 );
const EMPTY_I32 = new Int32Array( 0 );
const EMPTY_F32 = new Float32Array( 0 );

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

const TYPE_ORDER = [ 'Model', 'Plan', 'Annotation' ];
const IDENTIFIER_ORDER = [ 'Body', 'Body-FallBack', 'Facetation', 'FootPrint', 'Profile', 'Surface', 'Reference', 'Axis', 'Clearance', 'Box', 'Lighting', 'Annotation', 'CoG' ];
const TARGET_VIEW_ORDER = [ 'MODEL_VIEW', 'PLAN_VIEW', 'REFLECTED_PLAN_VIEW', 'ELEVATION_VIEW', 'SECTION_VIEW', 'GRAPH_VIEW', 'SKETCH_VIEW', 'USERDEFINED', 'NOTDEFINED' ];

function rank( order, value ) {

	if ( ! value ) return 0;
	const index = order.indexOf( value );
	return index < 0 ? 0 : order.length - index;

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

const SI_PREFIX = {
	EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 1e2, DECA: 1e1,
	DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9, PICO: 1e-12, FEMTO: 1e-15, ATTO: 1e-18,
};

// A plain REAL attribute comes back as a number; a select of defined types
// (IfcValue, IfcMeasureValue) as an EntityInstance with a `wrappedValue`.
function num( value, fallback ) {

	if ( typeof value === 'number' ) return value;
	if ( value && typeof value.attributes === 'function' && value.attributes().includes( 'wrappedValue' ) ) {

		return num( value.get( 'wrappedValue' ), fallback );

	}

	return fallback;

}

function has( entity, attribute ) {

	return entity.attributes().includes( attribute );

}

function unitScale( unit ) {

	if ( ! unit ) return 1;
	if ( unit.isA( 'IfcSIUnit' ) ) return SI_PREFIX[ unit.get( 'Prefix' ) ] ?? 1;
	if ( unit.isA( 'IfcConversionBasedUnit' ) ) {

		const factor = unit.get( 'ConversionFactor' );
		return num( factor.get( 'ValueComponent' ), 1 ) * unitScale( factor.get( 'UnitComponent' ) );

	}

	return 1;

}

// Metres per project length unit (calculate_unit_scale for LENGTHUNIT).
function projectLengthToMeters( file ) {

	const project = file.byType( 'IfcProject' )[ 0 ];
	const assignment = project?.get( 'UnitsInContext' ) ?? file.byType( 'IfcUnitAssignment' )[ 0 ];
	for ( const unit of assignment?.get( 'Units' ) ?? [] ) {

		if ( unit.isA( 'IfcNamedUnit' ) && unit.get( 'UnitType' ) === 'LENGTHUNIT' ) return unitScale( unit );

	}

	return 1;

}

function psetValues( entity, psetName ) {

	for ( const rel of entity.inverse( 'IsDefinedBy' ) ) {

		if ( ! rel.isA( 'IfcRelDefinesByProperties' ) ) continue;
		const pset = rel.get( 'RelatingPropertyDefinition' );
		if ( ! pset?.isA( 'IfcPropertySet' ) || pset.get( 'Name' ) !== psetName ) continue;
		const values = {};
		for ( const prop of pset.get( 'HasProperties' ) ?? [] ) {

			if ( prop.isA( 'IfcPropertySingleValue' ) ) values[ prop.get( 'Name' ) ] = num( prop.get( 'NominalValue' ), undefined );

		}

		return values;

	}

	return null;

}

/** Helmert parameters of the first coordinate operation, or null. */
function helmertParameters( file ) {

	const p = { e: 0, n: 0, h: 0, xaa: 0, xao: 0, scale: 1, fx: 1, fy: 1, fz: 1 };
	if ( file.schema() === 'IFC2X3' ) {

		const project = file.byType( 'IfcProject' )[ 0 ];
		const values = project && psetValues( project, 'ePSet_MapConversion' );
		if ( ! values ) return null;
		p.e = values.Eastings ?? 0;
		p.n = values.Northings ?? 0;
		p.h = values.OrthogonalHeight ?? 0;
		p.xaa = values.XAxisAbscissa ?? 0;
		p.xao = values.XAxisOrdinate ?? 0;
		p.scale = values.Scale ?? 1;

	} else {

		const operation = file.byType( 'IfcCoordinateOperation' )[ 0 ];
		if ( ! operation ) return null;
		if ( operation.isA( 'IfcMapConversion' ) ) {

			p.e = num( operation.get( 'Eastings' ), 0 );
			p.n = num( operation.get( 'Northings' ), 0 );
			p.h = num( operation.get( 'OrthogonalHeight' ), 0 );
			p.xaa = num( operation.get( 'XAxisAbscissa' ), 0 );
			p.xao = num( operation.get( 'XAxisOrdinate' ), 0 );
			p.scale = num( operation.get( 'Scale' ), 1 );
			if ( operation.isA( 'IfcMapConversionScaled' ) ) {

				const prefix = has( operation, 'FactorX' ) ? 'Factor' : 'Scale';
				p.fx = num( operation.get( `${ prefix }X` ), 1 );
				p.fy = num( operation.get( `${ prefix }Y` ), 1 );
				p.fz = num( operation.get( `${ prefix }Z` ), 1 );

			}

		} else if ( operation.isA( 'IfcRigidOperation' ) ) {

			p.e = num( operation.get( 'FirstCoordinate' ), 0 );
			p.n = num( operation.get( 'SecondCoordinate' ), 0 );
			p.h = num( operation.get( 'Height' ), 0 );

		} else {

			return null;

		}

	}

	if ( p.scale === 0 ) p.scale = 1;
	if ( p.xaa === 0 && p.xao === 0 ) p.xaa = 1;
	return p;

}

// Row-major 4x4 helpers; the .ifcview wants column-major, converted at the end.
function multiply( a, b ) {

	const out = new Array( 16 ).fill( 0 );
	for ( let r = 0; r < 4; r ++ ) for ( let c = 0; c < 4; c ++ ) for ( let k = 0; k < 4; k ++ ) out[ r * 4 + c ] += a[ r * 4 + k ] * b[ k * 4 + c ];
	return out;

}

function normalize( v ) {

	const length = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ) || 1;
	return [ v[ 0 ] / length, v[ 1 ] / length, v[ 2 ] / length ];

}

function cross( a, b ) {

	return [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];

}

// IfcAxis2Placement3D as a row-major matrix, translation scaled to metres.
function axis2Placement( placement, toMeters ) {

	const ratios = ( direction, fallback ) => direction ? [ ...direction.get( 'DirectionRatios' ), 0, 0 ].slice( 0, 3 ) : fallback;
	const origin = [ ...placement.get( 'Location' ).get( 'Coordinates' ), 0, 0 ].slice( 0, 3 );
	const z = normalize( has( placement, 'Axis' ) ? ratios( placement.get( 'Axis' ), [ 0, 0, 1 ] ) : [ 0, 0, 1 ] );
	const ref = has( placement, 'RefDirection' ) ? ratios( placement.get( 'RefDirection' ), [ 1, 0, 0 ] ) : [ 1, 0, 0 ];
	const dot = ref[ 0 ] * z[ 0 ] + ref[ 1 ] * z[ 1 ] + ref[ 2 ] * z[ 2 ];
	const x = normalize( [ ref[ 0 ] - dot * z[ 0 ], ref[ 1 ] - dot * z[ 1 ], ref[ 2 ] - dot * z[ 2 ] ] );
	const y = cross( z, x );
	return [
		x[ 0 ], y[ 0 ], z[ 0 ], origin[ 0 ] * toMeters,
		x[ 1 ], y[ 1 ], z[ 1 ], origin[ 1 ] * toMeters,
		x[ 2 ], y[ 2 ], z[ 2 ], origin[ 2 ] * toMeters,
		0, 0, 0, 1,
	];

}

// Inverse of a rigid transform: transpose the rotation, rotate back the translation.
function inverseRigid( m ) {

	const out = [ m[ 0 ], m[ 4 ], m[ 8 ], 0, m[ 1 ], m[ 5 ], m[ 9 ], 0, m[ 2 ], m[ 6 ], m[ 10 ], 0, 0, 0, 0, 1 ];
	for ( let r = 0; r < 3; r ++ ) out[ r * 4 + 3 ] = - ( out[ r * 4 ] * m[ 3 ] + out[ r * 4 + 1 ] * m[ 7 ] + out[ r * 4 + 2 ] * m[ 11 ] );
	return out;

}

function worldCoordinateSystem( file ) {

	let wcs = null;
	for ( const context of file.byTypeExclSubtypes( 'IfcGeometricRepresentationContext' ) ) {

		const placement = context.get( 'WorldCoordinateSystem' );
		if ( ! placement?.isA( 'IfcAxis2Placement3D' ) ) continue;
		wcs = placement;
		if ( context.get( 'ContextType' ) === 'Model' ) break;

	}

	return wcs;

}

export class Ifc extends Tool {

	static activePick() {

		return this.bonsai.context.get().active;

	}

	// The live file of a model, or null.
	static get( modelId ) {

		return this.bonsai.tool.Models.get( modelId )?.file ?? null;

	}

	// The model id when exactly one model has a live file, else null. A page
	// with one model needs no model id; with two it must give one.
	static only() {

		const live = this.bonsai.tool.Models.list().filter( ( record ) => record.file );
		return live.length === 1 ? live[ 0 ].modelId : null;

	}

	// An entity of a model's live file by STEP id, or null when there is no
	// file, no such id, or it is not an `ifcClass` (when given).
	static byId( modelId, id, ifcClass ) {

		const file = this.get( modelId );
		if ( ! file || ! Number.isInteger( id ) ) return null;
		const entity = inFile( () => file.byId( id ) );
		return entity && ( ! ifcClass || entity.isA( ifcClass ) ) ? entity : null;

	}

	// An entity of a model's live file by GlobalId, or null.
	static byGuid( modelId, guid ) {

		const file = this.get( modelId );
		return file && guid ? inFile( () => file.byGuid( guid ) ) : null;

	}

	// Every entity of one class in a model's live file. `Window` is `IfcWindow`.
	static byType( modelId, ifcClass ) {

		const name = this.className( ifcClass );
		const file = this.get( modelId );
		return name && file ? file.byType( name ) : [];

	}

	// The entity with this GlobalId in any live file, and the model it is in, or null.
	static find( guid ) {

		if ( ! guid ) return null;
		for ( const model of this.bonsai.tool.Models.list() ) {

			const entity = model.file ? inFile( () => model.file.byGuid( guid ) ) : null;
			if ( entity ) return { entity, model };

		}

		return null;

	}

	// The live entity of a pick, or of the active element; null in a model
	// with no live file.
	static entity( pick = this.activePick() ) {

		return pick?.guid && pick.modelId ? this.byGuid( pick.modelId, pick.guid ) : null;

	}

	// GlobalId of a pick, or of the active element.
	static globalId( pick = this.activePick() ) {

		return pick?.guid || null;

	}

	// What the properties panel shows of a pick: Element.describe of its live
	// entity, or, with no live file, what the viewer knows (class, name).
	static describe( pick = this.activePick() ) {

		if ( ! pick?.objectId && ! pick?.guid ) {

			return { entity: { entity_class: 'No item selected', predefined_type: '' }, attributes: [], relationships: [], property_sets: [], quantity_sets: [] };

		}

		const entity = this.entity( pick );
		const state = entity ? Element.describe( entity ) : {
			// A click alone has no name until the viewer's element table is read.
			entity: { entity_class: pick.type || 'IfcProduct', predefined_type: 'N/A' },
			attributes: pick.name ? [ { key: 'Name', value: pick.name } ] : [],
			relationships: [],
			property_sets: [],
			quantity_sets: [],
		};
		if ( pick.guid && ! state.attributes.some( ( attribute ) => attribute.key === 'GlobalId' ) ) state.attributes.unshift( { key: 'GlobalId', value: pick.guid } );
		return state;

	}

	// What a model holds (Project.summary), with its id.
	static summary( record ) {

		return {
			modelId: record.modelId,
			name: record.name,
			...( record.file ? Project.summary( record.file ) : { schema: null, project: null, products: null, types: null } ),
		};

	}

	// 'window' → 'IfcWindow'; an empty name gives ''.
	static className( value ) {

		const raw = String( value ?? '' ).trim();
		if ( ! raw ) return '';
		return /^ifc/i.test( raw ) ? raw : `Ifc${ raw[ 0 ].toUpperCase() }${ raw.slice( 1 ) }`;

	}

	// A blank IFC4 file (Project.blank), once the IFC4 schema is loaded. The
	// caller registers it with Models.set or Models.add.
	static async createBlank( name = 'Project' ) {

		await this.loadSchema( 'ifc4' );
		return Project.blank( name );

	}

	// Counts an edit of a model's live file: its record gets the next
	// `revision`, so the panels that show the model read it again and a
	// save writes the live file.
	static changed( modelId ) {

		const { Models } = this.bonsai.tool;
		const record = Models.get( modelId );
		if ( record ) Models.write( Models.list().map( ( item ) => item === record ? { ...record, revision: record.revision + 1 } : item ) );

	}

	// IFC TO SHAPES
	//
	// The geometry of a file as the desktop viewer makes it (GeometryStreamer):
	// the same iterator settings, element filter, void limit and order of
	// representation contexts. These take the file they work on and use no
	// session, so the convert worker (src/convert-worker.js) calls them on
	// this class as it is. The viewer does the rest (viewer.streamShapes): one
	// mesh per distinct representation, one instance per placement, and the
	// .ifcview for the next open.

	// One kernel, the fast one: each element goes to the first kernel that
	// converts it. cgal-simple takes most faceted geometry, manifold and
	// OpenCASCADE take the rest, and passthrough gives the tessellated items as
	// they are. It needs an ifcopenshell wasm build with myoualid/IfcOpenShell#36,
	// where the CGAL kernel plugins load and run.
	static KERNEL = 'hybrid-cgal-simple-manifold-opencascade-passthrough';
	static KERNEL_PLUGINS = Object.freeze( [ 'cgal-simple', 'manifold', 'opencascade', 'passthrough' ] );

	// Native iterator threads. The desktop streamer uses every core. In the
	// browser they need a pthreads build of the wasm, which in turn needs
	// cross-origin isolation (SharedArrayBuffer). The current build has no
	// pthreads, and `numThreads > 1` throws there, so the count is 1 unless the
	// runtime reports thread support. Explicit requests are clamped the same way.
	static threads( requested, env = globalThis, threadsSupported = false ) {

		if ( ! threadsSupported || ! env.crossOriginIsolated ) return 1;
		const cores = Math.max( 1, Math.min( env.navigator?.hardwareConcurrency || 1, 8 ) );
		const count = Number( requested );
		if ( Number.isInteger( count ) && count > 0 ) return Math.min( count, cores );
		return cores;

	}

	/**
	 * Load the plugins a stream needs, so the first model does not pay for them.
	 * Never call this on several workers at once: parallel plugin loads contend.
	 */
	static async warm( schema = 'ifc4' ) {

		const runtime = await this.runtime();
		await ensurePlugin( runtime, 'schema', schema );
		await ensurePlugin( runtime, 'mapping', schema );
		for ( const plugin of this.KERNEL_PLUGINS ) await ensurePlugin( runtime, 'kernel', plugin );
		return runtime;

	}

	// The ifcopenshell runtime. Its wasm starts once for the page (or the
	// worker), on the first call: every session shares it.
	static runtime() {

		Ifc._runtime ??= ifcopenshell.init();
		return Ifc._runtime;

	}

	static async loadSchema( schema ) {

		await ensurePlugin( await this.runtime(), 'schema', schema );

	}

	// Opens IFC bytes: reads FILE_SCHEMA from the first 4 KB and loads what
	// that schema needs. For streaming, that is also the mapping and the
	// kernel. `lazy` is a live file: one index pass, then each instance is
	// parsed when a panel or a tool first reads it.
	static async open( bytes, filename, { lazy = false } = {} ) {

		const schema = readSchema( await this.runtime(), bytes );
		if ( lazy ) await this.loadSchema( schema );
		else await this.warm( schema );
		return ifcopenshell.open( bytes, filename, lazy ? { lazy: true } : undefined );

	}

	// Bonsai's IfcImporter.process_element_filter, as the desktop runs it: every
	// IfcElement (plus IfcProxy on IFC2X3 and IFC4) and spatial element, without
	// IfcFeatureElement except IfcSurfaceFeature. An element with more openings
	// than the void limit goes to `gross`, drawn without opening subtractions.
	static elementFilter( file, voidLimit = VOID_LIMIT ) {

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

	// ifcopenshell.util.representation.get_prioritised_contexts: every
	// IfcGeometricRepresentationContext ranked by (ContextType, ContextIdentifier,
	// TargetView, TargetScale), highest first.
	static prioritisedContexts( file ) {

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

	/**
	 * Stream the geometry of `file` as the desktop viewer does. `onShape(shape)`
	 * gets each shape in the form viewer.streamShapes takes; a shape whose
	 * geometry id came before carries empty arrays. `only` limits the stream to
	 * those entity ids. `onProgress(ratio)` follows the yielded elements.
	 * Resolves with { georef, shapeCount }.
	 */
	static async stream( file, { only = null, numThreads, onShape, onProgress, signal } = {} ) {

		const runtime = await this.runtime();
		await ensurePlugin( runtime, 'mapping', file.schema().toLowerCase() );
		for ( const plugin of this.KERNEL_PLUGINS ) await ensurePlugin( runtime, 'kernel', plugin );
		const threads = this.threads( numThreads, globalThis, runtime.threadsSupported === true );

		let { net, gross } = this.elementFilter( file );
		if ( only ) {

			const keep = new Set( only );
			net = new Set( [ ...net ].filter( ( id ) => keep.has( id ) ) );
			gross = new Set( [ ...gross ].filter( ( id ) => keep.has( id ) ) );

		}

		const georef = this.georef( file );
		const total = net.size + gross.size;
		if ( ! total ) return { georef, shapeCount: 0 };

		const contexts = this.prioritisedContexts( file );
		const sent = new Set();
		let shapeCount = 0;
		let lastProgress = - 1;

		const runIterator = ( values, remaining ) => {

			if ( ! remaining.size ) return;
			let settings, iterator;
			try {

				settings = makeSettings( values );
				iterator = new ifcopenshellGeom.Iterator( settings, file, { geometryLibrary: this.KERNEL, include: [ ...remaining ], numThreads: threads } );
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

	/**
	 * { hasCoordinateOperation, matrix: Float64Array(16) column-major in metres,
	 *   projectLengthToMeters, mapUnitToMeters }, as the desktop's ModelGeoref and
	 * the viewer's streamEnd take it. Without a coordinate operation the matrix is
	 * the identity and the units are still filled.
	 */
	static georef( file ) {

		const projectToMeters = projectLengthToMeters( file );
		const params = helmertParameters( file );
		if ( ! params ) {

			const matrix = new Float64Array( 16 );
			matrix[ 0 ] = matrix[ 5 ] = matrix[ 10 ] = matrix[ 15 ] = 1;
			return { hasCoordinateOperation: false, matrix, projectLengthToMeters: projectToMeters, mapUnitToMeters: projectToMeters };

		}

		const mapUnitToMeters = projectToMeters / params.scale;

		const theta = Math.atan2( params.xao, params.xaa );
		const c = Math.cos( theta );
		const s = Math.sin( theta );
		const helmert = [
			c * params.fx, - s * params.fy, 0, params.e * mapUnitToMeters,
			s * params.fx, c * params.fy, 0, params.n * mapUnitToMeters,
			0, 0, params.fz, params.h * mapUnitToMeters,
			0, 0, 0, 1,
		];

		const wcs = worldCoordinateSystem( file );
		const rowMajor = wcs ? multiply( helmert, inverseRigid( axis2Placement( wcs, projectToMeters ) ) ) : helmert;
		const matrix = new Float64Array( 16 );
		for ( let r = 0; r < 4; r ++ ) for ( let col = 0; col < 4; col ++ ) matrix[ col * 4 + r ] = rowMajor[ r * 4 + col ];
		return { hasCoordinateOperation: true, matrix, projectLengthToMeters: projectToMeters, mapUnitToMeters };

	}

}
