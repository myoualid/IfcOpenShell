// This file was generated with the assistance of an AI coding tool.

// What index.html asks IfcOpenShell about an open .ifc: its geometry and its
// data. A file that is viewed is open in a worker of its own, so the page stays free.
// A file that is edited is open in the page, that imports this file: see #editor there.

let bring = ( address ) => import( address );
let raw = null; // IfcOpenShell
let fs = null; // its files, in memory
let ready = null;
const stock = {}; // its wasm files that the page has, by address
export const files = new Map(); // each open file by its native pointer: { file, library, schema }

// The modules of the package, downloaded when something first needs them. One after
// the other: they import each other in circles, which es-module-shims cannot load two at a time.
export async function load( ...paths ) {

	const modules = [];
	for ( const path of paths ) modules.push( await bring( `@aeco-dev/ifcopenshell/${ path }` ) );
	return modules;

}

export const util = ( ...names ) => load( ...names.map( ( name ) => `dist/util/${ name }.js` ) );

// IfcOpenShell itself, once. files: the wasm files by address. What is not in there is downloaded when it is needed.
export function start( { kind, files, imports }, importer = bring ) {

	bring = importer;
	Object.assign( stock, files );
	return ready ??= ( async () => {

		const [ { init }, { resolveWasmAssets } ] = await load( 'dist/index.js', `${ kind }/browser.js` );
		const assets = await resolveWasmAssets();
		const pluginLoader = async ( url ) => stock[ url ] ? new Uint8Array( await stock[ url ].arrayBuffer() ) : assets.pluginLoader( url );
		const wasmBinary = await pluginLoader( assets.wasmUrl );
		const mainScriptUrlOrBlob = new Blob( [ `import '${ new URL( imports.imports[ '@aeco-dev/ifcopenshell/wasm-threads/thread' ], import.meta.url ) }';` ], { type: 'text/javascript' } ); // for the threads: a worker cannot start from a file of another site, but it can import one
		( { raw, fs } = await init( { wasmAssets: { ...assets, initModule: ( options ) => assets.initModule( { ...options, wasmBinary, mainScriptUrlOrBlob } ) }, pluginLoader } ) );

	} )();

}

export async function loadPlugins( plugins ) {

	for ( const [ type, name ] of plugins ) await raw.loadPlugin( type, name );

}

// setup: { input, kind, plugins, library, schema, files }. The bytes of the file
// are let go here: what stays is the parsed file, until close().
export async function open( setup, readonly ) {

	const times = [ performance.now() ];
	await start( setup );
	await loadPlugins( setup.plugins );
	times.push( performance.now() );
	const [ { File } ] = await load( 'dist/index.js' );
	const bytes = new Uint8Array( await setup.input.arrayBuffer() );
	times.push( performance.now() );
	const file = File.open( bytes, setup.input.name, { readonly } );
	times.push( performance.now() );
	const [ started, read, opened ] = times.slice( 1 ).map( ( time, i ) => Math.round( time - times[ i ] ) );
	return { model: keep( file, setup ), times: { started, read, opened } };

}

export function keep( file, { library, schema } ) {

	const model = { file, library, schema };
	files.set( file.filePointer(), model );
	return model;

}

// Frees the file in the wasm memory, with everything that was read from it.
export function close( { file } ) {

	files.delete( file.filePointer() );
	file.destroy();

}

// The .ifc as it is now.
export function bytesOf( { file } ) {

	file.write( '/saved.ifc' );
	try {

		return fs.readFile( '/saved.ifc' );

	} finally {

		fs.unlink( '/saved.ifc' );

	}

}

