// This file was generated with the assistance of an AI coding tool.

// What index.html asks IfcOpenShell about an .ifc. As a worker, this makes the .ifcview of a file and
// saves it, and then the file is closed. An .ifcdata takes the place of the .ifc: it has the same data, and
// @aeco-dev/bloody-ifc gives the same functions for it. A worker makes that too, and answers from it what the page
// asks about an element: see query(). In Design it is open in the page, that imports this file: see #editor there.

let bring = ( address ) => import( address );
let raw = null; // IfcOpenShell
let IfcFile = null; // its class for an open .ifc
let fs = null; // its files, in memory
let ready = null;
let joined = false; // IfcOpenShell takes what is of an .ifcdata
const stock = {}; // its wasm files that the page has, by address
const AT_ONCE = 200; // elements of an .ifcdata that a kernel gets
// The search for clashes starts a thread for each core. The threaded build has 18 at most, and waits forever for more.
Object.defineProperty( navigator, 'hardwareConcurrency', { value: Math.min( 8, navigator.hardwareConcurrency || 4 ) } );
export const files = new Set(); // each open file: { file, library, schema }, with the steps of undo: the first `at` of steps, or of an .ifcdata those of saves. See reopen()

// The modules of the package, downloaded when something first needs them. One after
// the other: they import each other in circles, which es-module-shims cannot load two at a time.
export async function load( ...paths ) {

	const modules = [];
	for ( const path of paths ) modules.push( await bring( `@aeco-dev/ifcopenshell/${ path }` ) );
	return modules;

}

export const util = ( ...names ) => load( ...names.map( ( name ) => `dist/util/${ name }.js` ) );

export const bloody = () => bring( '@aeco-dev/bloody-ifc/dist/index.js' );

// IfcOpenShell itself, once, and the plugins that are asked for. files: the wasm files by address. What is not in there
// is downloaded when it is needed.
export async function start( { kind, files, imports, plugins }, importer = bring ) {

	bring = importer;
	Object.assign( stock, files );
	await ( ready ??= ( async () => {

		const [ { init, File }, { resolveWasmAssets } ] = await load( 'dist/index.js', `${ kind }/browser.js` );
		IfcFile = File;
		const assets = await resolveWasmAssets();
		const pluginLoader = async ( url ) => stock[ url ] ? new Uint8Array( await stock[ url ].arrayBuffer() ) : assets.pluginLoader( url );
		const wasmBinary = await pluginLoader( assets.wasmUrl );
		const mainScriptUrlOrBlob = new Blob( [ `import '${ new URL( imports.imports[ '@aeco-dev/ifcopenshell/wasm-threads/thread' ], import.meta.url ) }';` ], { type: 'text/javascript' } ); // for the threads: a worker cannot start from a file of another site, but it can import one
		( { raw, fs } = await init( { wasmAssets: { ...assets, initModule: ( options ) => assets.initModule( { ...options, wasmBinary, mainScriptUrlOrBlob } ) }, pluginLoader } ) );

	} )() );
	await loadPlugins( plugins );

}

// One plugin after the other, also when two ask at the same time: with threads, in the page and not in a worker, two at once made it hang.
let loading = Promise.resolve();
export function loadPlugins( plugins ) {

	const loaded = loading.then( async () => {

		for ( const [ type, name ] of plugins ) await raw.loadPlugin( type, name );

	} );
	loading = loaded.catch( () => {} ); // who asked for it gets the error
	return loaded;

}

// setup: { source, inParts, bytes, kind, plugins, library, schema, files }, where source is an .ifc or an .ifcdata. The bytes of an .ifc
// are let go here: what stays is the parsed file, until close(). Those of an .ifcdata stay, and nothing is parsed. With
// inParts they are the `bytes` that all workers share, or without them they stay on the disk, and what is asked for is read
// from there: only a worker can do that.
export async function open( setup, readonly ) {

	const times = [ performance.now() ];
	await start( setup );
	times.push( performance.now() );
	let bytes = setup.inParts ? setup.bytes ?? setup.source : new Uint8Array( await setup.source.arrayBuffer() );
	times.push( performance.now() );
	let file = null;
	const saves = [ { bytes } ];
	if ( /\.ifcdata$/i.test( setup.source.name ) ) {

		if ( ! joined ) ( await bloody() ).joinIfcOpenShell( ( await load( 'dist/index.js' ) )[ 0 ] );
		joined = true;
		file = await ( setup.inParts ? ( await bloody() ).open( bytes ) : reopen( { saves, at: 1 } ) );
		if ( readonly && ! setup.inParts ) { // a small one: the whole .ifc is faster to build

			bytes = file.toIfc();
			file.destroy();
			file = null;

		}

	}

	const model = keep( file ?? IfcFile.open( bytes, setup.source.name, { readonly } ), setup );
	if ( file ) Object.assign( model, { saves, at: 1 } );
	times.push( performance.now() );
	const [ started, read, opened ] = times.slice( 1 ).map( ( time, i ) => Math.round( time - times[ i ] ) );
	return { model, times: { started, read, opened, size: setup.source.size } };

}

