// This file was generated with the assistance of an AI coding tool.
//
// The SVG of a drawing:
//
//   linework     the IfcOpenShell SVG serializer cuts and projects the
//                elements, with the settings of Bonsai (CreateDrawing in
//                bonsai/bim/module/drawing/operator.py), then the groups get
//                the classes of Bonsai, the cuts of walls and slabs of one
//                material join (Clipper2), and the projection goes under the cut.
//   annotations  each annotation of the drawing group, in the same paper
//                millimetres.
//   rooms        with the option `rooms`, a plan cuts the spaces too, and
//                each space has a stamp: its number, its name and its area.
//   markers      the cuts of the other drawings on this one, as Archicad and
//                Bonsai show them: the line of each section and elevation on
//                a plan, the box of each detail, the storey levels on a
//                section.
//   schedules    the rows of a schedule.
//
// The serializer writes on the paper of the drawing: x to the right, y down,
// in millimetres, the middle of the camera at the middle of the paper.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { Iterator, Settings } from '@aeco-dev/ifcopenshell/geom';
import { getContainer, getMaterial, getPset, getType } from '@aeco-dev/ifcopenshell/util/element';
import { filterElements, getElementValue } from '@aeco-dev/ifcopenshell/util/selector';
import { calculateUnitScale } from '@aeco-dev/ifcopenshell/util/unit';
import { FillRule, unionD } from 'clipper2-ts';
import type { PathD, PathsD } from 'clipper2-ts';
import type { Vec3 } from '../context/types.js';
import type { Drawing, DrawingAnnotation, DrawingPoint, Linework, ReferenceStyle, ScheduleTable } from '../drawing/types.js';
import { georefOf } from './georef.js';
import { addDrawing, annotationsFor, drawableElements, elementOrigin, elementsInCamera, isSlowShape, loadPsetTemplates, removeDrawing, listAnnotations, listDrawings, readDrawing, readScheduleOf } from './drawing.js';
import { ensurePlugin, ifcRuntime } from './runtime.js';

/** Bonsai's canonicalise_class_name: only letters and digits. */
export const className = ( name: string ): string => name.replace( /[^0-9a-zA-Z]+/g, '' );

const escape = ( text: string ): string => text.replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );

// THE SERIALIZER

/** What drawLinework() takes. */
export interface LineworkOptions {
	/** exact hidden-line removal (HLRBRep_Algo). The default is the polygonal one (HLRBRep_PolyAlgo): faster. */
	exact?: boolean;
	/** a plan cuts the spaces too, and gives each one a stamp: number, name and area. The default is false. */
	rooms?: boolean;
	/**
	 * draw the elements with a slow shape (IfcAdvancedBrep): OpenCASCADE takes
	 * seconds for each one. The default is true. With false, Linework.skipped
	 * lists the elements that the drawing leaves out.
	 */
	slowShapes?: boolean;
}

function svgSettings( drawing: Drawing, exact: boolean, contexts: number[] | null ): Settings {

	const settings = new Settings();
	const values: Record<string, boolean | number | string | number[]> = {
		'dimensionality': 2, // curves, surfaces and solids
		'iterator-output': 1, // native: the serializer takes B-reps
		'svg-without-storeys': true,
		'svg-write-poly': true,
		'svg-poly': ! exact,
		'profile-threshold': 10000,
		'svg-xmlns': true,
		'svg-project': true,
		'auto-elevation': false,
		'auto-section': false,
		'print-space-names': false,
		'print-space-areas': false,
		'door-arcs': false,
		'svg-no-css': true,
		'elevation-ref-guid': drawing.id,
		'scale': String( 1 / drawing.scale ),
		'svg-subtract-before': 'always',
		'svg-prefilter': true,
		'svg-unify-inputs': true,
		'svg-segment-projection': true,
	};
	if ( contexts ) values[ 'context-ids' ] = contexts;
	for ( const [ key, value ] of Object.entries( values ) ) settings.set( key, value );
	return settings;

}

/**
 * The contexts of the linework, in the order of Bonsai: for a plan the Plan
 * contexts first, then Model; the contexts of the target view before
 * MODEL_VIEW. Each list is one pass of the serializer.
 */
function lineworkContexts( file: File, drawing: Drawing ): { body: number[][], annotation: number[][] } {

	const plan = drawing.targetView === 'PLAN_VIEW';
	const sets: Record<string, number[]> = {};
	const push = ( key: string, id: number ): void => void ( sets[ key ] ??= [] ).push( id );
	for ( const context of file.byType( 'IfcGeometricRepresentationContext' ) ) {

		if ( ! context.isA( 'IfcGeometricRepresentationSubContext' ) ) {

			if ( context.get( 'ContextType' ) === 'Model' ) push( 'Model.body.model', context.id() );
			continue;

		}

		const type = String( context.get( 'ContextType' ) );
		const identifier = String( context.get( 'ContextIdentifier' ) );
		const view = context.get( 'TargetView' ) === drawing.targetView ? 'target' : context.get( 'TargetView' ) === 'MODEL_VIEW' ? 'model' : null;
		const kind = identifier === 'Body' || identifier === 'Facetation' ? 'body' : identifier === 'Annotation' ? 'annotation' : null;
		if ( view && kind && ( type === 'Model' || type === 'Plan' ) ) push( `${ type }.${ kind }.${ view }`, context.id() );

	}

	const order = ( kind: string ): number[][] => ( plan ? [ 'Plan', 'Model' ] : [ 'Model' ] ).flatMap( ( type ) => [ sets[ `${ type }.${ kind }.target` ] ?? [], sets[ `${ type }.${ kind }.model` ] ?? [] ] ).filter( ( ids ) => ids.length );
	return { body: order( 'body' ), annotation: order( 'annotation' ) };

}

/**
 * The elements of a query of the IfcOpenShell selector. Where the selector
 * cannot run (its grammar needs regular expression modifiers, which V8 has
 * from Chrome 125 and Node 23), a list of classes works: `IfcWall, IfcDoor`.
 */
export function selectElements( file: File, query: string ): Set<EntityInstance> {

	try {

		return new Set( filterElements( file, query ) as Iterable<EntityInstance> );

	} catch ( error ) {

		const names = query.split( ',' ).map( ( item ) => item.trim() ).filter( Boolean );
		if ( ! names.every( ( name ) => /^Ifc\w+$/.test( name ) ) ) throw error;
		return new Set( names.flatMap( ( name ) => file.byType( name ) ) );

	}

}

/** The elements of a drawing: the drawable ones, with EPset_Drawing.Include and Exclude. */
function drawingElements( file: File, drawing: Drawing, rooms: boolean ): Set<EntityInstance> {

	let elements = new Set( drawableElements( file ) );
	if ( rooms && drawing.targetView === 'PLAN_VIEW' ) for ( const space of file.byType( 'IfcSpace' ) ) if ( space.get( 'Representation' ) ) elements.add( space );
	if ( drawing.include ) {

		const chosen = selectElements( file, drawing.include );
		elements = new Set( [ ...elements ].filter( ( element ) => chosen.has( element ) ) );

	}

	if ( drawing.exclude ) for ( const element of selectElements( file, drawing.exclude ) ) elements.delete( element );
	return elements;

}