export const JOBS = {

	// The map position of the file, as the viewer takes it: a matrix from the file to
	// the map. As in the desktop viewer, a file that gives no scale has its map in project units.
	async georef( { file } ) {

		// most files have none: then util is not downloaded for it
		if ( ! ( file.schema() === 'IFC2X3' ? file.byType( 'IfcPropertySet' ).some( ( { Name } ) => Name === 'ePSet_MapConversion' ) : file.byType( 'IfcCoordinateOperation' ).length ) ) return { hasCoordinateOperation: false };
		const [ { getCrs, getHelmertTransformationParameters }, { a2p }, { getProjectUnit, getUnitScale, getUnitSymbol } ] = await util( 'geolocation', 'placement', 'unit' );
		const helmert = getHelmertTransformationParameters( file );
		if ( ! helmert ) return { hasCoordinateOperation: false };
		const length = getProjectUnit( file, 'LENGTHUNIT' );
		const unit = length ? getUnitScale( length ) : 1; // in metres
		const { e, n, h, xaa, xao, scale, factor_x, factor_y, factor_z } = helmert;
		const mapUnit = unit / scale;
		const [ x, y, z ] = [ e, n, h ].map( ( value ) => value * mapUnit );
		// Chrome rounds what translate() and scale() take to 7 digits: 25 cm on a map. The numbers of a matrix it keeps.
		const matrix = new DOMMatrix( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1 ] )
			.rotate( 0, 0, Math.atan2( xao, xaa ) * 180 / Math.PI )
			.multiply( new DOMMatrix( [ factor_x, 0, 0, 0, 0, factor_y, 0, 0, 0, 0, factor_z, 0, 0, 0, 0, 1 ] ) );
		const contexts = file.byTypeExclSubtypes( 'IfcGeometricRepresentationContext' );
		const wcs = ( contexts.find( ( { ContextType } ) => ContextType === 'Model' ) ?? contexts[ 0 ] )?.WorldCoordinateSystem;
		if ( wcs?.isA( 'IfcAxis2Placement3D' ) ) {

			const rows = Array.from( a2p( wcs.Location.Coordinates.map( ( value ) => value * unit ), wcs.Axis?.DirectionRatios ?? [ 0, 0, 1 ], wcs.RefDirection?.DirectionRatios ?? [ 1, 0, 0 ] ), ( row ) => Array.from( row ) );
			matrix.multiplySelf( new DOMMatrix( [ 0, 1, 2, 3 ].flatMap( ( column ) => rows.map( ( row ) => row[ column ] ) ) ).invertSelf() );

		}

		const crs = getCrs( file );
		const named = crs?.MapUnit; // in IFC2X3 a word, not a unit
		const unscaled = Boolean( named?.isA && Math.abs( getUnitScale( named ) / mapUnit - 1 ) > 0.01 ); // the map is in another unit, and the file does not scale to it
		const its = [ named, length ].find( ( one ) => one?.isA && Math.abs( getUnitScale( one ) / mapUnit - 1 ) < 0.01 );
		return { hasCoordinateOperation: true, matrix: matrix.toFloat64Array(), projectLengthToMeters: unit, mapUnitToMeters: mapUnit, mapUnit: its ? getUnitSymbol( its ) : Math.abs( mapUnit - 1 ) < 0.01 ? 'm' : '', crs: crs?.Name, unscaled };

	},

	// The geometry in `count` parts for as many workers, each as the ids of its
	// elements. The iterator says which elements have the same shape: they stay
	// together, so no shape is built twice.
	plan( model, { count } ) {

		const parts = Array.from( { length: count }, () => [] );
		const seen = new Set();
		iterate( model, { 'defer-processing-first-element': true }, elementIds( model ), 1, ( iterator ) => iterator.getTaskProducts().forEach( ( products, i ) => {

			for ( const id of products.map( ( product ) => product.id() ) ) if ( ! seen.has( id ) ) parts[ i % count ].push( id ) && seen.add( id );

		} ) );
		return parts;

	},

	// The shapes as viewer.streamShapes takes them: one mesh per representation, one
	// instance per element, as the desktop viewer streams an .ifc.
	stream( model, { ids = elementIds( model ), threads = 1 }, send ) {

		let batch = [];
		let since = performance.now();
		const meshes = new Set();
		const drawn = new Set();
		const hand = ( progress ) => {

			send( { shapes: batch, progress }, batch.flatMap( ( { verts, faces } ) => verts ? [ verts.buffer, faces.buffer ] : [] ) );
			batch = [];
			since = performance.now();

		};

		iterate( model, {}, ids, threads, ( iterator ) => {

			do {

				withGeometry( iterator.get(), ( geometry, element ) => {

					const id = element.id();
					if ( drawn.has( id ) ) return;
					drawn.add( id );
					const geometryId = geometry.id();
					batch.push( {
						geometryId,
						...( meshes.has( geometryId ) ? {} : { verts: geometry.vertsBuffer( Float64Array ), faces: geometry.facesBuffer( Int32Array ), materialIds: geometry.materialIdsBuffer( Int32Array ), materials: colours( geometry ) } ),
						placement: element.transformationBuffer( Float64Array ),
						id, guid: element.guid(), name: element.name(), type: element.type(),
					} );
					meshes.add( geometryId );

				} );
				if ( batch.length >= 200 || batch.length && performance.now() - since > 100 ) hand( iterator.progress() / 100 );

			} while ( iterator.next() );

		} );
		hand( 1 );
		return { shapes: drawn.size, meshes: meshes.size };

	},

	// The GlobalIds of the elements that have a shape in the file.
	shaped: ( model ) => elementIds( model ).map( ( id ) => model.file.byId( id ) ).filter( ( { Representation } ) => Representation ).map( ( { GlobalId } ) => GlobalId ),

	// The shape of one element.
	shape: ( model, { guid } ) => shapeOf( model, guid, ( geometry, element ) => ( { verts: geometry.vertsBuffer( Float64Array ), faces: geometry.facesBuffer( Int32Array ), placement: element.transformationBuffer( Float64Array ) } ) ),

	// What the file says about one element or one element type. The set of an element has its own properties, and those of its type.
	async describe( model, { guid } ) {

		const { file } = model;
		const [ { getContainer, getMaterials, getPsets, getType, getTypes } ] = await util( 'element' );
		const element = file.byGuid( guid );
		const placed = ! element.isA( 'IfcTypeObject' );
		const type = placed ? getType( element ) : null;
		const sets = getPsets( element );
		const { set, layers } = ( await layersOf( file ) )( element, placed ? [] : [ ...getTypes( element ) ] );
		return {
			layers: layers && {
				layers,
				shared: ( await usersOf( file, set ) ).filter( ( user ) => ! user.isA( 'IfcTypeObject' ) ).length,
				materials: [ ...new Set( file.byType( 'IfcMaterial' ).map( ( { Name } ) => Name ) ) ].sort( ( a, b ) => a.localeCompare( b ) ),
			},
			type: type && { guid: type.GlobalId, name: type.Name || type.isA() },
			attributes: Object.fromEntries( [ 'Name', 'Description', 'ObjectType', 'ElementType', 'Tag' ].filter( ( name ) => name in element ).map( ( name ) => [ name, element[ name ] ] ) ),
			facts: {
				Material: layers ? null : [ ...new Set( getMaterials( element ).map( ( { Name } ) => Name ) ) ].join( ', ' ),
				...( placed && {
					'Located in': getContainer( element )?.Name,
					Size: reach( model, guid )?.map( ( [ low, high ] ) => ( high - low ).toFixed( 2 ) ).join( ' × ' ).concat( ' m' ),
				} ),
			},
			sets: plain( sets ),
			fixed: Object.keys( sets ).filter( ( name ) => ! [ 'IfcPropertySet', 'IfcElementQuantity' ].includes( model.file.byId( sets[ name ].id ).isA() ) ), // what a door or window has
		};

	},

	// Where an element is, as seen from each of its frames, and how many elements go with it. The
	// positions are in metres, and on the map in the unit of the map. No frames: it cannot be worked out.
	async placement( { file }, { guid } ) {

		const element = file.byGuid( guid );
		if ( ! element.ObjectPlacement ) return null;
		if ( ! isPlaced( element ) ) return { grid: [ element.ObjectPlacement, ...aboveOf( element.ObjectPlacement ) ].some( ( one ) => one.isA( 'IfcGridPlacement' ) ) };
		const { frames, along, matrix } = await framesOf( file, element );
		return {
			local: element.ObjectPlacement.isA( 'IfcLocalPlacement' ), // else it is along a line
			along: along.filter( ( one ) => ! one.isA( 'IfcFeatureElement' ) && ! one.isA( 'IfcPort' ) ).length,
			frames: frames.map( ( { name, ifcClass, unit, scale, from } ) => {

				const seen = from( matrix );
				return { name, ifcClass, unit, position: [ 0, 1, 2 ].map( ( i ) => seen[ i ][ 3 ] * scale ), turns: turnsOf( seen ) };

			} ),
		};

	},

	// The spatial structure, below the project: each part with what is in it.
	async structure( { file } ) {

		const [ { getComponents, getContained, getParts } ] = await util( 'element' );
		const seen = new Set(); // an element can be in a storey and in an assembly: it shows once
		const read = ( element ) => ( {
			guid: element.GlobalId, name: element.Name || element.isA(), type: element.isA(), spatial: ! element.isA( 'IfcElement' ),
			level: element.isA( 'IfcBuildingStorey' ) ? element.Elevation ?? 0 : 0,
			below: [ ...getParts( element ), ...getComponents( element ), ...getContained( element ) ].filter( ( part ) => ! seen.has( part.id() ) && seen.add( part.id() ) ).map( read ),
		} );
		return file.byType( 'IfcProject' ).flatMap( ( project ) => read( project ).below );

	},

	// The element types, or only some of them and those of some elements. Each has what is placed
	// of it: the GlobalId of an element, or those of its parts if it has no shape itself. And the
	// tool of the page that places one more: none for a space, or if there is no shape to go by.
	// What is made of layers or from a profile has that too, to draw it: see sectionOf().
	async assets( model, { guids } ) {

		const { file } = model;
		const [ { getDecomposition, getMaterial, getType, getTypes } ] = await util( 'element' );
		const section = await sectionOf( model );
		const shown = ( element ) => ( element.Representation ? [ element ] : [ ...getDecomposition( element ) ] ).map( ( { GlobalId } ) => GlobalId );
		const types = guids ? new Set( present( file, guids ).map( ( element ) => element.isA( 'IfcTypeObject' ) ? element : getType( element ) ).filter( Boolean ) ) : file.byType( 'IfcTypeObject' );
		return [ ...types ].map( ( type ) => {

			const placed = [ ...getTypes( type ) ];
			return { guid: type.GlobalId, name: type.Name || type.isA(), type: type.isA(), tool: toolOf( type, placed, getMaterial( type ) ), placed: placed.map( shown ), ...section( type, placed ) };

		} );

	},

};