// An .ifcdata as it was after some of its edits. Each edit is saved behind the ones before it, so what it was then are
// the first `at` of its saves: { bytes, changed }. They are read as one file, and not copied.
export async function reopen( { saves, at } ) {

	const parts = saves.slice( 0, at ).map( ( { bytes } ) => bytes );
	return ( await bloody() ).open( {
		size: parts.reduce( ( sum, { length } ) => sum + length, 0 ),
		read( from, into ) {

			let start = 0; // of the part
			for ( const part of parts ) {

				const [ first, end ] = [ Math.max( from, start ), Math.min( from + into.length, start + part.length ) ];
				if ( first < end ) into.set( part.subarray( first - start, end - start ), first - from );
				start += part.length;

			}

		},
	} );

}

export function keep( file, { library, schema } ) {

	const model = { file, library, schema, steps: [], at: 0 };
	files.add( model );
	return model;

}

// Frees the file in the wasm memory, with everything that was read from it.
export function close( model ) {

	files.delete( model );
	model.file.destroy();

}

// The file as it is now, as a Blob: an .ifc, or an .ifcdata if it is open from one.
export function contentOf( { file, saves, at } ) {

	return new Blob( saves ? saves.slice( 0, at ).map( ( { bytes } ) => bytes ) : [ bytesOf( file ) ] );

}

export function bytesOf( file ) {

	file.write( '/saved.ifc' );
	try {

		return fs.readFile( '/saved.ifc' );

	} finally {

		fs.unlink( '/saved.ifc' );

	}

}