interface Serializer {
	setFile( file: File ): void;
	writeHeader(): void;
	writeBrepElement( element: unknown ): void;
	finalize(): void;
	destroy?(): void;
}

/** Runs the serializer of the wasm on a drawing: the raw SVG text. */
async function serialize( file: File, drawing: Drawing, exact: boolean, rooms: boolean, slowShapes = true, skipped: string[] = [] ): Promise<string> {

	const runtime = await ifcRuntime();
	await ensurePlugin( runtime, 'kernel', 'opencascade' );
	await ensurePlugin( runtime, 'geometry_serializer', 'svg' );
	const geom = runtime.raw.geom as unknown as {
		createBuffer(): { isReady(): boolean, getValue(): string, destroy?(): void };
		createGeometrySerializerByStream( format: string, output: unknown, temp: unknown, settings: Settings ): Serializer | null;
	};
	const header = svgSettings( drawing, exact, null );
	const buffer = geom.createBuffer();
	const serializer = geom.createGeometrySerializerByStream( 'svg', buffer, buffer, header );
	if ( ! serializer ) throw new Error( 'IfcOpenShell: no SVG serializer' );
	const owned: Array<{ dispose?(): void, destroy?(): void }> = [ header ];
	try {

		serializer.setFile( file );
		serializer.writeHeader();
		const pass = ( settings: Settings, ids: number[] ): void => {

			owned.push( settings );
			if ( ! ids.length ) return;
			const iterator = new Iterator( settings, file, { geometryLibrary: 'opencascade', include: ids } );
			owned.push( iterator );
			if ( ! iterator.initialize() ) return;
			do {

				const element = iterator.getAsBrepElement() as unknown as { destroy?(): void } | null;
				if ( ! element ) continue;
				serializer.writeBrepElement( element );
				element.destroy?.();

			} while ( iterator.next() );

		};

		// the iterator takes an element in a context when the element has a representation in it
		const contextIds = ( element: EntityInstance ): number[] => {

			const shape = element.get( 'Representation' ) as EntityInstance | null;
			return ( ( shape?.get( 'Representations' ) ?? [] ) as EntityInstance[] ).map( ( rep ) => ( rep.get( 'ContextOfItems' ) as EntityInstance ).id() );

		};

		const seen = await elementsInCamera( file, drawing.camera, [ ...drawingElements( file, drawing, rooms ) ] );
		const elements = slowShapes ? seen : seen.filter( ( element ) => {

			if ( ! isSlowShape( file, element ) ) return true;
			skipped.push( String( element.get( 'GlobalId' ) ) );
			return false;

		} );
		const contexts = lineworkContexts( file, drawing );
		const used = new Map( elements.map( ( element ) => [ element, contextIds( element ) ] ) );
		for ( const kind of [ 'body', 'annotation' ] as const ) {

			let left = elements;
			for ( const ids of contexts[ kind ] ) {

				const wanted = new Set( ids );
				const taken = new Set( left.filter( ( element ) => used.get( element )!.some( ( id ) => wanted.has( id ) ) ) );
				pass( svgSettings( drawing, exact, ids ), [ ...taken ].map( ( element ) => element.id() ) );
				left = left.filter( ( element ) => ! taken.has( element ) );

			}

		}

		// the camera: the serializer takes the plane, the scale and the size of the paper from it
		pass( svgSettings( drawing, exact, null ), [ file.byGuid( drawing.id ).id() ] );
		serializer.finalize();
		return buffer.isReady() ? buffer.getValue() : '';

	} finally {

		for ( const item of owned.reverse() ) ( item.dispose ?? item.destroy )?.call( item );
		serializer.destroy?.();
		buffer.destroy?.();

	}

}

// THE POST-PROCESS

/**
 * A layer of a drawing: a group that drawing programs show as a layer, with
 * `data-layer` for the code and a label for people. No group when it is empty.
 */
const layer = ( key: string, label: string, items: string[] ): string => items.length ? `<g class="layer" data-layer="${ key }" inkscape:groupmode="layer" inkscape:label="${ escape( label ) }">\n${ items.join( '\n' ) }\n</g>` : '';

interface Group { attributes: string, classes: string[], guid: string, body: string }

const attribute = ( attributes: string, name: string ): string | null => new RegExp( `${ name.replace( ':', '\\:' ) }="([^"]*)"` ).exec( attributes )?.[ 1 ] ?? null;

/** The element groups of the serializer's SVG: each <g> with an ifc:guid, and its paths. */
function groupsOf( svg: string ): Group[] {

	const out: Group[] = [];
	for ( const match of svg.matchAll( /<g ([^>]*ifc:guid="[^"]*"[^>]*)>([\s\S]*?)<\/g>/g ) ) {

		const attributes = match[ 1 ]!;
		out.push( { attributes, classes: ( attribute( attributes, 'class' ) ?? '' ).split( /\s+/ ).filter( Boolean ), guid: attribute( attributes, 'ifc:guid' )!, body: match[ 2 ]! } );

	}

	return out;

}

/** The rings of the d of each path of a group. Closed: the first point is the last. */
function ringsOf( body: string ): { closed: PathsD, open: PathsD } {

	const closed: PathsD = [], open: PathsD = [];
	for ( const match of body.matchAll( /<path[^>]*\bd="([^"]*)"/g ) ) {

		for ( const part of match[ 1 ]!.split( /(?=M)/ ) ) {

			const numbers = part.replace( /[MLZz]/g, ' ' ).trim().split( /[\s,]+/ ).map( Number ).filter( Number.isFinite );
			const ring: PathD = [];
			for ( let i = 0; i + 1 < numbers.length; i += 2 ) ring.push( { x: numbers[ i ]!, y: numbers[ i + 1 ]! } );
			if ( ring.length < 2 ) continue;
			const first = ring[ 0 ]!, last = ring.at( - 1 )!;
			const isClosed = /z/i.test( part ) || ( ring.length > 3 && Math.hypot( first.x - last.x, first.y - last.y ) < 1e-3 );
			( isClosed && ring.length > 2 ? closed : open ).push( ring );

		}

	}

	return { closed, open };

}

const ringD = ( ring: PathD ): string => `M${ ring.map( ( p ) => `${ + p.x.toFixed( 4 ) },${ + p.y.toFixed( 4 ) }` ).join( ' L' ) } Z`;
const openD = ( ring: PathD ): string => `M${ ring.map( ( p ) => `${ + p.x.toFixed( 4 ) },${ + p.y.toFixed( 4 ) }` ).join( ' L' ) }`;

const materialName = ( element: EntityInstance ): string => {

	const material = getMaterial( element, { shouldSkipUsage: true } ) as EntityInstance | null;
	if ( ! material ) return 'null';
	const name = material.isA( 'IfcMaterialLayerSet' ) ? material.get( 'LayerSetName' ) : material.get( 'Name' );
	return className( String( name ?? 'null' ) ) || 'null';

};