function geometrySettings( more = {} ) {

	const settings = raw.geom.createSettings();
	const values = { 'use-world-coords': false, 'weld-vertices': true, 'apply-default-materials': false, 'reorient-shells': true, 'layerset-first': true, 'mesher-linear-deflection': 0.002, 'mesher-angular-deflection': 1.0, 'no-wire-intersection-check': true, ...more };
	for ( const [ key, value ] of Object.entries( values ) ) settings.set( key, value );
	return settings;

}

// Elements without a shape give an iterator that does not start: then there is nothing to do.
function iterate( { file, library }, values, ids, threads, run ) {

	const settings = geometrySettings( values );
	const iterator = raw.geom.createIteratorWithIncludeExcludeId( library, settings, file, ids, true, threads );
	try {

		if ( ids.length && iterator?.initialize() ) run( iterator );

	} finally {

		iterator?.dispose();
		settings.destroy();

	}

}

// The triangles of what the kernel made, if it has some.
function withGeometry( element, read ) {

	const triangulation = element?.asTriangulationElement();
	const geometry = triangulation?.geometry();
	try {

		return geometry?.vertsBufferSize() && geometry.facesBufferSize() ? read( geometry, element ) : null;

	} finally {

		for ( const part of [ geometry, triangulation, element ] ) part?.destroy();

	}

}