export const JOBS = {

	// The units of the file and its map position, as the viewer takes them: a matrix from the file
	// to the map. As in the desktop viewer, a file that gives no scale has its map in project units.
	async georef( { file } ) {

		const [ { getProjectUnit, getUnitScale, getUnitSymbol } ] = await util( 'unit' );
		const length = file.byType( 'IfcProject' ).length ? getProjectUnit( file, 'LENGTHUNIT' ) : null; // a file of only shapes can be without a project
		const unit = length ? getUnitScale( length ) : 1; // in metres
		const none = { hasCoordinateOperation: false, projectLengthToMeters: unit, mapUnitToMeters: unit };
		// most files have none: then the rest of util is not downloaded for it
		if ( ! ( file.schema() === 'IFC2X3' ? file.byType( 'IfcPropertySet' ).some( ( { Name } ) => Name === 'ePSet_MapConversion' ) : file.byType( 'IfcCoordinateOperation' ).length ) ) return none;
		const [ { getCrs, getHelmertTransformationParameters }, { a2p } ] = await util( 'geolocation', 'placement' );
		const helmert = getHelmertTransformationParameters( file );
		if ( ! helmert ) return none;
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
		return { hasCoordinateOperation: true, matrix: [ ...matrix.toFloat64Array() ], projectLengthToMeters: unit, mapUnitToMeters: mapUnit, mapUnit: its ? getUnitSymbol( its ) : Math.abs( mapUnit - 1 ) < 0.01 ? 'm' : '', crs: crs?.Name, unscaled };

	},

	// The geometry in `count` parts for as many workers, each as the ids of its
	// elements. The iterator says which elements have the same shape: they stay
	// together, so no shape is built twice. Of an .ifcdata the first worker builds none: it puts together what the
	// others build, which else waits in its memory until its own part is done.
	plan( model, { count } ) {

		const parts = Array.from( { length: count }, () => [] );
		if ( model.saves ) { // an iterator would need all of it at once. Those with the same shape mostly lie together already

			const ids = elementIds( model );
			ids.forEach( ( id, i ) => parts[ 1 + Math.floor( i / 5 ) % ( count - 1 ) ].push( id ) ); // a few at a time: the ones that take seconds often lie together
			return parts;

		}

		const seen = new Set();
		iterate( model, { 'defer-processing-first-element': true }, elementIds( model ), 1, ( iterator ) => iterator.getTaskProducts().forEach( ( products, i ) => {

			for ( const id of products.map( ( product ) => product.id() ) ) if ( ! seen.has( id ) ) parts[ i % count ].push( id ) && seen.add( id );

		} ) );
		return parts;

	},

	// The shapes as viewer.streamShapes takes them: one mesh per representation, one
	// instance per element, as the desktop viewer streams an .ifc. Each batch has all meshes that it needs.
	stream( model, { ids = elementIds( model ), threads = 1 }, send ) {

		let batch = [];
		let since = performance.now();
		const meshes = new Set();
		const drawn = new Set();
		const sent = new Set(); // the meshes of this batch
		const hand = ( progress ) => {

			send( { shapes: batch, progress }, batch.flatMap( ( { verts, faces } ) => verts ? [ verts.buffer, faces.buffer ] : [] ) );
			batch = [];
			sent.clear();
			since = performance.now();

		};

		iterate( model, {}, ids, threads, ( iterator, share ) => {

			do {

				withGeometry( iterator.get(), ( geometry, element ) => {

					const id = element.id();
					if ( drawn.has( id ) ) return;
					drawn.add( id );
					const geometryId = geometry.id();
					batch.push( {
						geometryId,
						...( sent.has( geometryId ) ? {} : { verts: geometry.vertsBuffer( Float64Array ), faces: geometry.facesBuffer( Int32Array ), ...lookOf( geometry, model.file, id ) } ),
						placement: element.transformationBuffer( Float64Array ),
						id, guid: element.guid(), name: element.name(), type: element.type(),
					} );
					meshes.add( geometryId );
					sent.add( geometryId );

				} );
				if ( batch.length >= 200 || batch.length && performance.now() - since > 100 ) hand( share() );

			} while ( iterator.next() );

		} );
		hand( 1 );
		return { shapes: drawn.size, meshes: meshes.size };

	},

	// The GlobalIds of the elements that each selector gives.
	async matching( { file }, { queries } ) {

		const [ { filterElements } ] = await util( 'selector' );
		return queries.map( ( query ) => Array.from( filterElements( file, query ), ( { GlobalId } ) => GlobalId ) );

	},

	// The GlobalIds of the elements that have a shape in the file.
	shaped: ( model ) => elementIds( model ).map( ( id ) => model.file.byId( id ) ).filter( ( { Representation } ) => Representation ).map( ( { GlobalId } ) => GlobalId ),

	// The shape of one element. `items` is, for each triangle, the id of the part of the shape in the file.
	shape: ( model, { guid } ) => shapeOf( model, guid, ( geometry, element ) => ( { verts: geometry.vertsBuffer( Float64Array ), faces: geometry.facesBuffer( Int32Array ), items: geometry.itemIdsBuffer( Int32Array ), placement: element.transformationBuffer( Float64Array ) } ) ),

	// What the file says about one element or one element type. The set of an element has its own properties, and those of its type.
	async describe( model, { guid } ) {

		const { file } = model;
		const [ { getContainer, getPsets, getType } ] = await util( 'element' );
		const element = file.byGuid( guid );
		const placed = ! element.isA( 'IfcTypeObject' );
		const type = placed ? getType( element ) : null;
		const sets = getPsets( element );
		const fixed = Object.keys( sets ).filter( ( name ) => ! [ 'IfcPropertySet', 'IfcElementQuantity' ].includes( file.byId( sets[ name ].id ).isA() ) ); // what a door or window has
		return {
			type: type && { guid: type.GlobalId, name: type.Name || type.isA() },
			attributes: Object.fromEntries( [ 'Name', 'Description', 'ObjectType', 'ElementType', 'Tag' ].filter( ( name ) => name in element ).map( ( name ) => [ name, element[ name ] ] ) ),
			facts: placed ? { 'Located in': getContainer( element )?.Name } : {},
			sets: plain( sets ),
			fixed,
		};

	},

	// Where an element is, as seen from each of its frames, and how many elements move with
	// it. The positions are in metres, and on the map in the unit of the map. No frames: it cannot be worked out.
	async placement( { file }, { guid } ) {

		const element = file.byGuid( guid );
		if ( ! element.ObjectPlacement ) return null;
		if ( ! isPlaced( element ) ) return { grid: [ element.ObjectPlacement, ...aboveOf( element.ObjectPlacement ) ].some( ( one ) => one.isA( 'IfcGridPlacement' ) ) };
		const { frames, matrix } = await framesOf( file, element );
		const along = ( await alongOf() )( element );
		return {
			local: element.ObjectPlacement.isA( 'IfcLocalPlacement' ), // else it is along a line
			along: along.filter( ( one ) => ! one.isA( 'IfcFeatureElement' ) && ! one.isA( 'IfcPort' ) ).length,
			frames: frames.map( ( { name, ifcClass, unit, scale, from } ) => {

				const seen = from( matrix );
				return { name, ifcClass, unit, position: [ 0, 1, 2 ].map( ( i ) => seen[ i ][ 3 ] * scale ), turns: turnsOf( seen ) };

			} ),
		};

	},

	// The spatial structure, from the project down: each part with what is in it. The spatial ones have their level, in metres.
	async structure( model ) {

		const { file } = model;
		const [ { getComponents, getContained, getParts }, { getStoreyElevation } ] = await util( 'element', 'placement' );
		const { projectLengthToMeters: scale } = await JOBS.georef( model );
		const seen = new Set(); // an element can be in a storey and in an assembly: it shows once
		const sound = new Set();
		const read = ( element ) => {

			const isPart = element.isA( 'IfcSpatialElement' ) || element.isA( 'IfcSpatialStructureElement' ); // IFC2X3 has only the last one
			return {
				guid: element.GlobalId, name: element.Name || element.isA(), type: element.isA(), spatial: isPart || element.isA( 'IfcProject' ),
				...( isPart && { long: element.LongName, kind: 'PredefinedType' in element ? element.PredefinedType : null, composition: 'CompositionType' in element ? element.CompositionType : null, level: isPlaced( element, sound ) ? getStoreyElevation( element ) * scale : null } ),
				below: [ ...getParts( element ), ...getComponents( element ), ...getContained( element ) ].filter( ( part ) => ! seen.has( part.id() ) && seen.add( part.id() ) ).map( read ),
			};

		};

		return file.byType( 'IfcProject' ).map( read );

	},

	// The storeys, the lowest first, each with all that is in it: also what is in its rooms, the parts and the openings.
	// The names are the long ones of its rooms, that come after the number.
	async storeyElements( model ) {

		const { file } = model;
		const [ { getDecomposition }, { a2p, getStoreyElevation } ] = await util( 'element', 'placement' );
		const { projectLengthToMeters: scale } = await JOBS.georef( model );
		const heightOf = raw ? getStoreyElevation : ( { ObjectPlacement, Elevation } ) => { // only IfcOpenShell knows where a grid or a line is

			let point = [ 0, 0, 0, 1 ];
			for ( let placement = ObjectPlacement; placement; placement = placement.PlacementRelTo ) {

				const { Location, Axis, RefDirection } = placement.isA( 'IfcLocalPlacement' ) && placement.RelativePlacement || {};
				if ( Location?.Coordinates?.length !== 3 ) return Elevation ?? 0;
				const matrix = Array.from( a2p( Location.Coordinates, Axis?.DirectionRatios ?? [ 0, 0, 1 ], RefDirection?.DirectionRatios ?? [ 1, 0, 0 ] ), ( row ) => Array.from( row ) );
				point = matrix.map( ( row ) => row.reduce( ( sum, value, i ) => sum + value * point[ i ], 0 ) );

			}

			return ObjectPlacement ? point[ 2 ] : Elevation ?? 0;

		};

		return file.byType( 'IfcBuildingStorey' ).map( ( storey ) => {

			const inside = [ ...getDecomposition( storey ) ];
			return {
				guid: storey.GlobalId, name: storey.Name || storey.LongName || 'Storey', elevation: heightOf( storey ) * scale,
				guids: inside.map( ( { GlobalId } ) => GlobalId ),
				names: Object.fromEntries( inside.filter( ( one ) => one.isA( 'IfcSpace' ) && one.LongName ).map( ( { GlobalId, LongName } ) => [ GlobalId, LongName ] ) ),
			};

		} ).sort( ( a, b ) => a.elevation - b.elevation );

	},

	// The object types, or only some of them and those of some elements: not the types of tasks and resources. Each has what is placed
	// of it: the GlobalId of an element, or those of its parts if it has no shape itself. And the
	// tool of the page that places one more: none for a space, or if there is no shape to go by.
	// What is made of layers or from a profile has that too, to draw it: see sectionOf().
	async assets( model, { guids } ) {

		const { file } = model;
		const [ { getDecomposition, getMaterial, getType, getTypes } ] = await util( 'element' );
		const section = await sectionOf( model );
		const shown = ( element ) => ( element.Representation ? [ element ] : [ ...getDecomposition( element ) ] ).map( ( { GlobalId } ) => GlobalId );
		const types = guids ? new Set( present( file, guids ).map( ( element ) => element.isA( 'IfcTypeObject' ) ? element : getType( element ) ).filter( Boolean ) ) : file.byType( 'IfcTypeObject' );
		return [ ...types ].filter( ( type ) => ! type.isA( 'IfcTypeProcess' ) && ! type.isA( 'IfcTypeResource' ) ).map( ( type ) => {

			const placed = [ ...getTypes( type ) ];
			return { guid: type.GlobalId, name: type.Name || type.isA().slice( 3 ), type: type.isA(), tool: toolOf( type, placed, getMaterial( type ) ), placed: placed.map( shown ), ...section( type, placed ) };

		} );

	},

};