const DEFAULT_JOIN_CLASSES = [ 'IfcWall', 'IfcSlab' ];

/**
 * The classes of Bonsai on each group, the joins of the cuts, the order.
 * Returns the <g> elements of the linework and the GlobalIds in it.
 */
function postProcess( file: File, drawing: Drawing, raw: string ): { svg: string, elements: string[] } {

	const pset = ( getPset( file.byGuid( drawing.id ), 'EPset_Drawing' ) ?? {} ) as Record<string, unknown>;
	const joinClasses = String( pset.JoinClasses ?? '' ).split( ',' ).map( ( item ) => item.trim() ).filter( Boolean );
	const joins = joinClasses.length ? joinClasses : DEFAULT_JOIN_CLASSES;
	const front = String( pset.BringToFront ?? '' ).split( ',' ).map( ( item ) => item.trim() ).filter( Boolean );

	const projection: string[] = [], cut: string[] = [], rooms: string[] = [], stamps: string[] = [], joined = new Map<string, { classes: string[], guids: string[], rings: PathsD }>();
	const elements = new Set<string>();
	for ( const group of groupsOf( raw ) ) {

		let element: EntityInstance;
		try {

			element = file.byGuid( group.guid );

		} catch {

			continue;

		}

		if ( element.isA( 'IfcAnnotation' ) && element.get( 'ObjectType' ) === 'DRAWING' ) continue;
		elements.add( group.guid );
		const isProjection = group.classes.includes( 'projection' );
		const classes = [ element.isA(), `material-${ materialName( element ) }`, isProjection ? 'projection' : 'cut' ];
		const name = attribute( group.attributes, 'ifc:name' );
		const head = `<g class="${ classes.join( ' ' ) }" ifc:guid="${ escape( group.guid ) }"${ name ? ` ifc:name="${ name }"` : '' }>`;
		if ( element.isA( 'IfcSpace' ) ) {

			const room = isProjection ? null : roomSvg( file, drawing, element, group.body );
			if ( room ) {

				rooms.push( room.outline );
				stamps.push( room.stamp );

			}

			continue;

		}

		if ( isProjection ) {

			projection.push( `${ head }${ group.body }</g>` );
			continue;

		}

		const { closed, open } = ringsOf( group.body );
		if ( joins.some( ( name ) => element.isA( name ) ) && closed.length ) {

			const key = classes.join( ' ' );
			const entry = joined.get( key ) ?? { classes, guids: [], rings: [] };
			entry.guids.push( group.guid );
			// even-odd first: the holes of one element stay holes
			entry.rings.push( ...unionD( closed, FillRule.EvenOdd, 4 ) );
			joined.set( key, entry );
			if ( open.length ) cut.push( `${ head }<path d="${ open.map( openD ).join( ' ' ) }"/></g>` );

		} else cut.push( `${ head }${ group.body }</g>` );

	}

	for ( const { classes, guids, rings } of joined.values() ) {

		const merged = unionD( rings, FillRule.NonZero, 4 );
		if ( merged.length ) cut.push( `<g class="${ classes.join( ' ' ) } joined" ifc:guid="${ escape( guids[ 0 ]! ) }" ifc:guids="${ escape( guids.join( ' ' ) ) }"><path fill-rule="evenodd" d="${ merged.map( ringD ).join( ' ' ) }"/></g>` );

	}

	// the layers, from the back: rooms, the projection and the cut of each class, the classes to bring to the front, the stamps
	const classOf = ( g: string ): string => /class="(Ifc\w+)/.exec( g )?.[ 1 ] ?? 'IfcProduct';
	const inFront = ( g: string ): boolean => front.some( ( name ) => new RegExp( `class="[^"]*\\b${ name }\\b` ).test( g ) );
	const byClass = ( kind: string, items: string[] ): string[] => {

		const classes = new Map<string, string[]>();
		for ( const g of items ) ( classes.get( classOf( g ) ) ?? classes.set( classOf( g ), [] ).get( classOf( g ) )! ).push( g );
		return [ ...classes ].sort( ( a, b ) => a[ 0 ].localeCompare( b[ 0 ] ) ).map( ( [ name, groups ] ) => layer( `${ kind } ${ name }`, `${ kind === 'cut' ? 'Cut' : 'Projection' }: ${ name.replace( /^Ifc/, '' ) }`, groups ) );

	};

	const layers = [
		layer( 'rooms', 'Rooms', rooms ),
		layer( 'projection', 'Projection', byClass( 'projection', projection.filter( ( g ) => ! inFront( g ) ) ) ),
		layer( 'cut', 'Cut', byClass( 'cut', cut.filter( ( g ) => ! inFront( g ) ) ) ),
		layer( 'front', 'In front', [ ...projection, ...cut ].filter( inFront ) ),
		layer( 'stamps', 'Room stamps', stamps ),
	].filter( Boolean );
	return { svg: `<g class="linework" inkscape:groupmode="layer" inkscape:label="Model">\n${ layers.join( '\n' ) }\n</g>`, elements: [ ...elements ] };

}

/** The area of a ring, in its units squared, and its middle. */
function ringArea( ring: PathD ): { area: number, middle: DrawingPoint } {

	let area = 0, x = 0, y = 0;
	for ( let i = 0; i < ring.length; i ++ ) {

		const p = ring[ i ]!, q = ring[ ( i + 1 ) % ring.length ]!;
		const c = p.x * q.y - q.x * p.y;
		area += c;
		x += ( p.x + q.x ) * c;
		y += ( p.y + q.y ) * c;

	}

	if ( Math.abs( area ) < 1e-9 ) return { area: 0, middle: ring[ 0 ] ?? { x: 0, y: 0 } };
	return { area: Math.abs( area / 2 ), middle: { x: x / ( 3 * area ), y: y / ( 3 * area ) } };

}

/** The floor area of a space in the area unit of the file, from its quantities, or `fallback`. */
function spaceArea( element: EntityInstance, fallback: number ): number {

	for ( const [ set, name ] of [[ 'Qto_SpaceBaseQuantities', 'NetFloorArea' ], [ 'Qto_SpaceBaseQuantities', 'GrossFloorArea' ], [ 'BaseQuantities', 'NetFloorArea' ], [ 'BaseQuantities', 'GrossFloorArea' ]] as const ) {

		const value = ( getPset( element, set ) as Record<string, unknown> | null )?.[ name ];
		if ( typeof value === 'number' && value > 0 ) return value;

	}

	return fallback;

}