// If IfcOpenShell can work out where an element is. It cannot by a grid, nor if the axes in the file
// are not valid: such an element, and what is relative to it, is drawn at the zero of the file.
export function isPlaced( { ObjectPlacement } ) {

	if ( ! ObjectPlacement ) return true;
	const settings = raw.geom.createSettings();
	try {

		const matrix = raw.geom.mapShape( settings, ObjectPlacement ); // an empty one if it cannot
		try {

			return Boolean( raw.geom.taxonomyMatrix4Components( matrix ) );

		} finally {

			matrix.destroy?.();

		}

	} catch {

		return false;

	} finally {

		settings.destroy();

	}

}

function shapeOf( { file, library }, guid, read ) {

	const element = file.byGuid( guid );
	if ( ! isPlaced( element ) ) return null;
	const settings = geometrySettings();
	try {

		return withGeometry( raw.geom.createShape( settings, element, null, library ), read );

	} finally {

		settings.destroy();

	}

}

// The elements to draw, as the desktop viewer filters them: each IfcElement
// (and IfcProxy) and spatial element, without IfcFeatureElement except IfcSurfaceFeature.
function elementIds( { file, schema } ) {

	const classes = [ 'IfcElement', ...( schema !== 'ifc4x3_add2' ? [ 'IfcProxy' ] : [] ), schema === 'ifc2x3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' ];
	const ids = new Set();
	for ( const name of classes ) for ( const element of file.byType( name ) ) {

		if ( ! element.isA( 'IfcFeatureElement' ) || element.isA( 'IfcSurfaceFeature' ) ) ids.add( element.id() );

	}

	return [ ...ids ];

}