function geometrySettings( more = {} ) {

	const settings = raw.geom.createSettings();
	const values = { 'use-world-coords': false, 'weld-vertices': true, 'apply-default-materials': false, 'reorient-shells': true, 'layerset-first': true, 'surface-colour': true, 'mesher-linear-deflection': 0.002, 'mesher-angular-deflection': 1.0, 'no-wire-intersection-check': true, ...more };
	for ( const [ key, value ] of Object.entries( values ) ) settings.set( key, value );
	return settings;

}

// Elements without a shape give an iterator that does not start: then there is nothing to do. Of an .ifcdata the kernel gets
// a small .ifc with some of the elements, then the next ones: so the whole .ifc is never in memory.
function iterate( { file, library, saves }, values, ids, threads, run ) {

	const settings = geometrySettings( values );
	const size = saves ? AT_ONCE : ids.length;
	try {

		for ( let at = 0; at < ids.length; at += size ) {

			const some = ids.slice( at, at + size );
			const source = saves ? IfcFile.fromString( file.part( some.map( ( id ) => file.byId( id ) ) ) ) : file;
			const iterator = raw.geom.createIteratorWithIncludeExcludeId( library, settings, source, some, true, threads );
			try {

				if ( iterator?.initialize() ) run( iterator, () => ( at + some.length * iterator.progress() / 100 ) / ids.length );

			} finally {

				iterator?.dispose();
				if ( source !== file ) source.destroy();

			}

		}

	} finally {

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
// are not valid: such an element, and what is relative to it, is drawn at the zero of the file. It takes some ms to
// tell, and more in a large file, so it is only asked if the axes do not show it. `sound` keeps the placements that
// do, for the next element.
export function isPlaced( { ObjectPlacement }, sound = new Set() ) {

	const passed = [];
	for ( let placement = ObjectPlacement; ; placement = placement.PlacementRelTo ) {

		if ( ! placement || sound.has( placement.id() ) ) {

			for ( const id of passed ) sound.add( id );
			return true;

		}

		if ( ! placement.isA( 'IfcLocalPlacement' ) ) break;
		const { RelativePlacement: axes } = placement;
		if ( ! axes?.isA( 'IfcAxis2Placement3D' ) || axes.Location?.Coordinates?.length !== 3 ) break;
		if ( axes.Axis || axes.RefDirection ) { // both, neither of them zero, and not along the same line

			const [ z, x ] = [ axes.Axis, axes.RefDirection ].map( ( direction ) => direction?.DirectionRatios );
			if ( z?.length !== 3 || x?.length !== 3 ) break;
			const across = Math.hypot( z[ 1 ] * x[ 2 ] - z[ 2 ] * x[ 1 ], z[ 2 ] * x[ 0 ] - z[ 0 ] * x[ 2 ], z[ 0 ] * x[ 1 ] - z[ 1 ] * x[ 0 ] );
			if ( ! ( across > 0.001 * Math.hypot( ...z ) * Math.hypot( ...x ) ) ) break;

		}

		passed.push( placement.id() );

	}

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

// The surface style of a styled item, and that of a material. Its part for a shaded view has the colour that is drawn.
export const surfaceOf = ( { Styles } ) => Styles.flatMap( ( style ) => style?.isA( 'IfcPresentationStyleAssignment' ) ? style.Styles : [ style ] ).find( ( style ) => style?.isA?.( 'IfcSurfaceStyle' ) );
export const styleOf = ( material ) => material?.HasRepresentation.flatMap( ( { Representations } ) => Representations ).flatMap( ( { Items } ) => Items ).filter( ( item ) => item?.isA( 'IfcStyledItem' ) ).map( surfaceOf ).find( Boolean );
export const shadingOf = ( style ) => style?.Styles.find( ( part ) => part?.isA( 'IfcSurfaceStyleShading' ) );
export function colourOf( style ) {

	const { Red, Green, Blue } = shadingOf( style )?.SurfaceColour ?? {};
	return Red === undefined ? null : [ Red, Green, Blue ];

}

export function transparencyOf( style ) { // IFC2X3 has it only in the part for a rendered view

	const part = shadingOf( style );
	return part && 'Transparency' in part ? part.Transparency ?? 0 : 0;

}

// The parts of a material set. A material is a part itself.
export function partsOf( set ) {

	const name = { IfcMaterialLayerSet: 'MaterialLayers', IfcMaterialProfileSet: 'MaterialProfiles', IfcMaterialConstituentSet: 'MaterialConstituents', IfcMaterialList: 'Materials' }[ set?.isA() ];
	return name ? set[ name ] ?? [] : set ? [ set ] : [];

}

export const materialOf = ( part ) => part?.isA( 'IfcMaterial' ) ? part : part?.Material;

// One rgba per material: the surface colour when the style says so, else the
// diffuse one, else grey; alpha from the transparency. IfcOpenShell does not look at the material of the type, so a shape
// without a style gets the colour of that here.
function lookOf( geometry, file, id ) {

	const count = geometry.materialCount();
	const materialIds = geometry.materialIdsBuffer( Int32Array );
	if ( ! count ) {

		const element = file.byId( id );
		const madeOf = ( one ) => one?.HasAssociations?.find( ( relation ) => relation.isA( 'IfcRelAssociatesMaterial' ) )?.RelatingMaterial;
		const type = madeOf( element ) ? null : ( 'IsTypedBy' in element ? element.IsTypedBy : element.IsDefinedBy ?? [] ).find( ( relation ) => relation.isA( 'IfcRelDefinesByType' ) )?.RelatingType; // IFC2X3 has it under IsDefinedBy
		const style = styleOf( materialOf( partsOf( madeOf( type ) )[ 0 ] ) );
		const colour = colourOf( style );
		if ( colour ) return { materialIds: materialIds.fill( 0 ), materials: Float32Array.of( ...colour, 1 - transparencyOf( style ) ) };

	}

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

	return { materialIds, materials: rgba };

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
			return { at, id: material?.id() ?? null, name: material?.Name ?? ( air ? 'Air' : 'No material' ), thickness: LayerThickness * scale, air, colour: colourOf( styleOf( material ) ) };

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

	const [ { calculateUnitScale } ] = await util( 'unit' );
	const scale = calculateUnitScale( file );
	const read = await layersOf( file );
	return ( type, placed ) => {

		const { set, upright, layers } = read( type, placed );
		const profile = profileOf( set );
		return profile ? { outline: outlineOf( profile ) } : { upright, layers };

	};

	// A kernel builds solids, so this is the end of one. It is in a file of its own: the open one can be readonly.
	function outlineOf( profile ) {

		const scratch = new IfcFile( file.schemaIdentifier() );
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
const maps = new WeakMap(); // the map position of each file: no edit changes it
export async function framesOf( file, element ) {

	const [ { inverse, matmul } ] = await load( 'dist/helpers/linalg.js' );
	const [ { autoGlobal2local, autoLocal2global }, { getPlacement }, { calculateUnitScale } ] = await util( 'geolocation', 'placement', 'unit' );
	if ( ! maps.has( file ) ) maps.set( file, JOBS.georef( { file } ) );
	const { hasCoordinateOperation, mapUnit, crs } = await maps.get( file );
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
	return { frames, matrix: getPlacement( { placement: own } ) };

}

// Tells what goes with an element: what the file has relative to it, its parts, and what is in its openings.
export async function alongOf() {

	const [ { getDecomposition } ] = await util( 'element' );
	const belowOf = ( placement ) => placement.ReferencedByPlacements.flatMap( ( next ) => [ ...next.PlacesObject, ...belowOf( next ) ] );
	return ( element ) => {

		const { ObjectPlacement: own } = element;
		const sound = new Set();
		const all = new Map( [ ...( own.PlacesObject.length > 1 ? [] : belowOf( own ) ), ...getDecomposition( element ) ].map( ( one ) => [ one.id(), one ] ) );
		return [ ...all.values() ].filter( ( one ) => one.isA( 'IfcProduct' ) && one.ObjectPlacement && isPlaced( one, sound ) );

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
// { id, shapes, progress } as it goes. A worker has one file open, until it opens the next one.
if ( ! self.document ) {

	let model = null;
	let desk = ''; // which file the model is for Design Management, that asks about the same one again and again
	let looked = null; // see look()
	let baker = null; // the .ifcview that is being made: { view, meshes, drawn, batches }
	let arrived = null; // tells bake() of a batch
	let last = Promise.resolve();
	let cleaned = null; // the .ifcdata files of another build are gone
	const folderOf = async () => ( await navigator.storage.getDirectory() ).getDirectoryHandle( 'saved', { create: true } );
	const put = async ( folder, name, content ) => { // it has its name when all of it is there: the user can close the page before

		const handle = await folder.getFileHandle( `${ name }.part`, { create: true } );
		const file = await handle.createSyncAccessHandle();
		try {

			file.write( content );

		} finally {

			file.close();

		}

		await handle.move( name );

	};

	const OWN = {

		// Before there is a file: the first one does not wait for this then.
		start: ( setup ) => begin( setup ),

		async open( setup ) {

			drop();
			await begin( setup );
			const { times, ...opened } = await open( setup, true );
			( { model } = opened );
			return times;

		},

		// The saved geometry of a file: its name has the key of the file, then what built it.
		// Beside it are its map position and how many elements are missing in it.
		async saved( { name } ) {

			drop();
			try {

				const folder = await folderOf();
				const fileOf = async ( type ) => ( await folder.getFileHandle( `${ name }.${ type }` ) ).getFile();
				return { ...JSON.parse( await ( await fileOf( 'json' ) ).text() ), saved: true, ifcview: await fileOf( 'ifcview' ) };

			} catch {

				return null; // a new file, or a browser that has no storage here

			}

		},

		// The shapes into an .ifcview, also those that other workers send to these ports. The page gets them too if it shows them already.
		async build( { live, ports, ...given }, send ) {

			const { default: init, IfcViewBuilder } = await bring( 'ifcview/ifcview_wasm.js' );
			await init( { module_or_path: await stock.ifcview.arrayBuffer() } );
			const mine = baker = { view: new IfcViewBuilder(), meshes: new Map(), drawn: new Set(), batches: 0 };
			for ( const port of ports ) port.onmessage = ( { data } ) => {

				if ( mine !== baker ) return; // it is made again
				add( { shapes: data } );
				baker.batches ++;
				arrived?.();

			};

			return JOBS.stream( model, given, ( part, moved ) => {

				add( part );
				live ? send( part, moved ) : send( { ...part, shapes: [] } );

			} );

		},

		// The shapes for the worker that makes the .ifcview, and for the page if it shows them already.
		async stream( { live, port, ...given }, send ) {

			let batches = 0;
			const made = JOBS.stream( model, given, ( { shapes, progress }, moved ) => {

				batches ++;
				port.postMessage( shapes, live ? [] : moved );
				live ? send( { shapes, progress }, moved ) : send( { shapes: [], progress } );

			} );
			return { ...made, batches };

		},

		// The .ifcview of what was built, as a file that the viewer reads. It is saved with `keep`.
		// It waits for the `batches` that the other workers sent.
		async bake( { name, keep, batches } ) {

			while ( baker.batches < batches ) await new Promise( ( resolve ) => arrived = resolve );
			const { view, drawn } = baker;
			const georef = await JOBS.georef( model );
			if ( georef.hasCoordinateOperation ) view.setGeoref( georef.matrix, georef.projectLengthToMeters, georef.mapUnitToMeters );
			const facts = { georef, missing: JOBS.shaped( model ).filter( ( guid ) => ! drawn.has( guid ) ).length };
			try {

				facts.storeys = ( await JOBS.storeyElements( model ) ).map( ( { guids, ...storey } ) => ( { ...storey, guids: guids.filter( ( guid ) => drawn.has( guid ) ) } ) );

			} catch ( error ) {

				console.warn( 'The storeys of the file cannot be read, so its elements are not sorted by them', error );

			}

			const bytes = view.finish();
			view.free();
			baker = null;
			if ( keep ) try {

				const folder = await folderOf();
				const same = name.slice( 0, name.lastIndexOf( ' ' ) );
				for await ( const other of folder.keys() ) if ( other.slice( 0, other.lastIndexOf( ' ' ) ) === same ) await folder.removeEntry( other ); // of an older build
				await put( folder, `${ name }.ifcview`, bytes );
				await put( folder, `${ name }.json`, new TextEncoder().encode( JSON.stringify( facts ) ) );
				return { ...facts, saved: true, ifcview: await ( await folder.getFileHandle( `${ name }.ifcview` ) ).getFile() };

			} catch ( error ) {

				console.warn( 'The .ifcview is not saved for the next time', error );

			}

			return { ...facts, ifcview: new File( [ bytes ], `${ name }.ifcview` ) };

		},

		// Makes the .ifcdata of an .ifc. With a name it is saved: that says which package made it, then has the key of the .ifc.
		async pack( { input, imports, name } ) {

			await shim( imports );
			const bytes = await ( await bloody() ).write( input );
			if ( name ) try {

				const folder = await folderOf();
				const [ mark ] = name.split( ' ' );
				await ( cleaned ??= ( async () => { // of another build, and what was not finished

					for await ( const other of folder.keys() ) if ( /\.ifcdata(\.part)?$/.test( other ) && ( other.endsWith( '.part' ) || ! other.startsWith( mark ) ) ) await folder.removeEntry( other );

				} )().catch( () => {} ) );
				await put( folder, name, bytes );
				return await ( await folder.getFileHandle( name ) ).getFile();

			} catch ( error ) {

				console.warn( 'The .ifcdata is not saved for the next time', error );

			}

			return new File( [ bytes ], `${ input.name }data` );

		},

		// The search for clashes is in three jobs, so several workers can share it: first the parts, then the clashes in each
		// part, then the list. The shapes come from the .ifcview. `a` and `b` are the elements to test: their GlobalIds, or a
		// selector about their classes and names, which the .ifcview has too. Without b it is a against itself. `within` is how
		// near two elements have to be, in metres.
		async planClashes( { setup, ifcview, a, b, within } ) {

			await begin( setup );
			const { view, guids, names, classes } = await look( ifcview );
			const [ { clashBatches, openShapes }, { schemaByName }, { filterElements } ] = await load( 'dist/toolkit/clash/index.js', 'dist/index.js', 'dist/util/selector.js' );
			await loadPlugins( [ [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ] ] );
			const old = new Set( schemaByName( 'IFC4' ).entities().map( ( entity ) => entity.name() ) );
			const isNew = [ ...new Set( classes ), ...`${ a } ${ b }`.match( /\bIfc\w+/g ) ?? [] ].some( ( ifcClass ) => ! old.has( ifcClass ) ); // such as a bridge
			const schema = isNew ? 'IFC4X3_ADD2' : 'IFC4';
			if ( isNew ) await loadPlugins( [ [ 'schema', 'ifc4x3_add2' ], [ 'mapping', 'ifc4x3_add2' ] ] );
			const places = new Map( guids.map( ( guid, i ) => [ guid, i ] ) );
			const list = openShapes( guids.map( ( guid, i ) => ( { guid, ifcClass: classes[ i ], name: names[ i ], verts: [ 0, 0, 0, 1, 0, 0, 0, 1, 0 ], faces: [ 0, 1, 2 ] } ) ), schema ); // for a selector the shape does not matter
			try {

				const [ sideA, sideB ] = [ a, b ].map( ( group ) => group && ( Array.isArray( group ) ? group : Array.from( filterElements( list, group ), ( { GlobalId } ) => GlobalId ) ).filter( ( guid ) => places.has( guid ) && ! list.byGuid( guid ).isA( 'IfcFeatureElement' ) ).map( ( guid ) => places.get( guid ) ) );
				const shapes = function* () { // one at a time: all of them can be a lot of memory

					for ( const i of guids.keys() ) yield { verts: view.positions( i ), faces: view.indices( i ) };

				};

				return { schema, batches: clashBatches( shapes(), sideA, sideB, { within } ), elements: { a: sideA.length, b: sideB?.length } };

			} finally {

				list.destroy();

			}

		},

		// The clashes of one part. In the mode 'intersection' it leaves out what overlaps by less than `distance`, or only
		// touches. The tree cannot tell: it measures how long an edge is inside the other element, not how deep. So each shape
		// gets smaller by half of the distance first.
		async findClashes( { setup, ifcview, schema, batch, mode, distance } ) {

			await begin( setup );
			const { view, guids, names, classes } = await look( ifcview );
			const [ { detectClashes, insetShape, openShapes } ] = await load( 'dist/toolkit/clash/index.js' );
			await loadPlugins( [ [ 'schema', schema.toLowerCase() ], [ 'mapping', schema.toLowerCase() ], [ 'kernel', 'opencascade' ], [ 'kernel', 'passthrough' ], [ 'tree', 'opencascade.trianglebvh' ] ] );
			const by = mode === 'intersection' ? distance / 2 : 0;
			const shapes = openShapes( Array.from( new Set( [ ...batch.a, ...batch.b ] ), ( i ) => {

				const shape = { guid: guids[ i ], name: names[ i ], ifcClass: classes[ i ], verts: view.positions( i ), faces: view.indices( i ) };
				return by ? { ...shape, verts: insetShape( shape, by ) } : shape;

			} ), schema );
			try {

				const how = { intersection: { tolerance: 0, checkAll: true }, clearance: { clearance: distance, checkAll: true } };
				const [ a, b ] = [ batch.a, batch.b ].map( ( places ) => ( { models: [], classes: '', guids: places.map( ( i ) => guids[ i ] ) } ) );
				const { hits } = detectClashes( [ { id: 'model', file: shapes, shapes } ], { name: 'Clashes', mode, ...how[ mode ], a, b } );
				for ( const hit of hits ) hit.distance += 2 * by;
				return hits;

			} finally {

				shapes.destroy();

			}

		},

		// What people said about the clashes that are `known` stays, also about the `judged` ones, which are from other searches.
		async listClashes( { hits, known, judged } ) {

			const [ { clashKey, mergeRun } ] = await load( 'dist/toolkit/clash/index.js' );
			const found = new Set( hits.map( clashKey ) );
			return mergeRun( hits, [ ...judged.filter( ( { key } ) => found.has( key ) ), ...known ], new Date().toISOString() );

		},

		// What was added, changed and deleted since an older version of the file.
		async compareWith( { setup, older } ) {

			await sit( setup, true );
			const [ { diff } ] = await load( 'dist/toolkit/diff/index.js' );
			const { model: old } = await open( older, true );
			try {

				const { added, changed, deleted } = diff( old.file, model.file, { geometryLibrary: setup.library, relationships: [ 'geometry', 'attributes', 'type', 'property', 'container', 'aggregate', 'classification' ] } );
				const named = ( { file }, guid ) => ( { guid, name: file.byGuid( guid ).Name || file.byGuid( guid ).isA().slice( 3 ) } );
				return {
					added: added.map( ( guid ) => named( model, guid ) ), deleted: deleted.map( ( guid ) => named( old, guid ) ),
					changed: Object.entries( changed ).map( ( [ guid, what ] ) => ( { ...named( model, guid ), what: Object.keys( what ) } ) ),
				};

			} finally {

				close( old );

			}

		},

		async schemaOf( { input, imports } ) {

			await shim( imports );
			const file = await ( await bloody() ).open( input );
			const schema = file.schemaIdentifier();
			file.destroy();
			return schema;

		},

		// Answers one of JOBS from an .ifcdata, without IfcOpenShell. It reads only what the question needs, so a large file
		// takes about as long as a small one. The file stays open for the next question about it.
		async query( { input, imports, ask, about } ) {

			await shim( imports );
			const what = `${ input.name } ${ input.size } ${ input.lastModified }`;
			if ( desk !== what ) {

				drop();
				model = { file: await ( await bloody() ).open( input ) };
				desk = what;

			}

			return JOBS[ ask ]( model, about );

		},

		// And back: the .ifc of an .ifcdata.
		async unpack( { input, imports } ) {

			await shim( imports );
			const file = await ( await bloody() ).open( input );
			try {

				return new File( [ file.toIfc() ], input.name.replace( /data$/i, '' ) );

			} finally {

				file.destroy();

			}

		},

	};

	self.onmessage = ( { data: { id, job, ...given } } ) => last = last.then( async () => {

		try {

			const send = ( part, moved ) => self.postMessage( { id, ...part }, moved );
			self.postMessage( { id, result: await ( job in OWN ? OWN[ job ]( given, send ) : JOBS[ job ]( model, given, send ) ) } );

		} catch ( error ) {

			self.postMessage( { id, error: new Error( error?.message ?? String( error ) ) } );

		}

	} );

	// Shapes into the .ifcview that is being made. The numbers of a mesh have 32 bits, so what is far from
	// its zero is moved there, and its placement moves it back, as in the desktop viewer.
	function add( { shapes } ) {

		const { view, meshes, drawn } = baker;
		for ( const { geometryId, verts, faces, materialIds, materials, placement, id, guid, name, type } of shapes ) {

			if ( ! meshes.has( geometryId ) ) {

				const from = verts.subarray( 0, 3 ).some( ( value ) => Math.abs( value ) > 1000 ) ? verts.slice( 0, 3 ) : null;
				meshes.set( geometryId, { from, mesh: view.addMaterialMesh( from ? Float32Array.from( verts, ( value, i ) => value - from[ i % 3 ] ) : new Float32Array( verts ), new Float32Array(), new Uint32Array( faces ), materials, materialIds ) } );

			}

			const { from, mesh } = meshes.get( geometryId );
			if ( mesh === undefined ) continue;
			const matrix = Float64Array.from( placement );
			if ( from ) for ( const row of [ 0, 1, 2 ] ) matrix[ 12 + row ] += from.reduce( ( sum, value, column ) => sum + value * placement[ column * 4 + row ], 0 );
			view.addInstance( mesh, view.addElement( name, type, guid, id ), matrix );
			drawn.add( guid );

		}

	}

	function drop() {

		if ( model ) close( model );
		model = null;
		desk = '';
		baker?.view.free();
		baker = null;

	}

	// The file stays open for the next question about it. `whole`: as an .ifc, which a kernel needs, also of an .ifcdata.
	async function sit( setup, whole ) {

		const { name, size, lastModified } = setup.source;
		const what = `${ name } ${ size } ${ lastModified } ${ whole }`;
		if ( desk === what ) return;
		drop();
		await begin( setup );
		( { model } = await open( setup, whole ) );
		desk = what;

	}

	// The .ifcview that a search for clashes is about. It stays open for the next part.
	async function look( ifcview ) {

		const what = `${ ifcview.name } ${ ifcview.size } ${ ifcview.lastModified }`;
		if ( looked?.what === what ) return looked;
		looked?.view.free();
		looked = null;
		const { default: init, IfcViewReader } = await bring( 'ifcview/ifcview_wasm.js' );
		await init( { module_or_path: await stock.ifcview.arrayBuffer() } );
		const view = new IfcViewReader( new Uint8Array( await ifcview.arrayBuffer() ) );
		return looked = { what, view, guids: view.guids(), names: view.names(), classes: view.ifcClasses() };

	}

	async function begin( setup ) {

		if ( ! ready ) await shim( setup.imports ); // else it is for another file
		await start( setup, bring );

	}

	// An import map does not reach a worker, and the package needs one.
	async function shim( { imports } ) {

		if ( self.importShim ) return;
		await import( new URL( imports[ 'es-module-shims' ], location.href ).href );
		importShim.addImportMap( { imports } );
		bring = ( address ) => importShim( address );

	}

}