/** The outline of a space, and its stamp: its number, its name and its area, at the middle of its largest ring. */
function roomSvg( file: File, drawing: Drawing, element: EntityInstance, body: string ): { outline: string, stamp: string } | null {

	const guid = escape( String( element.get( 'GlobalId' ) ) );
	const { closed } = ringsOf( body );
	if ( ! closed.length ) return null;
	const largest = closed.map( ringArea ).sort( ( a, b ) => b.area - a.area )[ 0 ]!;
	// paper mm² to model m²: each mm of paper is scale / 1000 m
	const k = drawing.scale / 1000;
	const cutArea = largest.area * k * k;
	const area = spaceArea( element, - 1 );
	const quantity = area > 0 ? area * calculateUnitScale( file, { unitType: 'AREAUNIT' } ) : cutArea;
	const lines = [ str( element.get( 'Name' ) ), str( element.get( 'LongName' ) ), `${ quantity.toFixed( 2 ) } m²` ].filter( ( line ): line is string => Boolean( line ) );
	const { middle } = largest;
	const top = middle.y - ( lines.length - 1 ) * 1.6;
	const stamp = ( `<g class="IfcSpace stamp" ifc:guid="${ guid }">${ lines.map( ( line, i ) => `<text x="${ f( middle.x ) }" y="${ f( top + i * 3.2 ) }" text-anchor="middle"${ i === 1 ? ' class="name"' : '' }>${ escape( line ) }</text>` ).join( '' ) }</g>` );
	return { outline: `<g class="IfcSpace cut" ifc:guid="${ guid }"><path fill-rule="evenodd" d="${ closed.map( ringD ).join( ' ' ) }"/></g>`, stamp };

}

const str = ( value: unknown ): string | null => typeof value === 'string' && value !== '' ? value : null;

/** The paper size of a drawing, in millimetres. */
export const paperOf = ( drawing: Drawing ): { width: number, height: number } => ( {
	width: drawing.camera.width * 1000 / drawing.scale,
	height: drawing.camera.height * 1000 / drawing.scale,
} );

/** Cuts and projects the elements of a drawing with the SVG serializer, and gives its semantic linework. */
/** What drawReference() takes. */
export interface ReferenceOptions {
	/** the name of the model in the layer label and in data-model. The default is the name of its project. */
	name?: string;
	style?: ReferenceStyle;
	/** see LineworkOptions */
	slowShapes?: boolean;
	exact?: boolean;
}

/** A point and the axes of a camera through a 4 × 4 matrix (column-major). */
const throughMatrix = ( m: ArrayLike<number>, p: Vec3, w: number ): Vec3 => [ 0, 1, 2 ].map( ( r ) => m[ r ]! * p[ 0 ] + m[ 4 + r ]! * p[ 1 ] + m[ 8 + r ]! * p[ 2 ] + m[ 12 + r ]! * w ) as Vec3;

/** The inverse of a rigid 4 × 4 matrix with a uniform scale (column-major). */
function invertRigid( m: ArrayLike<number> ): number[] {

	const s2 = m[ 0 ]! * m[ 0 ]! + m[ 1 ]! * m[ 1 ]! + m[ 2 ]! * m[ 2 ]!;
	const out = new Array<number>( 16 ).fill( 0 );
	for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 3; c ++ ) out[ c * 4 + r ] = m[ r * 4 + c ]! / s2;
	const t: Vec3 = [ m[ 12 ]!, m[ 13 ]!, m[ 14 ]! ];
	for ( let r = 0; r < 3; r ++ ) out[ 12 + r ] = - ( out[ r ]! * t[ 0 ] + out[ 4 + r ]! * t[ 1 ] + out[ 8 + r ]! * t[ 2 ] );
	out[ 15 ] = 1;
	return out;

}

/**
 * The camera of a drawing of one file in the world of another file: through
 * the map conversion of each file. A file with no coordinate operation has
 * its world on the map already, as when the site placement has the map
 * coordinates.
 */
export function cameraInFile( camera: Drawing[ 'camera' ], from: File, to: File ): Drawing[ 'camera' ] {

	const a = georefOf( from ), b = georefOf( to );
	if ( ! a.hasCoordinateOperation && ! b.hasCoordinateOperation ) return camera;
	const identity = [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ];
	const toMap = a.hasCoordinateOperation ? a.matrix : identity;
	const fromMap = invertRigid( b.hasCoordinateOperation ? b.matrix : identity );
	const point = ( p: Vec3 ): Vec3 => throughMatrix( fromMap, throughMatrix( toMap, p, 1 ), 1 );
	const axis = ( v: Vec3 ): Vec3 => {

		const out = throughMatrix( fromMap, throughMatrix( toMap, v, 0 ), 0 );
		const length = Math.hypot( ...out ) || 1;
		return [ out[ 0 ] / length, out[ 1 ] / length, out[ 2 ] / length ];

	};

	return { ...camera, origin: point( camera.origin ), xAxis: axis( camera.xAxis ), zAxis: axis( camera.zAxis ) };

}

/**
 * The lines of another model in a drawing: the cut and the projection of the
 * elements of `reference` that the camera of the drawing sees, in the same
 * paper millimetres. The two files are matched by their georeferencing (see
 * cameraInFile()). The lines are in a layer `<g class="reference <style>"
 * data-model="…">` that the stylesheet of drawingStyle() draws thin and grey (LINES), grey with
 * grey cuts (FILLED), or pale (HALFTONE). Put it before the linework of the
 * drawing to show it under, after to show it over. The reference file gets a
 * camera for the time of the call, and loses it after.
 */
export async function drawReference( file: File, drawingId: string, reference: File, { name, style = 'LINES', slowShapes = true, exact = false }: ReferenceOptions = {} ): Promise<Linework> {

	const drawing = readDrawing( file, drawingId );
	await loadPsetTemplates( reference );
	const id = addDrawing( reference, { name: 'REFERENCE', camera: cameraInFile( drawing.camera, file, reference ), scale: drawing.scale, targetView: drawing.targetView } );
	try {

		const seen = readDrawing( reference, id );
		const skipped: string[] = [];
		const raw = await serialize( reference, seen, exact, false, slowShapes, skipped );
		const { svg, elements } = postProcess( reference, seen, raw );
		const model = name ?? String( reference.byType( 'IfcProject' )[ 0 ]?.get( 'Name' ) ?? 'Reference' );
		const layer = svg.replace( /^<g class="linework"[^>]*>/, `<g class="reference ${ style }" data-model="${ escape( model ) }" inkscape:groupmode="layer" inkscape:label="${ escape( `Reference: ${ model }` ) }">` );
		return { svg: layer, ...paperOf( drawing ), elements, skipped };

	} finally {

		removeDrawing( reference, id );

	}

}

export async function drawLinework( file: File, drawingId: string, { exact = false, rooms = false, slowShapes = true }: LineworkOptions = {} ): Promise<Linework> {

	const drawing = readDrawing( file, drawingId );
	const skipped: string[] = [];
	const raw = await serialize( file, drawing, exact, rooms, slowShapes, skipped );
	const { svg, elements } = postProcess( file, drawing, raw );
	return { svg, ...paperOf( drawing ), elements, skipped };

}

// THE ANNOTATIONS

/** A point of the drawing plane (metres) on the paper (millimetres, y down). */
export function toPaper( drawing: Drawing, point: DrawingPoint ): DrawingPoint {

	const k = 1000 / drawing.scale;
	return { x: ( point.x + drawing.camera.width / 2 ) * k, y: ( drawing.camera.height / 2 - point.y ) * k };

}