// One rgba per material: the surface colour when the style says so, else the
// diffuse one, else grey; alpha from the transparency.
function colours( geometry ) {

	const count = geometry.materialCount();
	const rgba = new Float32Array( count * 4 );
	for ( let i = 0; i < count; i ++ ) {

		const style = geometry.materialAt( i );
		const pick = style.useSurfaceColor() ? style.surface() : style.diffuse();
		let value = [ 0.75, 0.75, 0.78, 1 ];
		try {

			const data = pick.getData();
			if ( data.length >= 3 ) value = [ data[ 0 ], data[ 1 ], data[ 2 ], 1 ];

		} catch { /* no colour: grey */ }

		if ( style.hasTransparency() ) value[ 3 ] = 1 - style.transparency();
		rgba.set( value, i * 4 );
		pick.destroy();
		style.destroy();

	}

	return rgba;

}

// The elements that are in the file, of some that can be gone.
export const present = ( file, guids ) => guids.flatMap( ( guid ) => {

	try {

		return file.byGuid( guid );

	} catch {

		return [];

	}

} );

// The tool of the page that places one more of a type, or of an element without a type.
export function toolOf( type, placed, material ) {

	const is = ( ...names ) => names.some( ( name ) => type.isA( name ) );
	if ( is( 'IfcWall', 'IfcWallType' ) ) return 'wall';
	if ( is( 'IfcSlab', 'IfcSlabType' ) ) return 'slab';
	if ( is( 'IfcDoor' ) ) return 'door';
	if ( is( 'IfcWindow' ) ) return 'window';
	if ( is( 'IfcColumn', 'IfcPile' ) ) return 'column';
	if ( is( 'IfcBeam', 'IfcMember' ) ) return 'beam';
	if ( is( 'IfcElement' ) ) return 'item';
	if ( ! is( 'IfcElementType', 'IfcDoorStyle', 'IfcWindowStyle' ) || is( 'IfcSpatialStructureElementType' ) ) return null;
	const shape = type.RepresentationMaps?.length || placed.some( ( { Representation } ) => Representation );
	if ( is( 'IfcDoorType', 'IfcDoorStyle' ) ) return shape ? 'door' : null;
	if ( is( 'IfcWindowType', 'IfcWindowStyle' ) ) return shape ? 'window' : null;
	if ( profileOf( material ) ) return is( 'IfcColumnType', 'IfcPileType' ) ? 'column' : 'beam';
	if ( ! type.RepresentationMaps?.length && material?.isA( 'IfcMaterialLayerSet' ) ) return 'slab';
	return shape ? 'item' : null;

}

// The material set of an element or a type, or that of what is placed of it. A set of layers has
// them as they lie, in metres: from left to right in a wall, which is upright, else from the top
// down. `at` is where a layer is in the file.
export async function layersOf( file ) {

	const [ { getMaterial, getPset }, { calculateUnitScale } ] = await util( 'element', 'unit' );
	const scale = calculateUnitScale( file );
	return ( element, placed = [] ) => {

		const from = [ element, ...placed.slice( 0, 1 ) ];
		const usage = from.map( ( user ) => getMaterial( user ) ).find( ( material ) => material?.isA( 'IfcMaterialLayerSetUsage' ) );
		const set = from.map( ( user ) => getMaterial( user, { shouldSkipUsage: true } ) ).find( Boolean );
		if ( ! set?.isA( 'IfcMaterialLayerSet' ) ) return { set };
		const wall = element.isA( 'IfcWall' ) || element.isA( 'IfcWallType' );
		const upright = ( usage?.LayerSetDirection ?? getPset( element, 'EPset_Parametric', { prop: 'LayerSetDirection' } ) ?? ( wall ? 'AXIS2' : 'AXIS3' ) ) !== 'AXIS3';
		const layers = set.MaterialLayers.map( ( { Material: material, LayerThickness, IsVentilated }, at ) => {

			const air = IsVentilated === true || ( ! material && IsVentilated === 'UNKNOWN' );
			const [ look ] = material?.HasRepresentation ?? [];
			const { Red, Green, Blue } = ( look && file.traverse( look ).find( ( part ) => part.isA( 'IfcSurfaceStyleShading' ) )?.SurfaceColour ) ?? {};
			return { at, material: material?.Name, name: material?.Name ?? ( air ? 'Air' : 'No material' ), thickness: LayerThickness * scale, air, colour: Red === undefined ? null : [ Red, Green, Blue ] };

		} );
		const turned = ! upright && usage?.DirectionSense !== 'NEGATIVE';
		return { set, upright, turned, layers: turned ? layers.reverse() : layers };

	};

}

// What has a material set: elements, types, and the elements that have it from their type.
export async function usersOf( file, set ) {

	const [ { getElementsByMaterial, getMaterial, getTypes } ] = await util( 'element' );
	return [ ...new Set( [ ...getElementsByMaterial( file, set ) ].flatMap( ( user ) => [ user, ...( user.isA( 'IfcTypeObject' ) ? getTypes( user ) : [] ) ] ) ) ].filter( ( user ) => getMaterial( user, { shouldSkipUsage: true } ) === set );

}