/** The text of a TEXT or TEXT_LEADER: `{{query}}` gives the value of the selector on the element of the tag. */
function textOf( file: File, annotation: DrawingAnnotation ): string {

	const literal = annotation.text ?? '';
	if ( ! annotation.product || ! literal.includes( '{{' ) ) return literal;
	let element: EntityInstance;
	try {

		element = file.byGuid( annotation.product );

	} catch {

		return literal;

	}

	return literal.replace( /\{\{([^}]+)\}\}/g, ( _, query: string ) => propertyValue( element, query.trim() ) );

}

/**
 * A value of an element as a text: `class`, `type` (the name of its type),
 * `storey` (the name of its container), an attribute (`Name`), a property
 * (`Pset_WallCommon.FireRating`) or any query of the IfcOpenShell selector.
 */
export function propertyValue( element: EntityInstance, key: string ): string {

	const text = ( value: unknown ): string => value === null || value === undefined ? '' : typeof value === 'number' ? String( + value.toFixed( 4 ) ) : typeof value === 'object' ? '' : String( value );
	if ( key === 'class' ) return element.isA();
	if ( key === 'type' ) return text( ( getType( element ) as EntityInstance | null )?.get( 'Name' ) );
	if ( key === 'storey' ) return text( ( getContainer( element ) as EntityInstance | null )?.get( 'Name' ) );
	if ( element.attributes().includes( key ) ) return text( element.get( key ) );
	const [ pset, property ] = key.split( '.' );
	if ( pset && property ) {

		const value = ( getPset( element, pset ) as Record<string, unknown> | null )?.[ property ];
		if ( value !== undefined ) return text( value );
		const type = getType( element ) as EntityInstance | null;
		const inherited = type ? ( getPset( type, pset ) as Record<string, unknown> | null )?.[ property ] : undefined;
		if ( inherited !== undefined ) return text( inherited );

	}

	try {

		return text( getElementValue( element, key ) );

	} catch {

		return '';

	}

}

const f = ( value: number ): string => String( + value.toFixed( 3 ) );

/** A closed line as a cloud: arcs of about 4 mm along each side, out of the shape. */
function cloud( points: DrawingPoint[] ): string {

	const ring = points.length > 2 && Math.hypot( points[ 0 ]!.x - points.at( - 1 )!.x, points[ 0 ]!.y - points.at( - 1 )!.y ) < 1e-6 ? points.slice( 0, - 1 ) : points;
	// the sense of the ring: the arcs bulge out of it
	const area = ring.reduce( ( sum, p, i ) => {

		const q = ring[ ( i + 1 ) % ring.length ]!;
		return sum + p.x * q.y - q.x * p.y;

	}, 0 );
	const sweep = area > 0 ? 0 : 1;
	const parts = [ `M${ f( ring[ 0 ]!.x ) },${ f( ring[ 0 ]!.y ) }` ];
	for ( let i = 0; i < ring.length; i ++ ) {

		const a = ring[ i ]!, b = ring[ ( i + 1 ) % ring.length ]!;
		const length = Math.hypot( b.x - a.x, b.y - a.y );
		const count = Math.max( 1, Math.round( length / 4 ) );
		const radius = length / count / 2;
		for ( let j = 1; j <= count; j ++ ) parts.push( `A${ f( radius ) },${ f( radius ) } 0 0 ${ sweep } ${ f( a.x + ( b.x - a.x ) * j / count ) },${ f( a.y + ( b.y - a.y ) * j / count ) }` );

	}

	return `<path d="${ parts.join( ' ' ) } Z"/>`;

}

/** The SVG of one annotation, in paper millimetres. */
function annotationSvg( file: File, drawing: Drawing, annotation: DrawingAnnotation ): string {

	const points = annotation.points.map( ( point ) => toPaper( drawing, point ) );
	const id = `ifc:guid="${ escape( annotation.id ) }"`;
	const line = ( pts: DrawingPoint[], extra = '' ): string => `<path d="M${ pts.map( ( p ) => `${ f( p.x ) },${ f( p.y ) }` ).join( ' L' ) }"${ extra }/>`;
	const text = ( at: DrawingPoint, value: string, extra = '' ): string => `<text x="${ f( at.x ) }" y="${ f( at.y ) }"${ extra }>${ escape( value ) }</text>`;
	switch ( annotation.kind ) {

		case 'TEXT':
			return `<g class="IfcAnnotation TEXT" ${ id }>${ text( points[ 0 ]!, textOf( file, annotation ) ) }</g>`;
		case 'TEXT_LEADER':
			return `<g class="IfcAnnotation TEXT_LEADER" ${ id }>${ line( points, ' marker-start="url(#leader)"' ) }${ text( points.at( - 1 )!, textOf( file, annotation ), ' dx="1"' ) }</g>`;
		case 'DIMENSION': {

			const parts: string[] = [ line( points ) ];
			for ( const p of points ) parts.push( `<path class="tick" d="M${ f( p.x - 1 ) },${ f( p.y + 1 ) } L${ f( p.x + 1 ) },${ f( p.y - 1 ) }"/>` );
			for ( let i = 0; i + 1 < annotation.points.length; i ++ ) {

				const a = annotation.points[ i ]!, b = annotation.points[ i + 1 ]!;
				const pa = points[ i ]!, pb = points[ i + 1 ]!;
				let angle = Math.atan2( pb.y - pa.y, pb.x - pa.x ) * 180 / Math.PI;
				if ( angle > 90 ) angle -= 180;
				if ( angle <= - 90 ) angle += 180;
				const middle = { x: ( pa.x + pb.x ) / 2, y: ( pa.y + pb.y ) / 2 };
				// the length in the model, in millimetres
				const length = Math.round( Math.hypot( b.x - a.x, b.y - a.y ) * 1000 );
				parts.push( text( middle, String( length ), ` text-anchor="middle" dy="-1" transform="rotate(${ f( angle ) } ${ f( middle.x ) } ${ f( middle.y ) })"` ) );

			}

			return `<g class="IfcAnnotation DIMENSION" ${ id }>${ parts.join( '' ) }</g>`;

		}

		case 'REVISION_CLOUD':
			return `<g class="IfcAnnotation REVISION_CLOUD" ${ id }>${ cloud( points ) }</g>`;
		case 'ANGLE': {

			const [ a, v, b ] = points as [ DrawingPoint, DrawingPoint, DrawingPoint ];
			const from = Math.atan2( a.y - v.y, a.x - v.x ), to = Math.atan2( b.y - v.y, b.x - v.x );
			let sweep = to - from;
			while ( sweep <= - Math.PI ) sweep += 2 * Math.PI;
			while ( sweep > Math.PI ) sweep -= 2 * Math.PI;
			const r = Math.min( 8, Math.hypot( a.x - v.x, a.y - v.y ), Math.hypot( b.x - v.x, b.y - v.y ) ) * 0.8;
			const at = ( angle: number, radius: number ): DrawingPoint => ( { x: v.x + Math.cos( angle ) * radius, y: v.y + Math.sin( angle ) * radius } );
			const start = at( from, r ), end = at( from + sweep, r ), label = at( from + sweep / 2, r + 2.5 );
			const degrees = Math.abs( sweep * 180 / Math.PI );
			return `<g class="IfcAnnotation ANGLE" ${ id }>${ line( [ a, v, b ] ) }<path d="M${ f( start.x ) },${ f( start.y ) } A${ f( r ) },${ f( r ) } 0 0 ${ sweep > 0 ? 1 : 0 } ${ f( end.x ) },${ f( end.y ) }"/>${ text( label, `${ + degrees.toFixed( 1 ) }°`, ' text-anchor="middle" dy="1"' ) }</g>`;

		}

		case 'SECTION_LEVEL': {

			// the height of the first point above zero, in metres
			const world = worldPoint( drawing, annotation.points[ 0 ]! );
			const value = world[ 2 ];
			const label = `${ value >= 0 ? '+' : '−' }${ Math.abs( value ).toFixed( 3 ) }`;
			const [ p, q = { x: points[ 0 ]!.x + 12, y: points[ 0 ]!.y } ] = points;
			return `<g class="IfcAnnotation SECTION_LEVEL" ${ id }><path class="mark" d="M${ f( p!.x ) },${ f( p!.y ) } l-1.5,-2.5 h3 Z"/>${ line( [ p!, { x: q.x, y: p!.y } ] ) }${ text( { x: q.x, y: p!.y }, label, ` text-anchor="${ q.x < p!.x ? 'start' : 'end' }" dy="-1"` ) }</g>`;

		}

		case 'FILL_AREA': {

			const ring = annotation.points;
			const { area } = ringArea( ring.map( ( p ) => ( { x: p.x, y: p.y } ) ) );
			const { middle } = ringArea( points );
			return `<g class="IfcAnnotation FILL_AREA" ${ id }><path class="fill" d="M${ points.map( ( p ) => `${ f( p.x ) },${ f( p.y ) }` ).join( ' L' ) } Z"/>${ text( middle, `${ area.toFixed( 2 ) } m²`, ' text-anchor="middle" dy="1"' ) }</g>`;

		}

		case 'SYMBOL':
			return `<g class="IfcAnnotation SYMBOL ${ escape( ( annotation.text ?? '' ).toUpperCase() ) }" ${ id }>${ symbolSvg( file, drawing, points[ 0 ]!, ( annotation.text ?? '' ).toUpperCase() ) }</g>`;
		default:
			return `<g class="IfcAnnotation LINEWORK" ${ id }>${ line( points ) }</g>`;

	}

}