// What a type is made of, to draw it: its layers, or the outline of its profile as loops of points in metres.
async function sectionOf( { file, library } ) {

	const [ { File }, { calculateUnitScale } ] = await load( 'dist/index.js', 'dist/util/unit.js' );
	const scale = calculateUnitScale( file );
	const read = await layersOf( file );
	return ( type, placed ) => {

		const { set, upright, layers } = read( type, placed );
		const profile = profileOf( set );
		return profile ? { outline: outlineOf( profile ) } : { upright, layers };

	};

	// A kernel builds solids, so this is the end of one. It is in a file of its own: the open one can be readonly.
	function outlineOf( profile ) {

		const scratch = new File( file.schemaIdentifier() );
		const settings = geometrySettings( { 'mesher-linear-deflection': 0.00005 / scale } );
		try {

			const solid = scratch.create( 'IfcExtrudedAreaSolid', { SweptArea: scratch.add( profile ), ExtrudedDirection: scratch.create( 'IfcDirection', { DirectionRatios: [ 0, 0, 1 ] } ), Depth: 1 } );
			return withGeometry( raw.geom.createShape( settings, solid, null, library ), ( geometry ) => {

				const verts = geometry.vertsBuffer( Float64Array );
				const faces = geometry.facesBuffer( Int32Array );
				const next = new Map(); // the sides of the triangles at the end, without those that two of them share
				for ( let i = 0; i < faces.length; i += 3 ) {

					const corners = [ faces[ i ], faces[ i + 1 ], faces[ i + 2 ] ];
					if ( corners.some( ( corner ) => verts[ 3 * corner + 2 ] > 0.5 ) ) continue;
					corners.forEach( ( from, side ) => {

						const to = corners[ ( side + 1 ) % 3 ];
						if ( ! next.get( to )?.delete( from ) ) next.set( from, ( next.get( from ) ?? new Set() ).add( to ) );

					} );

				}

				const loops = [];
				for ( const [ start, ends ] of next ) while ( ends.size ) {

					const loop = [];
					let at = start;
					do {

						loop.push( [ verts[ 3 * at ] * scale, verts[ 3 * at + 1 ] * scale ] );
						const [ to ] = next.get( at );
						next.get( at ).delete( to );
						at = to;

					} while ( at !== start );
					loops.push( loop );

				}

				return loops;

			} );

		} catch ( error ) {

			console.warn( `The profile ${ profile.ProfileName ?? '' } does not build`, error );
			return null;

		} finally {

			settings.destroy();
			scratch.destroy();

		}

	}

}

// The placements that a placement is relative to, the nearest first.
function aboveOf( placement ) {

	const above = 'PlacementRelTo' in placement ? placement.PlacementRelTo : null;
	return above ? [ above, ...aboveOf( above ) ] : [];

}

// The frames that an element can be seen from: what the file has it relative to, what that is
// relative to, and so on up to the zero of the file, then the map. `from` gives a matrix as it is
// seen from the frame, and `to` is the way back.
export async function framesOf( file, element ) {

	const [ { inverse, matmul } ] = await load( 'dist/helpers/linalg.js' );
	const [ { autoGlobal2local, autoLocal2global }, { getPlacement }, { calculateUnitScale } ] = await util( 'geolocation', 'placement', 'unit' );
	const { hasCoordinateOperation, mapUnit, crs } = await JOBS.georef( { file } );
	const scale = calculateUnitScale( file );
	const { ObjectPlacement: own } = element;
	const frames = [];
	for ( const placement of aboveOf( own ) ) {

		const matrix = getPlacement( { placement } );
		const of = placement.PlacesObject.find( ( one ) => one.isA( 'IfcSpatialStructureElement' ) ) ?? placement.PlacesObject[ 0 ];
		frames.push( { of, name: of?.Name, ifcClass: of?.isA(), unit: 'm', scale, from: ( other ) => matmul( inverse( matrix ), other ), to: ( other ) => matmul( matrix, other ) } );

	}

	frames.push( { ifcClass: 'file', unit: 'm', scale, from: ( other ) => other, to: ( other ) => other } );
	if ( hasCoordinateOperation ) frames.push( { ifcClass: 'map', name: crs, unit: mapUnit, scale: 1, from: ( other ) => autoLocal2global( file, other ), to: ( other ) => autoGlobal2local( file, other ) } );
	return { frames, along: ( await alongOf() )( element ), matrix: getPlacement( { placement: own } ) };

}