/** A point of the plane of a drawing (metres) in the world (metres). */
function worldPoint( drawing: Drawing, p: DrawingPoint ): Vec3 {

	const { origin, xAxis, zAxis } = drawing.camera;
	const y = cross( zAxis, xAxis );
	return [ 0, 1, 2 ].map( ( i ) => origin[ i ]! + xAxis[ i ]! * p.x + y[ i ]! * p.y ) as Vec3;

}

const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

/** The direction of north in the world: TrueNorth of the model context, or +Y. */
function trueNorth( file: File ): Vec3 {

	for ( const context of file.byType( 'IfcGeometricRepresentationContext' ) ) {

		if ( context.isA( 'IfcGeometricRepresentationSubContext' ) || context.get( 'ContextType' ) !== 'Model' ) continue;
		const ratios = ( context.get( 'TrueNorth' ) as EntityInstance | null )?.get( 'DirectionRatios' ) as number[] | undefined;
		if ( ratios ) return [ ratios[ 0 ] ?? 0, ratios[ 1 ] ?? 1, 0 ];

	}

	return [ 0, 1, 0 ];

}

/** A length of the scale bar: 1, 2 or 5 times a power of ten, at most `most`. */
const niceLength = ( most: number ): number => {

	const power = 10 ** Math.floor( Math.log10( most ) );
	return [ 5, 2, 1 ].map( ( k ) => k * power ).find( ( value ) => value <= most ) ?? power;

};

/** A north arrow or a scale bar at a point of the paper. */
function symbolSvg( file: File, drawing: Drawing, at: DrawingPoint, name: string ): string {

	if ( name === 'SCALE_BAR' ) {

		// about 50 mm of paper, in four parts
		const length = niceLength( 50 * drawing.scale / 1000 );
		const paper = length * 1000 / drawing.scale;
		const parts = [ 0, 1, 2, 3 ].map( ( i ) => `<rect x="${ f( at.x + i * paper / 4 ) }" y="${ f( at.y ) }" width="${ f( paper / 4 ) }" height="1.5"${ i % 2 ? '' : ' class="dark"' }/>` );
		const label = ( x: number, value: string ): string => `<text x="${ f( x ) }" y="${ f( at.y + 4.5 ) }" text-anchor="middle">${ value }</text>`;
		return `${ parts.join( '' ) }${ label( at.x, '0' ) }${ label( at.x + paper / 2, String( + ( length / 2 ).toFixed( 3 ) ) ) }${ label( at.x + paper, `${ + length.toFixed( 3 ) } m` ) }`;

	}

	// a north arrow: the direction of north on the plane of the drawing
	const north = trueNorth( file );
	const y = cross( drawing.camera.zAxis, drawing.camera.xAxis );
	let nx = dot( north, drawing.camera.xAxis ), ny = dot( north, y );
	if ( Math.hypot( nx, ny ) < 1e-6 ) {

		nx = 0;
		ny = 1;

	}

	const angle = Math.atan2( nx, ny ) * 180 / Math.PI;
	return `<g transform="translate(${ f( at.x ) } ${ f( at.y ) }) rotate(${ f( angle ) })"><circle r="5"/><path class="dark" d="M0,-6 L2.4,3 L0,1.6 L-2.4,3 Z"/><text y="-7" text-anchor="middle">N</text></g>`;

}

/** The SVG of the annotations of a drawing, in paper millimetres. */
export function drawAnnotations( file: File, drawingId: string ): string {

	const drawing = readDrawing( file, drawingId );
	const items = listAnnotations( file, drawingId ).filter( ( item ) => item.points.length );
	// a part shows the annotations of its whole drawing too: they stay on the whole drawing
	const whole = drawing.splitOf && listDrawings( file ).some( ( other ) => other.id === drawing.splitOf ) ? annotationsFor( file, drawing.splitOf, drawing.camera ).filter( ( item ) => item.points.length ) : [];
	const wholeSvg = whole.length ? `\n<g class="annotation whole" data-drawing="${ escape( drawing.splitOf! ) }" inkscape:groupmode="layer" inkscape:label="Annotations of the whole drawing">\n${ whole.map( ( item ) => annotationSvg( file, drawing, item ) ).join( '\n' ) }\n</g>` : '';
	return `<g class="annotation" inkscape:groupmode="layer" inkscape:label="Annotations">\n${ items.map( ( item ) => annotationSvg( file, drawing, item ) ).join( '\n' ) }\n</g>${ wholeSvg }`;

}

// MARKERS

/** What drawMarkers() takes. */
export interface MarkerOptions {
	/** the label of each drawing in its marker, by its GlobalId, such as 1/A01. The default is the name of the drawing. */
	labels?: Record<string, string>;
}

/**
 * The marks of the other drawings on a drawing: on a plan, the cut line of
 * each section and elevation, with a head that names it and shows where it
 * looks; on any drawing, the box of each detail in it; on a section or an
 * elevation, the line of each storey with its name and its height. Each
 * mark has `data-drawing` with the GlobalId of its drawing.
 */
export function drawMarkers( file: File, drawingId: string, { labels = {} }: MarkerOptions = {} ): string {

	const drawing = readDrawing( file, drawingId );
	const { camera } = drawing;
	const y = cross( camera.zAxis, camera.xAxis );
	const plane = ( p: Vec3 ): DrawingPoint => {

		const d: Vec3 = [ p[ 0 ] - camera.origin[ 0 ], p[ 1 ] - camera.origin[ 1 ], p[ 2 ] - camera.origin[ 2 ] ];
		return toPaper( drawing, { x: dot( d, camera.xAxis ), y: dot( d, y ) } );

	};

	const along = ( p: Vec3, axis: Vec3, k: number ): Vec3 => [ p[ 0 ] + axis[ 0 ] * k, p[ 1 ] + axis[ 1 ] * k, p[ 2 ] + axis[ 2 ] * k ];
	const marks: string[] = [];
	const head = ( at: DrawingPoint, label: string, look: DrawingPoint ): string => {

		// a circle with the label, and a triangle to the side that the drawing looks at
		const length = Math.hypot( look.x, look.y ) || 1;
		const ux = look.x / length, uy = look.y / length;
		return `<path class="head" d="M${ f( at.x + ux * 7 ) },${ f( at.y + uy * 7 ) } L${ f( at.x - uy * 4 ) },${ f( at.y + ux * 4 ) } L${ f( at.x + uy * 4 ) },${ f( at.y - ux * 4 ) } Z"/><circle cx="${ f( at.x ) }" cy="${ f( at.y ) }" r="4"/><text x="${ f( at.x ) }" y="${ f( at.y ) }" dy="1" text-anchor="middle">${ escape( label ) }</text>`;

	};

	const paper = { width: camera.width * 1000 / drawing.scale, height: camera.height * 1000 / drawing.scale };
	const boxOf = ( other: Drawing ): { x0: number, y0: number, x1: number, y1: number } => {

		const otherY = cross( other.camera.zAxis, other.camera.xAxis );
		const points = [ - 1, 1 ].flatMap( ( sx ) => [ - 1, 1 ].map( ( sy ) => plane( along( along( other.camera.origin, other.camera.xAxis, sx * other.camera.width / 2 ), otherY, sy * other.camera.height / 2 ) ) ) );
		return { x0: Math.min( ...points.map( ( p ) => p.x ) ), y0: Math.min( ...points.map( ( p ) => p.y ) ), x1: Math.max( ...points.map( ( p ) => p.x ) ), y1: Math.max( ...points.map( ( p ) => p.y ) ) };

	};

	for ( const other of listDrawings( file ) ) {

		if ( other.id === drawing.id ) continue;
		const label = labels[ other.id ] ?? other.name;
		if ( other.splitOf === drawing.id || ( drawing.splitOf && other.splitOf === drawing.splitOf ) ) {

			if ( ! drawing.markers.includes( 'SPLIT' ) ) continue;
			const box = boxOf( other );
			const data = `data-drawing="${ escape( other.id ) }"`;
			if ( other.splitOf === drawing.id ) {

				// the whole drawing: the box of each part, and its label in the top left corner
				marks.push( `<g class="marker SPLIT" ${ data }><path class="line" d="M${ f( box.x0 ) },${ f( box.y0 ) } H${ f( box.x1 ) } V${ f( box.y1 ) } H${ f( box.x0 ) } Z"/><text class="part" x="${ f( box.x0 + 3 ) }" y="${ f( box.y0 + 6 ) }">${ escape( label ) }</text></g>` );
				continue;

			}

			// a part: a match line where its neighbour meets it, with the label of the neighbour on its side
			const x0 = Math.max( 0, box.x0 ), x1 = Math.min( paper.width, box.x1 ), y0 = Math.max( 0, box.y0 ), y1 = Math.min( paper.height, box.y1 );
			const tolerance = 0.5;
			if ( x1 < x0 - tolerance || y1 < y0 - tolerance || Math.max( x1 - x0, y1 - y0 ) < 20 ) continue;
			const vertical = x1 - x0 < y1 - y0;
			const at = vertical ? ( x0 + x1 ) / 2 : ( y0 + y1 ) / 2;
			const line = vertical ? `M${ f( at ) },${ f( y0 ) } V${ f( y1 ) }` : `M${ f( x0 ) },${ f( at ) } H${ f( x1 ) }`;
			// the text goes on the side of the neighbour, along the line
			const middle = vertical ? ( y0 + y1 ) / 2 : ( x0 + x1 ) / 2;
			const side = vertical ? ( box.x0 + box.x1 ) / 2 > at ? 1 : - 1 : ( box.y0 + box.y1 ) / 2 > at ? 1 : - 1;
			const text = `MATCH LINE · SEE ${ escape( label ) }`;
			const placed = vertical
				? `<text class="match" transform="translate(${ f( at + side * 3 ) } ${ f( middle ) }) rotate(-90)" text-anchor="middle" dy="${ side > 0 ? 2.5 : 0 }">${ text }</text>`
				: `<text class="match" x="${ f( middle ) }" y="${ f( at + side * 3 ) }" text-anchor="middle" dy="${ side > 0 ? 2.5 : 0 }">${ text }</text>`;
			marks.push( `<g class="marker SPLIT match" ${ data }><path class="line" d="${ line }"/>${ placed }</g>` );
			continue;

		}

		const parallel = dot( other.camera.zAxis, camera.zAxis );
		const data = `data-drawing="${ escape( other.id ) }"`;
		if ( drawing.targetView === 'PLAN_VIEW' && other.targetView !== 'PLAN_VIEW' && Math.abs( parallel ) < 0.01 ) {

			// a section or an elevation that this plan cuts: its line, where its height covers the cut of the plan
			const otherY = cross( other.camera.zAxis, other.camera.xAxis );
			const height = dot( [ camera.origin[ 0 ] - other.camera.origin[ 0 ], camera.origin[ 1 ] - other.camera.origin[ 1 ], camera.origin[ 2 ] - other.camera.origin[ 2 ] ], otherY );
			if ( Math.abs( height ) > other.camera.height / 2 ) continue;
			const a = plane( along( other.camera.origin, other.camera.xAxis, - other.camera.width / 2 ) );
			const b = plane( along( other.camera.origin, other.camera.xAxis, other.camera.width / 2 ) );
			const look = plane( along( other.camera.origin, other.camera.zAxis, - 1 ) ), middle = plane( other.camera.origin );
			const dir = { x: look.x - middle.x, y: look.y - middle.y };
			const kind = other.targetView === 'ELEVATION_VIEW' ? 'ELEVATION' : 'SECTION';
			if ( ! drawing.markers.includes( kind ) ) continue;
			marks.push( `<g class="marker ${ kind }" ${ data }><path class="line" d="M${ f( a.x ) },${ f( a.y ) } L${ f( b.x ) },${ f( b.y ) }"/>${ head( a, label, dir ) }${ kind === 'SECTION' ? head( b, label, dir ) : '' }</g>` );

		} else if ( drawing.markers.includes( 'DETAIL' ) && parallel > 0.99 && other.scale < drawing.scale && other.camera.width < camera.width && other.camera.height < camera.height ) {

			// a detail of this drawing: a smaller box at a larger scale, where its plane is near this one
			if ( Math.abs( dot( [ other.camera.origin[ 0 ] - camera.origin[ 0 ], other.camera.origin[ 1 ] - camera.origin[ 1 ], other.camera.origin[ 2 ] - camera.origin[ 2 ] ], camera.zAxis ) ) > 0.5 ) continue;
			const otherY = cross( other.camera.zAxis, other.camera.xAxis );
			const corner = ( sx: number, sy: number ): DrawingPoint => plane( along( along( other.camera.origin, other.camera.xAxis, sx * other.camera.width / 2 ), otherY, sy * other.camera.height / 2 ) );
			const ring = [ corner( - 1, - 1 ), corner( 1, - 1 ), corner( 1, 1 ), corner( - 1, 1 ) ];
			// the head on the top right corner of the box
			const top = ring.reduce( ( best, p ) => ( p.y + p.x * 1e-3 < best.y + best.x * 1e-3 - 1e-9 ? p : best ) );
			marks.push( `<g class="marker DETAIL" ${ data }><path class="line" d="M${ ring.map( ( p ) => `${ f( p.x ) },${ f( p.y ) }` ).join( ' L' ) } Z"/>${ head( top, label, { x: 0, y: 0 } ) }</g>` );

		}

	}

	// the storeys on a section or an elevation: a level line, the name and the height
	if ( drawing.markers.includes( 'STOREY' ) && drawing.targetView !== 'PLAN_VIEW' && Math.abs( y[ 2 ] ) > 0.99 ) {

		const width = drawing.camera.width * 1000 / drawing.scale;
		for ( const storey of file.byType( 'IfcBuildingStorey' ) ) {

			const z = elementOrigin( file, storey )[ 2 ];
			const at = plane( [ camera.origin[ 0 ], camera.origin[ 1 ], z ] );
			if ( at.y < 0 || at.y > drawing.camera.height * 1000 / drawing.scale ) continue;
			const name = escape( str( storey.get( 'Name' ) ) ?? 'Storey' );
			const level = `${ z >= 0 ? '+' : '−' }${ Math.abs( z ).toFixed( 3 ) }`;
			marks.push( `<g class="marker STOREY" ifc:guid="${ escape( String( storey.get( 'GlobalId' ) ) ) }"><path class="line" d="M0,${ f( at.y ) } L${ f( width ) },${ f( at.y ) }"/><path class="mark" d="M${ f( width - 4 ) },${ f( at.y ) } l-1.5,-2.5 h3 Z"/><text x="${ f( width - 7 ) }" y="${ f( at.y ) }" dy="-1" text-anchor="end">${ name } ${ level }</text></g>` );

		}

	}

	return `<g class="markers" inkscape:groupmode="layer" inkscape:label="Markers">\n${ marks.join( '\n' ) }\n</g>`;

}