// Tells what goes with an element: what the file has relative to it, its parts, and what is in its openings.
export async function alongOf() {

	const [ { getDecomposition } ] = await util( 'element' );
	const belowOf = ( placement ) => placement.ReferencedByPlacements.flatMap( ( next ) => [ ...next.PlacesObject, ...belowOf( next ) ] );
	return ( element ) => {

		const { ObjectPlacement: own } = element;
		const all = new Map( [ ...( own.PlacesObject.length > 1 ? [] : belowOf( own ) ), ...getDecomposition( element ) ].map( ( one ) => [ one.id(), one ] ) );
		return [ ...all.values() ].filter( ( one ) => one.isA( 'IfcProduct' ) && one.ObjectPlacement && isPlaced( one ) );

	};

}

// How a matrix is turned, in degrees: about x, then about y, then about z. With y at a right
// angle, x and z are the same turn: then z has it all.
export const turnsOf = ( [ x, y, z ] ) => ( Math.abs( z[ 0 ] ) > 1 - 1e-12 ? [ 0, - Math.sign( z[ 0 ] ) * Math.PI / 2, Math.atan2( - x[ 1 ], y[ 1 ] ) ]
	: [ Math.atan2( z[ 1 ], z[ 2 ] ), Math.asin( - z[ 0 ] ), Math.atan2( y[ 0 ], x[ 0 ] ) ] ).map( ( turn ) => turn * 180 / Math.PI );

// The profile that a material gives to its elements.
export const profileOf = ( material ) => material?.isA( 'IfcMaterialProfileSet' ) ? material.CompositeProfile ?? material.MaterialProfiles[ 0 ]?.Profile : null;

// From where to where the shape of an element goes, along each direction: its own x, y and z if none is given.
export const reach = ( model, guid, directions ) => shapeOf( model, guid, ( geometry, element ) => {

	const verts = geometry.vertsBuffer( Float64Array );
	const matrix = element.transformationBuffer( Float64Array ); // 4 columns
	const column = ( i ) => matrix.slice( 4 * i, 4 * i + 3 );
	return ( directions ?? [ 0, 1, 2 ].map( column ) ).map( ( [ x, y, z ] ) => {

		const [ a, b, c, zero ] = [ 0, 1, 2, 3 ].map( column ).map( ( part ) => x * part[ 0 ] + y * part[ 1 ] + z * part[ 2 ] );
		let low = Infinity;
		let high = - Infinity;
		for ( let i = 0; i < verts.length; i += 3 ) {

			const value = a * verts[ i ] + b * verts[ i + 1 ] + c * verts[ i + 2 ] + zero;
			if ( value < low ) low = value;
			if ( value > high ) high = value;

		}

		return [ low, high ];

	} );

} );

// A value that can go to the page: an entity goes as its name.
function plain( value ) {

	if ( Array.isArray( value ) ) return value.map( plain );
	if ( value === null || typeof value !== 'object' ) return value;
	if ( value.isA ) return value.Name ?? String( value );
	return Object.fromEntries( Object.entries( value ).map( ( [ key, part ] ) => [ key, plain( part ) ] ) );

}

// As a worker: the page sends { id, job, ...given } and gets { id, result } or
// { id, error }. The jobs run one after the other. A stream also sends
// { id, shapes, progress } as it goes.
if ( ! self.document ) {

	let model = null;
	let last = Promise.resolve();
	self.onmessage = ( { data: { id, job, ...given } } ) => last = last.then( async () => {

		try {

			self.postMessage( { id, result: job === 'open' ? await begin( given ) : await JOBS[ job ]( model, given, ( part, moved ) => self.postMessage( { id, ...part }, moved ) ) } );

		} catch ( error ) {

			self.postMessage( { id, error: new Error( error?.message ?? String( error ) ) } );

		}

	} );

	async function begin( setup ) {

		await import( new URL( setup.imports.imports[ 'es-module-shims' ], location.href ).href ); // an import map does not reach a worker, and the package needs one
		importShim.addImportMap( setup.imports );
		await start( setup, ( address ) => importShim( address ) );
		const { times, ...opened } = await open( setup, true );
		( { model } = opened );
		return times;

	}

}