// SCHEDULES

/**
 * The rows of a schedule: one for each element of its class, with the
 * value of each column. With `group`, the rows with the same values are one,
 * and the first column is the count.
 */
export function scheduleTable( file: File, scheduleId: string ): ScheduleTable {

	const schedule = readScheduleOf( file, scheduleId );
	let elements: EntityInstance[] = [];
	try {

		elements = file.byType( schedule.ifcClass );

	} catch {

		// a class that the schema of the file does not have
	}

	const rows = elements.map( ( element ) => schedule.columns.map( ( column ) => propertyValue( element, column ) ) );
	const sort = ( a: string[], b: string[] ): number => a.join( '\u0000' ).localeCompare( b.join( '\u0000' ), undefined, { numeric: true } );
	if ( ! schedule.group ) return { name: schedule.name, columns: schedule.columns, rows: rows.sort( sort ) };
	const counts = new Map<string, { row: string[], count: number }>();
	for ( const row of rows ) {

		const key = row.join( '\u0000' );
		const entry = counts.get( key ) ?? { row, count: 0 };
		entry.count ++;
		counts.set( key, entry );

	}

	return { name: schedule.name, columns: [ 'Count', ...schedule.columns ], rows: [ ...counts.values() ].map( ( { row, count } ) => [ String( count ), ...row ] ).sort( ( a, b ) => sort( a.slice( 1 ), b.slice( 1 ) ) ) };

}

/** The keys that a schedule or a label can show for the elements of a class: the attributes, the properties of the first elements, and class, type and storey. */
export function propertyKeys( file: File, ifcClass: string ): string[] {

	let elements: EntityInstance[];
	try {

		elements = file.byType( ifcClass ).slice( 0, 20 );

	} catch {

		return [];

	}

	const keys = new Set<string>( [ 'class', 'type', 'storey' ] );
	for ( const element of elements ) {

		for ( const name of element.attributes() ) {

			const value = element.get( name );
			if ( value !== null && value !== undefined && typeof value !== 'object' && name !== 'GlobalId' ) keys.add( name );

		}

		for ( const element2 of [ element, getType( element ) as EntityInstance | null ] ) {

			if ( ! element2 ) continue;
			for ( const rel of element2.isA( 'IfcTypeObject' ) ? [] : element2.inverse( 'IsDefinedBy' ) ) {

				const definition = rel.get( 'RelatingPropertyDefinition' ) as EntityInstance | null;
				if ( ! definition?.isA( 'IfcPropertySet' ) && ! definition?.isA( 'IfcElementQuantity' ) ) continue;
				const values = getPset( element2, String( definition.get( 'Name' ) ) ) as Record<string, unknown> | null;
				for ( const [ name, value ] of Object.entries( values ?? {} ) ) if ( name !== 'id' && typeof value !== 'object' ) keys.add( `${ definition.get( 'Name' ) }.${ name }` );

			}

			for ( const definition of element2.isA( 'IfcTypeObject' ) ? ( element2.get( 'HasPropertySets' ) ?? [] ) as EntityInstance[] : [] ) {

				const values = getPset( element2, String( definition.get( 'Name' ) ) ) as Record<string, unknown> | null;
				for ( const [ name, value ] of Object.entries( values ?? {} ) ) if ( name !== 'id' && typeof value !== 'object' ) keys.add( `${ definition.get( 'Name' ) }.${ name }` );

			}

		}

	}

	return [ ...keys ];

}
