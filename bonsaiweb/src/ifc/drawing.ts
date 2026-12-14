// This file was generated with the assistance of an AI coding tool.
//
// Drawings, annotations and sheets in an IFC file, as Bonsai writes them
// (src/bonsai/bonsai/core/drawing.py, tool/drawing.py):
//
//   a drawing   an IfcAnnotation of ObjectType DRAWING. Its placement is the
//               camera; its Body is the box that the camera sees: the
//               width × height rectangle, from the plane to `depth` behind
//               it (local -Z). EPset_Drawing has the target view, the scale
//               and the paths of the resources of Bonsai. An IfcGroup of
//               ObjectType DRAWING has the drawing and its annotations, in
//               the group DRAWINGS. An IfcDocumentInformation of Scope DRAWING,
//               under the one named DRAWINGS, has a reference with the path
//               of the SVG.
//   annotation  an IfcAnnotation in the group of a drawing, placed as the
//               camera, with an Annotation representation in the Annotation
//               context of the target view.
//   sheet       an IfcDocumentInformation of Scope SHEET with a LAYOUT and a
//               TITLEBLOCK reference, and one DRAWING reference for each
//               drawing on it, with the Location of the drawing's reference.
//               A schedule on it has a SCHEDULE reference in the same way.
//   schedule    an IfcDocumentInformation of Scope SCHEDULE, under the one
//               named SCHEDULES, with a reference to its .csv. Its
//               Description has the class and the columns, as JSON.
//   picture     an IfcDocumentInformation of Scope REFERENCE, under the one
//               named REFERENCES, with a reference to its file, such as a
//               .png. Its Description has its size on the paper, as JSON. A
//               picture on a sheet has a REFERENCE reference, as in Bonsai.
//
// Each function works on any ifcopenshell File, also in Node. Lengths in
// the data are in metres; the file keeps them in its own unit.

import { readResource, registerResource } from '@aeco-dev/ifcopenshell';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { Iterator, Settings } from '@aeco-dev/ifcopenshell/geom';
import { addContext } from '@aeco-dev/ifcopenshell/api/context';
import { addInformation, addReference, assignDocument, editInformation, editReference, removeInformation, removeReference } from '@aeco-dev/ifcopenshell/api/document';
import { assignProduct } from '@aeco-dev/ifcopenshell/api/drawing';
import { removeRepresentation } from '@aeco-dev/ifcopenshell/api/geometry';
import { addGroup, assignGroup, editGroup, removeGroup } from '@aeco-dev/ifcopenshell/api/group';
import { addPset, editPset } from '@aeco-dev/ifcopenshell/api/pset';
import { createEntity, removeProduct } from '@aeco-dev/ifcopenshell/api/root';
import { getPset, removeDeep2 } from '@aeco-dev/ifcopenshell/util/element';
import { calculateUnitScale } from '@aeco-dev/ifcopenshell/util/unit';
import type { Vec3 } from '../context/types.js';
import { bonsaiError } from '../context/errors.js';
import type { AnnotationKind, AnnotationSpec, Drawing, DrawingReference, ReferenceStyle, DrawingAnnotation, DrawingCamera, DrawingChanges, DrawingPoint, DrawingSpec, MarkerKind, Schedule, ScheduleSpec, Sheet, SheetImage, Storey, TargetView } from '../drawing/types.js';
import { ensurePlugin, ifcRuntime, loadSchema } from './runtime.js';

// THE PATHS OF BONSAI (bim/ui.py: the defaults of the preferences)

/** The paths that Bonsai reads in EPset_Drawing to find its stylesheet and symbols. */
export const BONSAI_RESOURCES: Readonly<Record<string, string>> = Object.freeze( {
	Stylesheet: 'drawings/assets/default.css',
	Markers: 'drawings/assets/markers.svg',
	Symbols: 'drawings/assets/symbols.svg',
	Patterns: 'drawings/assets/patterns.svg',
	ShadingStyles: 'drawings/assets/shading_styles.json',
	CurrentShadingStyle: 'Blender Default',
} );

/** Bonsai's sanitise_filename: letters, digits, '.', '_', '-' and spaces. */
export const fileName = ( name: string ): string => [ ...name ].filter( ( c ) => /[\p{L}\p{N}._\- ]/u.test( c ) ).join( '' );

export const drawingPath = ( name: string ): string => `drawings/${ fileName( name ) }.svg`;
const layoutPath = ( id: string, name: string ): string => `layouts/${ fileName( `${ id } - ${ name }` ) }.svg`;
const TITLEBLOCK_PATH = 'layouts/titleblocks/A1.svg';

// SMALL HELPERS

const str = ( value: unknown ): string | null => typeof value === 'string' && value !== '' ? value : null;
const list = ( value: unknown ): EntityInstance[] => Array.isArray( value ) ? value as EntityInstance[] : [];
const add = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
const sub = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const scaleV = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const norm = ( a: Vec3 ): Vec3 => {

	const length = Math.hypot( ...a );
	return length > 0 ? scaleV( a, 1 / length ) : [ 0, 0, 1 ];

};

/** The factor from the length unit of the file to metres. */
export const metres = ( file: File ): number => calculateUnitScale( file );

const isIfc2x3 = ( file: File ): boolean => file.schema().toUpperCase() === 'IFC2X3';
const docId = ( file: File ): string => isIfc2x3( file ) ? 'DocumentId' : 'Identification';
const refId = ( file: File ): string => isIfc2x3( file ) ? 'ItemReference' : 'Identification';
export const refDescription = ( file: File, reference: EntityInstance ): string | null => str( reference.get( isIfc2x3( file ) ? 'Name' : 'Description' ) );
export const describe = ( file: File, attributes: Record<string, unknown> ): Record<string, unknown> => {

	if ( ! isIfc2x3( file ) || ! ( 'Description' in attributes ) ) return attributes;
	const { Description, ...rest } = attributes;
	return { ...rest, Name: Description };

};

const byGuid = ( file: File, guid: string ): EntityInstance => {

	try {

		return file.byGuid( guid );

	} catch {

		throw bonsaiError( 'NOT_FOUND', `no element ${ guid }` );

	}

};

// PLACEMENTS

interface Frame { origin: Vec3, x: Vec3, y: Vec3, z: Vec3 }

const IDENTITY: Frame = { origin: [ 0, 0, 0 ], x: [ 1, 0, 0 ], y: [ 0, 1, 0 ], z: [ 0, 0, 1 ] };

const coords = ( point: EntityInstance | null | undefined ): Vec3 => {

	const values = ( point?.get( 'Coordinates' ) ?? [] ) as number[];
	return [ values[ 0 ] ?? 0, values[ 1 ] ?? 0, values[ 2 ] ?? 0 ];

};

const ratios = ( direction: unknown, fallback: Vec3 ): Vec3 => {

	const values = direction ? ( direction as EntityInstance ).get( 'DirectionRatios' ) as number[] : null;
	return values ? norm( [ values[ 0 ] ?? 0, values[ 1 ] ?? 0, values[ 2 ] ?? 0 ] ) : fallback;

};

/** The frame of an IfcAxis2Placement3D or 2D, in file units. */
function axisFrame( placement: EntityInstance | null | undefined ): Frame {

	if ( ! placement ) return IDENTITY;
	const origin = coords( placement.get( 'Location' ) as EntityInstance );
	const is3d = placement.isA( 'IfcAxis2Placement3D' );
	const z = is3d ? ratios( placement.get( 'Axis' ), [ 0, 0, 1 ] ) : [ 0, 0, 1 ] as Vec3;
	const ref = ratios( placement.get( 'RefDirection' ), [ 1, 0, 0 ] );
	const x = norm( add( ref, scaleV( z, - dot( ref, z ) ) ) );
	return { origin, x, y: cross( z, x ), z };

}

/** Puts a frame into a parent frame. */
const within = ( child: Frame, parent: Frame ): Frame => {

	const apply = ( v: Vec3 ): Vec3 => add( add( scaleV( parent.x, v[ 0 ] ), scaleV( parent.y, v[ 1 ] ) ), scaleV( parent.z, v[ 2 ] ) );
	return { origin: add( parent.origin, apply( child.origin ) ), x: apply( child.x ), y: apply( child.y ), z: apply( child.z ) };

};

/** The world frame of an object placement, in file units: IfcLocalPlacement chains. */
function placementFrame( placement: EntityInstance | null | undefined ): Frame {

	if ( ! placement || ! placement.isA( 'IfcLocalPlacement' ) ) return IDENTITY;
	const own = axisFrame( placement.get( 'RelativePlacement' ) as EntityInstance );
	return within( own, placementFrame( placement.get( 'PlacementRelTo' ) as EntityInstance | null ) );

}

const point3 = ( file: File, v: Vec3 ): EntityInstance => file.create( 'IfcCartesianPoint', { Coordinates: v } );
const direction = ( file: File, v: Vec3 ): EntityInstance => file.create( 'IfcDirection', { DirectionRatios: v } );

/** A world placement of the camera, in file units. */
function cameraPlacement( file: File, camera: DrawingCamera ): EntityInstance {

	const k = 1 / metres( file );
	return file.create( 'IfcLocalPlacement', {
		RelativePlacement: file.create( 'IfcAxis2Placement3D', {
			Location: point3( file, scaleV( camera.origin, k ) ),
			Axis: direction( file, norm( camera.zAxis ) ),
			RefDirection: direction( file, norm( camera.xAxis ) ),
		} ),
	} );

}

// CONTEXTS

const contextsOf = ( file: File ): EntityInstance[] => file.byType( 'IfcGeometricRepresentationContext' );

function rootContext( file: File, type: 'Model' | 'Plan' ): EntityInstance {

	const found = contextsOf( file ).find( ( item ) => ! item.isA( 'IfcGeometricRepresentationSubContext' ) && item.get( 'ContextType' ) === type );
	return found ?? addContext( file, { contextType: type } );

}

/** A subcontext of the file, made when the file has none. */
function subContext( file: File, type: 'Model' | 'Plan', identifier: string, targetView: string ): EntityInstance {

	const found = contextsOf( file ).find( ( item ) => item.isA( 'IfcGeometricRepresentationSubContext' ) && item.get( 'ContextType' ) === type && item.get( 'ContextIdentifier' ) === identifier && item.get( 'TargetView' ) === targetView );
	return found ?? addContext( file, { contextType: type, contextIdentifier: identifier, targetView, parent: rootContext( file, type ) } );

}

export const annotationContext = ( file: File, view: TargetView ): EntityInstance => subContext( file, view === 'PLAN_VIEW' ? 'Plan' : 'Model', 'Annotation', view );

/** Gives an element a new placement and shape, and removes the old ones with what only they use. */
function replaceShape( file: File, element: EntityInstance, placement: EntityInstance, shape: EntityInstance ): void {

	const oldPlacement = element.get( 'ObjectPlacement' ) as EntityInstance | null;
	const oldShape = element.get( 'Representation' ) as EntityInstance | null;
	const reps = list( oldShape?.get( 'Representations' ) );
	element.set( 'ObjectPlacement', placement );
	element.set( 'Representation', shape );
	if ( oldShape ) file.remove( oldShape );
	for ( const rep of reps ) removeRepresentation( file, rep );
	if ( oldPlacement && ! oldPlacement.inverse( 'PlacesObject' ).length && ! oldPlacement.inverse( 'ReferencedByPlacements' ).length ) removeDeep2( file, oldPlacement );

}

// THE CAMERA BOX

/** The Body of a camera: the rectangle extruded to `depth` behind the plane, in file units. */
function cameraBody( file: File, camera: DrawingCamera ): EntityInstance {

	const k = 1 / metres( file );
	const profile = file.create( 'IfcRectangleProfileDef', {
		ProfileType: 'AREA',
		Position: file.create( 'IfcAxis2Placement2D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0 ] } ) } ),
		XDim: camera.width * k,
		YDim: camera.height * k,
	} );
	const solid = file.create( 'IfcExtrudedAreaSolid', {
		SweptArea: profile,
		Position: file.create( 'IfcAxis2Placement3D', { Location: point3( file, [ 0, 0, - camera.depth * k ] ) } ),
		ExtrudedDirection: direction( file, [ 0, 0, 1 ] ),
		Depth: camera.depth * k,
	} );
	const representation = file.create( 'IfcShapeRepresentation', {
		ContextOfItems: subContext( file, 'Model', 'Body', 'MODEL_VIEW' ),
		RepresentationIdentifier: 'Body',
		RepresentationType: 'SweptSolid',
		Items: [ solid ],
	} );
	return file.create( 'IfcProductDefinitionShape', { Representations: [ representation ] } );

}

/** Every point of a representation item, in its own axes, with the extrusions of rectangles. */
function itemPoints( item: EntityInstance ): Vec3[] {

	if ( item.isA( 'IfcExtrudedAreaSolid' ) ) {

		const profile = item.get( 'SweptArea' ) as EntityInstance;
		const frame = axisFrame( item.get( 'Position' ) as EntityInstance );
		const depth = Number( item.get( 'Depth' ) );
		const dir = ratios( item.get( 'ExtrudedDirection' ), [ 0, 0, 1 ] );
		const local = profile.isA( 'IfcRectangleProfileDef' )
			? ( () => {

				const p = axisFrame( profile.get( 'Position' ) as EntityInstance );
				const hx = Number( profile.get( 'XDim' ) ) / 2, hy = Number( profile.get( 'YDim' ) ) / 2;
				return [[ - hx, - hy ], [ hx, - hy ], [ hx, hy ], [ - hx, hy ]].map( ( [ u, v ] ): Vec3 => add( p.origin, add( scaleV( p.x, u! ), scaleV( p.y, v! ) ) ) );

			} )()
			: profilePoints( profile );
		const both = local.flatMap( ( p ) => [ p, add( p, scaleV( dir, depth ) ) ] );
		return both.map( ( p ) => add( frame.origin, add( add( scaleV( frame.x, p[ 0 ] ), scaleV( frame.y, p[ 1 ] ) ), scaleV( frame.z, p[ 2 ] ) ) ) );

	}

	const out: Vec3[] = [];
	const walk = ( value: unknown, depth: number ): void => {

		if ( depth > 6 || value === null || value === undefined ) return;
		if ( Array.isArray( value ) ) {

			if ( value.length && Array.isArray( value[ 0 ] ) && typeof value[ 0 ][ 0 ] === 'number' ) for ( const p of value as number[][] ) out.push( [ p[ 0 ] ?? 0, p[ 1 ] ?? 0, p[ 2 ] ?? 0 ] );
			else for ( const entry of value ) walk( entry, depth + 1 );
			return;

		}

		if ( typeof value !== 'object' || ! ( 'isA' in ( value as object ) ) ) return;
		const entity = value as EntityInstance;
		if ( entity.isA( 'IfcCartesianPoint' ) ) out.push( coords( entity ) );
		else if ( entity.isA( 'IfcCartesianPointList' ) ) walk( entity.get( 'CoordList' ), depth + 1 );
		else if ( ! entity.isA( 'IfcRepresentationContext' ) && ! entity.isA( 'IfcStyledItem' ) ) for ( const attribute of Object.values( entity.getInfo?.() ?? {} ) ) walk( attribute, depth + 1 );

	};

	walk( item, 0 );
	return out;

}

const profilePoints = ( profile: EntityInstance ): Vec3[] => itemPoints( profile );

/** The width, height and depth of the Body of a camera, in file units. */
function cameraSize( element: EntityInstance ): { width: number, height: number, depth: number } | null {

	const shape = element.get( 'Representation' ) as EntityInstance | null;
	const body = list( shape?.get( 'Representations' ) ).find( ( rep ) => rep.get( 'RepresentationIdentifier' ) === 'Body' ) ?? list( shape?.get( 'Representations' ) )[ 0 ];
	const points = list( body?.get( 'Items' ) ).flatMap( itemPoints );
	if ( ! points.length ) return null;
	const min = [ 0, 1, 2 ].map( ( k ) => Math.min( ...points.map( ( p ) => p[ k ]! ) ) );
	const max = [ 0, 1, 2 ].map( ( k ) => Math.max( ...points.map( ( p ) => p[ k ]! ) ) );
	return { width: max[ 0 ]! - min[ 0 ]!, height: max[ 1 ]! - min[ 1 ]!, depth: Math.max( - min[ 2 ]!, max[ 2 ]! - min[ 2 ]! ) };

}

// DRAWINGS

const isDrawing = ( element: EntityInstance ): boolean => element.isA( 'IfcAnnotation' ) && element.get( 'ObjectType' ) === 'DRAWING';

const drawingOf = ( file: File, id: string ): EntityInstance => {

	const element = byGuid( file, id );
	if ( ! isDrawing( element ) ) throw bonsaiError( 'NOT_FOUND', `${ id } is not a drawing` );
	return element;

};

/** The DRAWING group of a drawing or of an annotation. */
function groupOf( element: EntityInstance ): EntityInstance | null {

	for ( const rel of element.inverse( 'HasAssignments' ) ) {

		if ( ! rel.isA( 'IfcRelAssignsToGroup' ) ) continue;
		const group = rel.get( 'RelatingGroup' ) as EntityInstance;
		if ( group.get( 'ObjectType' ) === 'DRAWING' ) return group;

	}

	return null;

}

const groupMembers = ( group: EntityInstance | null ): EntityInstance[] => group ? group.inverse( 'IsGroupedBy' ).flatMap( ( rel ) => list( rel.get( 'RelatedObjects' ) ) ) : [];

/** The document reference of a drawing: the one of IfcRelAssociatesDocument. */
function referenceOf( element: EntityInstance ): EntityInstance | null {

	for ( const rel of element.inverse( 'HasAssociations' ) ) {

		if ( ! rel.isA( 'IfcRelAssociatesDocument' ) ) continue;
		const document = rel.get( 'RelatingDocument' ) as EntityInstance;
		if ( document.isA( 'IfcDocumentReference' ) ) return document;

	}

	return null;

}

const informationOf = ( file: File, reference: EntityInstance | null ): EntityInstance | null => {

	if ( ! reference ) return null;
	// IFC2X3 has no ReferencedDocument: the information lists its references
	const direct = isIfc2x3( file ) ? null : reference.get( 'ReferencedDocument' ) as EntityInstance | null | undefined;
	if ( direct ) return direct;
	return file.byType( 'IfcDocumentInformation' ).find( ( info ) => list( info.get( isIfc2x3( file ) ? 'DocumentReferences' : 'HasDocumentReferences' ) ).some( ( item ) => item.id() === reference.id() ) ) ?? null;

};

const parseScale = ( value: unknown ): number => {

	const match = /^\s*(\d+(?:\.\d+)?)\s*[/:]\s*(\d+(?:\.\d+)?)\s*$/.exec( String( value ?? '' ) );
	return match ? Number( match[ 2 ] ) / Number( match[ 1 ] ) : 100;

};

const TARGET_VIEWS: TargetView[] = [ 'PLAN_VIEW', 'SECTION_VIEW', 'ELEVATION_VIEW' ];
const MARKER_KINDS: MarkerKind[] = [ 'SECTION', 'ELEVATION', 'DETAIL', 'STOREY', 'SPLIT' ];

/** EPset_Drawing.ShowMarkers: the marker kinds, or NONE. No value shows all. */
const readMarkers = ( value: unknown ): MarkerKind[] => typeof value === 'string' ? MARKER_KINDS.filter( ( kind ) => value.split( ',' ).map( ( part ) => part.trim() ).includes( kind ) ) : [ ...MARKER_KINDS ];
const writeMarkers = ( kinds: MarkerKind[] ): string | null => MARKER_KINDS.every( ( kind ) => kinds.includes( kind ) ) ? null : kinds.length ? MARKER_KINDS.filter( ( kind ) => kinds.includes( kind ) ).join( ',' ) : 'NONE';

const STYLES: ReferenceStyle[] = [ 'LINES', 'FILLED', 'HALFTONE' ];

/** EPset_Drawing.References: a JSON list of the other models that a drawing shows. */
function readReferences( value: unknown ): DrawingReference[] {

	try {

		const items = typeof value === 'string' ? JSON.parse( value ) as unknown : [];
		return Array.isArray( items ) ? items.filter( ( item ) => item && typeof item.model === 'string' ).map( ( item ) => ( {
			model: String( item.model ),
			style: STYLES.includes( item.style ) ? item.style : 'LINES',
			over: item.over === true,
			visible: item.visible !== false,
		} ) ) : [];

	} catch {

		return [];

	}

}

/** Reads one drawing. */
export function readDrawing( file: File, id: string ): Drawing {

	const element = drawingOf( file, id );
	const pset = ( getPset( element, 'EPset_Drawing' ) ?? {} ) as Record<string, unknown>;
	const k = metres( file );
	const frame = placementFrame( element.get( 'ObjectPlacement' ) as EntityInstance | null );
	const size = cameraSize( element ) ?? { width: 0, height: 0, depth: 0 };
	const view = String( pset.TargetView ?? 'PLAN_VIEW' );
	return {
		id,
		name: str( element.get( 'Name' ) ) ?? '',
		targetView: ( TARGET_VIEWS as string[] ).includes( view ) ? view as TargetView : view === 'REFLECTED_PLAN_VIEW' ? 'PLAN_VIEW' : 'SECTION_VIEW',
		scale: parseScale( pset.Scale ),
		camera: {
			origin: scaleV( frame.origin, k ),
			xAxis: frame.x,
			zAxis: frame.z,
			width: size.width * k,
			height: size.height * k,
			depth: size.depth * k,
		},
		include: str( pset.Include ),
		exclude: str( pset.Exclude ),
		location: str( referenceOf( element )?.get( 'Location' ) ),
		annotations: groupMembers( groupOf( element ) ).filter( ( item ) => item !== element && item.isA( 'IfcAnnotation' ) && ! isDrawing( item ) ).map( ( item ) => String( item.get( 'GlobalId' ) ) ),
		markers: readMarkers( pset.ShowMarkers ),
		splitOf: str( pset.SplitOf ),
		references: readReferences( pset.References ),
	};

}

/** The drawings of a file, in the order of the file. */
export function listDrawings( file: File ): Drawing[] {

	return file.byType( 'IfcAnnotation' ).filter( isDrawing ).map( ( element ) => readDrawing( file, String( element.get( 'GlobalId' ) ) ) );

}

const looksDown = ( camera: DrawingCamera ): boolean => norm( camera.zAxis )[ 2 ] > 0.99;

const pset = ( file: File, element: EntityInstance ): EntityInstance => {

	const existing = element.inverse( 'IsDefinedBy' ).map( ( rel ) => rel.get( 'RelatingPropertyDefinition' ) as EntityInstance ).find( ( def ) => def?.isA( 'IfcPropertySet' ) && def.get( 'Name' ) === 'EPset_Drawing' );
	return existing ?? addPset( file, element, 'EPset_Drawing' );

};

function ensureParentGroup( file: File ): EntityInstance {

	const found = file.byType( 'IfcGroup' ).find( ( group ) => group.get( 'Name' ) === 'DRAWINGS' && group.get( 'ObjectType' ) === 'DRAWINGS' );
	if ( found ) return found;
	const group = addGroup( file );
	editGroup( file, group, { Name: 'DRAWINGS', ObjectType: 'DRAWINGS' } );
	return group;

}

function ensureParentDocument( file: File ): EntityInstance {

	const found = file.byType( 'IfcDocumentInformation' ).find( ( doc ) => doc.get( 'Name' ) === 'DRAWINGS' && doc.get( 'Scope' ) === 'DRAWINGS' );
	if ( found ) return found;
	const document = addInformation( file );
	editInformation( file, document, { [ docId( file ) ]: 'DRAWINGS', Name: 'DRAWINGS', Scope: 'DRAWINGS' } );
	return document;

}

const uniqueName = ( file: File, name: string ): string => {

	const used = new Set( file.byType( 'IfcAnnotation' ).filter( isDrawing ).map( ( item ) => item.get( 'Name' ) ) );
	if ( ! used.has( name ) ) return name;
	let n = 2;
	while ( used.has( `${ name } ${ n }` ) ) n ++;
	return `${ name } ${ n }`;

};

/** Adds a drawing with its group, its EPset_Drawing and its document. Returns its GlobalId. */
export function addDrawing( file: File, spec: DrawingSpec ): string {

	const targetView = spec.targetView ?? ( looksDown( spec.camera ) ? 'PLAN_VIEW' : 'SECTION_VIEW' );
	const name = uniqueName( file, spec.name ?? ( targetView === 'PLAN_VIEW' ? 'PLAN' : targetView === 'ELEVATION_VIEW' ? 'ELEVATION' : 'SECTION' ) );
	const scale = spec.scale ?? 100;
	const element = createEntity( file, { ifcClass: 'IfcAnnotation', name } );
	element.set( 'ObjectType', 'DRAWING' );
	if ( element.getInfo().PredefinedType !== undefined ) element.set( 'PredefinedType', 'USERDEFINED' );
	element.set( 'ObjectPlacement', cameraPlacement( file, spec.camera ) );
	element.set( 'Representation', cameraBody( file, spec.camera ) );

	editPset( file, pset( file, element ), { properties: {
		TargetView: targetView,
		Scale: `1/${ scale }`,
		HumanScale: `1:${ scale }`,
		HasUnderlay: false,
		HasLinework: true,
		HasAnnotation: true,
		GlobalReferencing: true,
		...BONSAI_RESOURCES,
		...( spec.include ? { Include: spec.include } : {} ),
		...( spec.exclude ? { Exclude: spec.exclude } : {} ),
	} } );

	const group = addGroup( file );
	editGroup( file, group, { Name: name, ObjectType: 'DRAWING' } );
	assignGroup( file, [ element ], group );
	assignGroup( file, [ group ], ensureParentGroup( file ) );

	const information = addInformation( file, { parent: ensureParentDocument( file ) } );
	editInformation( file, information, { [ docId( file ) ]: 'X', Name: name, Scope: 'DRAWING' } );
	const reference = addReference( file, information );
	editReference( file, reference, { Location: drawingPath( name ) } );
	assignDocument( file, [ element ], reference );
	return String( element.get( 'GlobalId' ) );

}

/**
 * Splits a drawing that is too large for its paper into parts: one drawing
 * for each camera (splitCameras() gives them), with the scale, the view, the filters
 * and the markers of the whole drawing. EPset_Drawing.SplitOf of each part
 * has the GlobalId of the whole drawing: the whole drawing shows the box of
 * each part, each part shows match lines to its neighbours and the
 * annotations of the whole drawing. A part with no element gets no
 * drawing. Returns the GlobalIds of the parts, in rows from the top left;
 * none when the drawing fits.
 */
export async function splitDrawing( file: File, id: string, all: DrawingCamera[] ): Promise<string[]> {

	const whole = readDrawing( file, id );
	if ( all.length < 2 ) return [];
	// a part that sees no element of the drawing gets no drawing
	const elements = drawableElements( file );
	const cameras: DrawingCamera[] = [];
	for ( const camera of all ) if ( ( await elementsInCamera( file, camera, elements ) ).length ) cameras.push( camera );
	return cameras.map( ( camera, index ) => {

		const part = addDrawing( file, { camera, name: `${ whole.name } - Part ${ index + 1 }`, targetView: whole.targetView, scale: whole.scale, include: whole.include, exclude: whole.exclude } );
		editPset( file, pset( file, drawingOf( file, part ) ), { properties: { SplitOf: id, ...( whole.markers.length < MARKER_KINDS.length ? { ShowMarkers: writeMarkers( whole.markers ) } : {} ) } } );
		// a part shows the other models of the whole drawing
		if ( whole.references.length ) editDrawing( file, part, { references: whole.references } );
		return part;

	} );

}

/** The annotations of a drawing, on the plane of another camera: a part shows the annotations of its whole drawing. */
export function annotationsFor( file: File, drawingId: string, camera: DrawingCamera ): DrawingAnnotation[] {

	return readDrawing( file, drawingId ).annotations.map( ( id ) => readAnnotation( file, byGuid( file, id ), camera ) );

}

/** Changes the name, the view, the scale, the camera or the filters of a drawing. */
export function editDrawing( file: File, id: string, changes: DrawingChanges ): void {

	const element = drawingOf( file, id );
	const properties: Record<string, unknown> = {};
	if ( changes.targetView ) properties.TargetView = changes.targetView;
	if ( changes.scale ) Object.assign( properties, { Scale: `1/${ changes.scale }`, HumanScale: `1:${ changes.scale }` } );
	if ( changes.include !== undefined ) properties.Include = changes.include || null;
	if ( changes.exclude !== undefined ) properties.Exclude = changes.exclude || null;
	if ( changes.markers ) properties.ShowMarkers = writeMarkers( changes.markers );
	if ( changes.references ) properties.References = changes.references.length ? JSON.stringify( changes.references.map( ( { model, style, over, visible } ) => ( { model, style, over, visible } ) ) ) : null;
	if ( Object.keys( properties ).length ) editPset( file, pset( file, element ), { properties } );

	if ( changes.camera ) {

		replaceShape( file, element, cameraPlacement( file, changes.camera ), cameraBody( file, changes.camera ) );

	}

	if ( changes.name && changes.name !== element.get( 'Name' ) ) {

		const name = uniqueName( file, changes.name );
		const reference = referenceOf( element );
		const before = str( reference?.get( 'Location' ) );
		element.set( 'Name', name );
		const group = groupOf( element );
		if ( group ) editGroup( file, group, { Name: name } );
		const information = informationOf( file, reference );
		if ( information ) editInformation( file, information, { Name: name } );
		if ( reference ) {

			editReference( file, reference, { Location: drawingPath( name ) } );
			// the sheets find a drawing by the Location of its reference
			for ( const other of file.byType( 'IfcDocumentReference' ) ) if ( other !== reference && before && other.get( 'Location' ) === before ) editReference( file, other, { Location: drawingPath( name ) } );

		}

	}

}

/** Removes a drawing: its annotations, its group, its document, and its place on each sheet. */
export function removeDrawing( file: File, id: string ): void {

	const element = drawingOf( file, id );
	const group = groupOf( element );
	const reference = referenceOf( element );
	const location = str( reference?.get( 'Location' ) );
	for ( const member of groupMembers( group ) ) if ( member !== element && member.isA( 'IfcAnnotation' ) ) removeProduct( file, member );
	if ( group ) removeGroup( file, group );
	const information = informationOf( file, reference );
	if ( information ) removeInformation( file, information );
	else if ( reference ) removeReference( file, reference );
	if ( location ) for ( const other of file.byType( 'IfcDocumentReference' ) ) if ( other.get( 'Location' ) === location ) removeReference( file, other );
	removeProduct( file, element );

}

// THE MODEL BOX

/** A box in world axes, in metres. */
export interface WorldBox { min: Vec3, max: Vec3 }

// SLOW SHAPES: an IfcAdvancedBrep goes through OpenCASCADE only (manifold and CGAL give nothing),
// which takes seconds for each one, and the iterator does not reuse it for the instances of a
// mapped representation. Its box comes from its points; a drawing can leave it out.

const SLOW_ITEMS = [ 'IfcAdvancedBrep' ];

/** A representation: whether it has a slow item, and the box of the points of its slow items, in its own axes and file units. */
interface ShapeInfo { slow: boolean, box: WorldBox | null }
const SHAPES = new WeakMap<File, Map<number, ShapeInfo>>();

const grow = ( box: WorldBox | null, p: Vec3 ): WorldBox => {

	const out = box ?? { min: [ Infinity, Infinity, Infinity ] as Vec3, max: [ - Infinity, - Infinity, - Infinity ] as Vec3 };
	for ( let k = 0; k < 3; k ++ ) {

		out.min[ k ] = Math.min( out.min[ k ]!, p[ k ]! );
		out.max[ k ] = Math.max( out.max[ k ]!, p[ k ]! );

	}

	return out;

};

const corners8 = ( box: WorldBox ): Vec3[] => [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( i ): Vec3 => [ i & 1 ? box.max[ 0 ] : box.min[ 0 ], i & 2 ? box.max[ 1 ] : box.min[ 1 ], i & 4 ? box.max[ 2 ] : box.min[ 2 ] ] );
const inFrame = ( frame: Frame, p: Vec3 ): Vec3 => add( frame.origin, add( add( scaleV( frame.x, p[ 0 ] ), scaleV( frame.y, p[ 1 ] ) ), scaleV( frame.z, p[ 2 ] ) ) );

/** The frame of an IfcCartesianTransformationOperator3D, with its scale on the axes. */
function operatorFrame( operator: EntityInstance | null ): Frame {

	if ( ! operator ) return IDENTITY;
	const scale = Number( operator.get( 'Scale' ) ?? 1 ) || 1;
	const x = ratios( operator.get( 'Axis1' ), [ 1, 0, 0 ] ), z = ratios( operator.get( 'Axis3' ), [ 0, 0, 1 ] );
	const y = ratios( operator.get( 'Axis2' ), cross( z, x ) );
	return { origin: coords( operator.get( 'LocalOrigin' ) as EntityInstance ), x: scaleV( x, scale ), y: scaleV( y, scale ), z: scaleV( z, scale ) };

}

function shapeInfo( file: File, representation: EntityInstance ): ShapeInfo {

	let cache = SHAPES.get( file );
	if ( ! cache ) SHAPES.set( file, cache = new Map() );
	const known = cache.get( representation.id() );
	if ( known ) return known;
	const info: ShapeInfo = { slow: false, box: null };
	for ( const item of list( representation.get( 'Items' ) ) ) {

		if ( item.isA( 'IfcMappedItem' ) ) {

			const source = item.get( 'MappingSource' ) as EntityInstance;
			const inner = shapeInfo( file, source.get( 'MappedRepresentation' ) as EntityInstance );
			if ( ! inner.slow ) continue;
			info.slow = true;
			// the points of the source, from its mapping origin to the target of the item
			const origin = axisFrame( source.get( 'MappingOrigin' ) as EntityInstance );
			const target = operatorFrame( item.get( 'MappingTarget' ) as EntityInstance | null );
			for ( const p of inner.box ? corners8( inner.box ) : [] ) {

				const d = sub( p, origin.origin );
				info.box = grow( info.box, inFrame( target, [ dot( d, origin.x ), dot( d, origin.y ), dot( d, origin.z ) ] ) );

			}

		} else if ( SLOW_ITEMS.some( ( name ) => item.isA( name ) ) ) {

			info.slow = true;
			for ( const entity of file.traverse( item, - 1 ) ) if ( entity.isA( 'IfcCartesianPoint' ) ) info.box = grow( info.box, coords( entity ) );

		}

	}

	cache.set( representation.id(), info );
	return info;

}

/** The body representations of an element. */
const bodies = ( element: EntityInstance ): EntityInstance[] => list( ( element.get( 'Representation' ) as EntityInstance | null )?.get( 'Representations' ) )
	.filter( ( rep ) => rep.get( 'RepresentationIdentifier' ) === 'Body' || ( rep.get( 'ContextOfItems' ) as EntityInstance | null )?.get( 'ContextIdentifier' ) === 'Body' );

/**
 * Whether the body of an element has a slow shape: an IfcAdvancedBrep, also
 * through a mapped representation. OpenCASCADE takes seconds for each one.
 */
export function isSlowShape( file: File, element: EntityInstance ): boolean {

	return bodies( element ).some( ( rep ) => shapeInfo( file, rep ).slow );

}

/** The world box of an element with a slow shape, in metres, from the points of its shape: no triangulation. */
function slowBox( file: File, element: EntityInstance ): WorldBox | null {

	const frame = placementFrame( element.get( 'ObjectPlacement' ) as EntityInstance | null );
	const k = metres( file );
	let box: WorldBox | null = null;
	for ( const rep of bodies( element ) ) {

		const local = shapeInfo( file, rep ).box;
		if ( local ) for ( const p of corners8( local ) ) box = grow( box, scaleV( inFrame( frame, p ), k ) );

	}

	return box;

}

/** the box of each element of a file, by its step id: each element is triangulated once */
const BOXES = new WeakMap<File, Map<number, WorldBox | null>>();

/**
 * The world box of each element of a list, by step id. The first call for an
 * element triangulates it, with manifold and OpenCASCADE where manifold
 * fails, as the 3D view does; the next calls take the box from the cache of
 * the file. An element with no geometry has null.
 */
export async function elementBoxes( file: File, ids: number[] ): Promise<Map<number, WorldBox | null>> {

	let cache = BOXES.get( file );
	if ( ! cache ) BOXES.set( file, cache = new Map() );
	// a slow shape has the box of its points: it is not triangulated
	const missing: number[] = [];
	for ( const id of ids ) {

		if ( cache.has( id ) ) continue;
		const element = file.byId( id );
		if ( isSlowShape( file, element ) ) cache.set( id, slowBox( file, element ) );
		else missing.push( id );

	}

	if ( missing.length ) {

		const runtime = await ifcRuntime();
		await ensurePlugin( runtime, 'kernel', 'manifold' );
		await ensurePlugin( runtime, 'kernel', 'opencascade' );
		const settings = new Settings();
		settings.set( 'use-world-coords', true );
		const iterator = new Iterator( settings, file, { geometryLibrary: 'hybrid-manifold-opencascade', include: missing } );
		try {

			if ( iterator.initialize() ) do {

				const shape = iterator.get();
				const id = shape?.id();
				const verts = shape?.asTriangulationElement()?.geometry().verts() ?? [];
				if ( id === undefined || verts.length < 3 ) continue;
				const box = cache.get( id ) ?? { min: [ Infinity, Infinity, Infinity ] as Vec3, max: [ - Infinity, - Infinity, - Infinity ] as Vec3 };
				for ( let i = 0; i + 2 < verts.length; i += 3 ) {

					for ( let k = 0; k < 3; k ++ ) {

						const value = verts[ i + k ]!;
						if ( value < box.min[ k ]! ) box.min[ k ] = value;
						if ( value > box.max[ k ]! ) box.max[ k ] = value;

					}

				}

				cache.set( id, box );

			} while ( iterator.next() );

		} finally {

			iterator.dispose();
			settings.destroy();

		}

		for ( const id of missing ) if ( ! cache.has( id ) ) cache.set( id, null );

	}

	return new Map( ids.map( ( id ) => [ id, cache.get( id ) ?? null ] ) );

}

/** Forgets the boxes of some elements of a file, after an edit of their shape, or of all of them. */
export function forgetBoxes( file: File, ids?: number[] ): void {

	if ( ! ids ) BOXES.delete( file );
	else for ( const id of ids ) BOXES.get( file )?.delete( id );

}

const cameraY = ( camera: DrawingCamera ): Vec3 => {

	const { xAxis: x, zAxis: z } = camera;
	return [ z[ 1 ] * x[ 2 ] - z[ 2 ] * x[ 1 ], z[ 2 ] * x[ 0 ] - z[ 0 ] * x[ 2 ], z[ 0 ] * x[ 1 ] - z[ 1 ] * x[ 0 ] ];

};

/** The range of a box along an axis of a camera, from the origin of the camera. */
const rangeOf = ( box: WorldBox, origin: Vec3, axis: Vec3 ): [ number, number ] => {

	let min = Infinity, max = - Infinity;
	for ( let i = 0; i < 8; i ++ ) {

		const p: Vec3 = [ i & 1 ? box.max[ 0 ] : box.min[ 0 ], i & 2 ? box.max[ 1 ] : box.min[ 1 ], i & 4 ? box.max[ 2 ] : box.min[ 2 ] ];
		const value = axis[ 0 ] * ( p[ 0 ] - origin[ 0 ] ) + axis[ 1 ] * ( p[ 1 ] - origin[ 1 ] ) + axis[ 2 ] * ( p[ 2 ] - origin[ 2 ] );
		if ( value < min ) min = value;
		if ( value > max ) max = value;

	}

	return [ min, max ];

};

/**
 * The elements of a list whose box meets the box that a camera sees: x and y
 * in its frame, z from its plane down to its depth. The serializer then cuts
 * and projects only these: on a large model a plan of one storey takes a
 * small part of the elements. An element with no box stays in the list.
 */
export async function elementsInCamera( file: File, camera: DrawingCamera, elements: EntityInstance[], tolerance = 0.01 ): Promise<EntityInstance[]> {

	const { origin, xAxis, zAxis, width, height, depth } = camera;
	const ranges: Array<[ Vec3, number, number ]> = [[ xAxis, - width / 2, width / 2 ], [ cameraY( camera ), - height / 2, height / 2 ], [ zAxis, - depth, 0 ]];
	const boxes = await elementBoxes( file, elements.map( ( element ) => element.id() ) );
	return elements.filter( ( element ) => {

		const box = boxes.get( element.id() );
		if ( ! box ) return true;
		return ranges.every( ( [ axis, low, high ] ) => {

			const [ min, max ] = rangeOf( box, origin, axis );
			return max >= low - tolerance && min <= high + tolerance;

		} );

	} );

}

/**
 * A camera with the same plane, axes and depth, that covers the elements it
 * sees between its plane and its depth, with a margin in metres. A plan
 * turned to the grid of the building then takes less paper. A camera that
 * sees no element stays as it is.
 */
export async function fitCamera( file: File, camera: DrawingCamera, margin = 1 ): Promise<DrawingCamera> {

	const y = cameraY( camera );
	const elements = drawableElements( file );
	const boxes = await elementBoxes( file, elements.map( ( element ) => element.id() ) );
	let x0 = Infinity, x1 = - Infinity, y0 = Infinity, y1 = - Infinity;
	for ( const box of boxes.values() ) {

		if ( ! box ) continue;
		const [ z0, z1 ] = rangeOf( box, camera.origin, camera.zAxis );
		if ( z1 < - camera.depth || z0 > 0 ) continue;
		const [ a0, a1 ] = rangeOf( box, camera.origin, camera.xAxis );
		const [ b0, b1 ] = rangeOf( box, camera.origin, y );
		x0 = Math.min( x0, a0 );
		x1 = Math.max( x1, a1 );
		y0 = Math.min( y0, b0 );
		y1 = Math.max( y1, b1 );

	}

	if ( ! Number.isFinite( x0 ) ) return camera;
	const cx = ( x0 + x1 ) / 2, cy = ( y0 + y1 ) / 2;
	return {
		...camera,
		origin: [ 0, 1, 2 ].map( ( k ) => camera.origin[ k ]! + camera.xAxis[ k ]! * cx + y[ k ]! * cy ) as Vec3,
		width: x1 - x0 + 2 * margin,
		height: y1 - y0 + 2 * margin,
	};

}

/**
 * The main direction of the elements in plan: the angle in degrees, from 0
 * to 90, from world X to the grid of the building. Each horizontal axis of
 * the placement of each element votes; the angle with the most votes wins.
 */
export function mainAngle( file: File ): number {

	const votes = new Float64Array( 360 ); // quarter degrees
	for ( const element of drawableElements( file ) ) {

		const frame = placementFrame( element.get( 'ObjectPlacement' ) as EntityInstance | null );
		for ( const axis of [ frame.x, frame.z ] ) {

			if ( Math.hypot( axis[ 0 ], axis[ 1 ] ) < 0.7 ) continue;
			const angle = ( ( Math.atan2( axis[ 1 ], axis[ 0 ] ) * 180 / Math.PI ) % 90 + 90 ) % 90;
			const bin = Math.round( angle * 4 ) % 360;
			votes[ bin ] = votes[ bin ]! + 1;

		}

	}

	// the votes of each angle with its neighbours: a grid a little off from round angles still wins
	let best = 0, most = - 1;
	for ( let i = 0; i < 360; i ++ ) {

		const sum = votes[ ( i + 359 ) % 360 ]! + votes[ i ]! + votes[ ( i + 1 ) % 360 ]!;
		if ( sum > most ) {

			most = sum;
			best = i;

		}

	}

	return most > 0 ? best / 4 : 0;

}

/**
 * The bounding box of the elements of a file, in metres, in world axes. It
 * triangulates each element once: elementBoxes() keeps the box of each one.
 */
export async function modelBounds( file: File, elements?: string[] ): Promise<{ min: Vec3, max: Vec3 } | null> {

	const ids = elements ? elements.map( ( guid ) => byGuid( file, guid ).id() ) : drawableElements( file ).map( ( element ) => element.id() );
	if ( ! ids.length ) return null;
	const min: Vec3 = [ Infinity, Infinity, Infinity ];
	const max: Vec3 = [ - Infinity, - Infinity, - Infinity ];
	for ( const box of ( await elementBoxes( file, ids ) ).values() ) {

		if ( ! box ) continue;
		for ( let k = 0; k < 3; k ++ ) {

			min[ k ] = Math.min( min[ k ]!, box.min[ k ]! );
			max[ k ] = Math.max( max[ k ]!, box.max[ k ]! );

		}

	}

	return Number.isFinite( min[ 0 ] ) ? { min, max } : null;

}

/** The Pset templates of each schema, as util/pset names them. */
const TEMPLATES: Record<string, string> = { IFC2X3: 'Pset_IFC2X3.ifc', IFC4: 'Pset_IFC4_ADD2.ifc', IFC4X3: 'Pset_IFC4X3.ifc' };
/** the schema that each template file is written in: the templates of IFC2X3 are an IFC4X3 file */
const TEMPLATE_SCHEMAS: Record<string, string> = { 'Pset_IFC2X3.ifc': 'ifc4x3_add2', 'Pset_IFC4_ADD2.ifc': 'ifc4', 'Pset_IFC4X3.ifc': 'ifc4x3_add2' };

/**
 * Makes the Pset templates of the schema of a file readable, before an edit
 * of EPset_Drawing: api/pset reads them by path, and a browser has no file
 * system. Node reads them from the package.
 */
export async function loadPsetTemplates( file: File ): Promise<void> {

	const schema = file.schema().toUpperCase();
	const name = TEMPLATES[ schema.startsWith( 'IFC4X3' ) ? 'IFC4X3' : schema ] ?? TEMPLATES.IFC4!;
	// api/pset opens the template file: its schema must be loaded, also when it is not the schema of the model
	await loadSchema( TEMPLATE_SCHEMAS[ name ]! );
	// Node reads the file; a page that has it registered already is done
	if ( ( globalThis as { process?: { getBuiltinModule?: unknown } } ).process?.getBuiltinModule ) return;
	try {

		readResource( name );
		return;

	} catch {

		// the templates are in the package, beside util/pset.js

	}

	const url = new URL( `./schema/${ name }`, import.meta.resolve( '@aeco-dev/ifcopenshell/util/pset' ) );
	const response = await fetch( url );
	if ( ! response.ok ) throw bonsaiError( 'FAILED', `the Pset templates ${ url } did not load (${ response.status })` );
	registerResource( name, new Uint8Array( await response.arrayBuffer() ) );

}

const SKIPPED = [ 'IfcOpeningElement', 'IfcSpace', 'IfcAnnotation', 'IfcVirtualElement', 'IfcGrid' ];

/** The elements that a drawing can show: products with a shape, but openings, spaces, annotations and grids. */
export function drawableElements( file: File ): EntityInstance[] {

	return file.byType( 'IfcProduct' ).filter( ( element ) => element.get( 'Representation' ) && ! SKIPPED.some( ( name ) => element.isA( name ) ) );

}

// ANNOTATIONS

const KINDS: AnnotationKind[] = [ 'TEXT', 'TEXT_LEADER', 'DIMENSION', 'ANGLE', 'SECTION_LEVEL', 'FILL_AREA', 'LINEWORK', 'REVISION_CLOUD', 'SYMBOL' ];
/** the kinds with a text: a TEXT or a SYMBOL has one point, the text and nothing else */
const HAS_TEXT: AnnotationKind[] = [ 'TEXT', 'TEXT_LEADER', 'SYMBOL' ];
const ONE_POINT: AnnotationKind[] = [ 'TEXT', 'SYMBOL' ];
/** the least number of points of each kind */
const LEAST: Partial<Record<AnnotationKind, number>> = { TEXT: 1, SYMBOL: 1, ANGLE: 3, FILL_AREA: 3 };

const annotationOf = ( file: File, id: string ): EntityInstance => {

	const element = byGuid( file, id );
	if ( ! element.isA( 'IfcAnnotation' ) || isDrawing( element ) ) throw bonsaiError( 'NOT_FOUND', `${ id } is not an annotation` );
	return element;

};

/** The representation of an annotation, in file units, in the axes of the camera. */
function annotationShape( file: File, drawing: Drawing, spec: { kind: AnnotationKind, points: DrawingPoint[], text: string | null } ): EntityInstance {

	const k = 1 / metres( file );
	const points = spec.points.map( ( p ) => point3( file, [ p.x * k, p.y * k, 0 ] ) );
	const items: EntityInstance[] = [];
	const curve = (): EntityInstance => file.create( 'IfcPolyline', { Points: points } );
	const text = ( at: DrawingPoint ): EntityInstance => file.create( 'IfcTextLiteralWithExtent', {
		Literal: spec.text ?? '',
		Placement: file.create( 'IfcAxis2Placement3D', { Location: point3( file, [ at.x * k, at.y * k, 0 ] ) } ),
		Path: 'RIGHT',
		Extent: file.create( 'IfcPlanarExtent', { SizeInX: 0, SizeInY: 0 } ),
		BoxAlignment: 'bottom-left',
	} );
	if ( ONE_POINT.includes( spec.kind ) ) items.push( text( spec.points[ 0 ] ?? { x: 0, y: 0 } ) );
	else if ( spec.kind === 'TEXT_LEADER' ) items.push( file.create( 'IfcGeometricCurveSet', { Elements: [ curve() ] } ), text( spec.points.at( - 1 ) ?? { x: 0, y: 0 } ) );
	else items.push( curve() );
	const representation = file.create( 'IfcShapeRepresentation', {
		ContextOfItems: annotationContext( file, drawing.targetView ),
		RepresentationIdentifier: 'Annotation',
		RepresentationType: HAS_TEXT.includes( spec.kind ) ? 'Annotation2D' : 'Curve3D',
		Items: items,
	} );
	return file.create( 'IfcProductDefinitionShape', { Representations: [ representation ] } );

}

/** The points and the text of an annotation's representation, on the plane of its drawing, in metres. */
function readShape( file: File, element: EntityInstance, camera: DrawingCamera ): { points: DrawingPoint[], text: string | null } {

	const k = metres( file );
	const frame = placementFrame( element.get( 'ObjectPlacement' ) as EntityInstance | null );
	const y = cross( norm( camera.zAxis ), norm( camera.xAxis ) );
	const toDrawing = ( local: Vec3 ): DrawingPoint => {

		const world = scaleV( add( frame.origin, add( add( scaleV( frame.x, local[ 0 ] ), scaleV( frame.y, local[ 1 ] ) ), scaleV( frame.z, local[ 2 ] ) ) ), k );
		const d: Vec3 = [ world[ 0 ] - camera.origin[ 0 ], world[ 1 ] - camera.origin[ 1 ], world[ 2 ] - camera.origin[ 2 ] ];
		return { x: dot( d, norm( camera.xAxis ) ), y: dot( d, y ) };

	};

	const points: DrawingPoint[] = [];
	let text: string | null = null;
	const curvePoints = ( curve: EntityInstance ): void => {

		if ( curve.isA( 'IfcPolyline' ) ) for ( const p of list( curve.get( 'Points' ) ) ) points.push( toDrawing( coords( p ) ) );
		else if ( curve.isA( 'IfcIndexedPolyCurve' ) ) for ( const p of ( ( curve.get( 'Points' ) as EntityInstance ).get( 'CoordList' ) as number[][] ) ) points.push( toDrawing( [ p[ 0 ] ?? 0, p[ 1 ] ?? 0, p[ 2 ] ?? 0 ] ) );

	};

	const shape = element.get( 'Representation' ) as EntityInstance | null;
	for ( const rep of list( shape?.get( 'Representations' ) ) ) {

		for ( const item of list( rep.get( 'Items' ) ) ) {

			if ( item.isA( 'IfcGeometricCurveSet' ) ) for ( const curve of list( item.get( 'Elements' ) ) ) curvePoints( curve );
			else if ( item.isA( 'IfcTextLiteral' ) ) {

				text = String( item.get( 'Literal' ) ?? '' );
				const at = axisFrame( item.get( 'Placement' ) as EntityInstance ).origin;
				if ( ! points.length || ! rep.get( 'Items' ) || list( rep.get( 'Items' ) ).length === 1 ) points.push( toDrawing( at ) );

			} else curvePoints( item );

		}

	}

	return { points, text };

}

function readAnnotation( file: File, element: EntityInstance, camera: DrawingCamera ): DrawingAnnotation {

	const type = String( element.get( 'ObjectType' ) ?? '' );
	const kind = ( KINDS as string[] ).includes( type ) ? type as AnnotationKind : 'LINEWORK';
	const { points, text } = readShape( file, element, camera );
	const product = element.inverse( 'HasAssignments' ).find( ( rel ) => rel.isA( 'IfcRelAssignsToProduct' ) )?.get( 'RelatingProduct' ) as EntityInstance | undefined;
	return { id: String( element.get( 'GlobalId' ) ), kind, points, text: HAS_TEXT.includes( kind ) ? text ?? '' : null, product: product ? String( product.get( 'GlobalId' ) ) : null };

}

/** The annotations of a drawing. */
export function listAnnotations( file: File, drawingId: string ): DrawingAnnotation[] {

	const drawing = readDrawing( file, drawingId );
	return drawing.annotations.map( ( id ) => readAnnotation( file, byGuid( file, id ), drawing.camera ) );

}

/** Adds an annotation to a drawing. Returns its GlobalId. */
export function addAnnotation( file: File, drawingId: string, spec: AnnotationSpec ): string {

	const drawing = readDrawing( file, drawingId );
	if ( ! KINDS.includes( spec.kind ) ) throw bonsaiError( 'INVALID_ARGUMENT', `no annotation kind ${ spec.kind }` );
	const least = LEAST[ spec.kind ] ?? 2;
	if ( spec.points.length < least ) throw bonsaiError( 'INVALID_ARGUMENT', `a ${ spec.kind } needs ${ least === 1 ? 'one point' : `${ least } points or more` }` );
	const element = createEntity( file, { ifcClass: 'IfcAnnotation', name: spec.kind } );
	element.set( 'ObjectType', spec.kind );
	if ( element.getInfo().PredefinedType !== undefined ) element.set( 'PredefinedType', 'USERDEFINED' );
	element.set( 'ObjectPlacement', cameraPlacement( file, drawing.camera ) );
	element.set( 'Representation', annotationShape( file, drawing, { kind: spec.kind, points: spec.points, text: spec.text ?? null } ) );
	const group = groupOf( drawingOf( file, drawingId ) );
	if ( group ) assignGroup( file, [ element ], group );
	if ( spec.product ) assignProduct( file, byGuid( file, spec.product ), element );
	return String( element.get( 'GlobalId' ) );

}

/** Changes the points, the text or the element of an annotation. */
export function editAnnotation( file: File, id: string, changes: Partial<Omit<AnnotationSpec, 'kind'>> ): void {

	const element = annotationOf( file, id );
	const group = groupOf( element );
	const drawingElement = groupMembers( group ).find( isDrawing );
	if ( ! drawingElement ) throw bonsaiError( 'NOT_FOUND', `${ id } is in no drawing` );
	const drawing = readDrawing( file, String( drawingElement.get( 'GlobalId' ) ) );
	const now = readAnnotation( file, element, drawing.camera );
	if ( changes.points || changes.text !== undefined ) {

		replaceShape( file, element, cameraPlacement( file, drawing.camera ), annotationShape( file, drawing, { kind: now.kind, points: changes.points ?? now.points, text: changes.text !== undefined ? changes.text : now.text } ) );

	}

	if ( changes.product !== undefined && changes.product !== now.product ) {

		for ( const rel of element.inverse( 'HasAssignments' ) ) if ( rel.isA( 'IfcRelAssignsToProduct' ) ) file.remove( rel );
		if ( changes.product ) assignProduct( file, byGuid( file, changes.product ), element );

	}

}

/** Removes an annotation. */
export function removeAnnotation( file: File, id: string ): void {

	removeProduct( file, annotationOf( file, id ) );

}

// SHEETS

const isSheet = ( info: EntityInstance ): boolean => info.get( 'Scope' ) === 'SHEET';

export const referencesOf = ( file: File, info: EntityInstance ): EntityInstance[] => {

	const direct = list( info.get( isIfc2x3( file ) ? 'DocumentReferences' : 'HasDocumentReferences' ) );
	if ( direct.length || isIfc2x3( file ) ) return direct;
	return file.byType( 'IfcDocumentReference' ).filter( ( reference ) => ( reference.get( 'ReferencedDocument' ) as EntityInstance | null )?.id() === info.id() );

};

export const sheetOf = ( file: File, id: string ): EntityInstance => {

	const found = file.byType( 'IfcDocumentInformation' ).find( ( info ) => isSheet( info ) && info.get( docId( file ) ) === id );
	if ( ! found ) throw bonsaiError( 'NOT_FOUND', `no sheet ${ id }` );
	return found;

};

function readSheet( file: File, info: EntityInstance ): Sheet {

	const references = referencesOf( file, info );
	const drawings = new Map( file.byType( 'IfcAnnotation' ).filter( isDrawing ).map( ( element ) => [ str( referenceOf( element )?.get( 'Location' ) ), String( element.get( 'GlobalId' ) ) ] ) );
	const schedules = new Map( file.byType( 'IfcDocumentInformation' ).filter( isSchedule ).map( ( info ) => [ scheduleLocation( file, info ), String( info.get( docId( file ) ) ) ] ) );
	const images = new Map( file.byType( 'IfcDocumentInformation' ).filter( isImage ).map( ( info ) => [ scheduleLocation( file, info ), String( info.get( docId( file ) ) ) ] ) );
	const placed = ( kind: string, ids: Map<string | null, string> ): string[] => references.filter( ( reference ) => refDescription( file, reference ) === kind )
		.sort( ( a, b ) => Number( a.get( refId( file ) ) ?? 0 ) - Number( b.get( refId( file ) ) ?? 0 ) )
		.map( ( reference ) => ids.get( str( reference.get( 'Location' ) ) ) )
		.filter( ( id ): id is string => Boolean( id ) );
	return {
		id: String( info.get( docId( file ) ) ?? '' ),
		name: str( info.get( 'Name' ) ) ?? '',
		drawings: placed( 'DRAWING', drawings ),
		schedules: placed( 'SCHEDULE', schedules ),
		images: placed( 'REFERENCE', images ),
		layout: str( references.find( ( reference ) => refDescription( file, reference ) === 'LAYOUT' )?.get( 'Location' ) ),
	};

}

/** The sheets of a file. */
export function listSheets( file: File ): Sheet[] {

	return file.byType( 'IfcDocumentInformation' ).filter( isSheet ).map( ( info ) => readSheet( file, info ) );

}

/** Adds a sheet: A01, A02… Returns its Identification. */
export function addSheet( file: File, { name = 'UNTITLED' }: { name?: string } = {} ): string {

	const used = new Set( file.byType( 'IfcDocumentInformation' ).filter( isSheet ).map( ( info ) => info.get( docId( file ) ) ) );
	let n = used.size + 1;
	while ( used.has( `A${ String( n ).padStart( 2, '0' ) }` ) ) n ++;
	const id = `A${ String( n ).padStart( 2, '0' ) }`;
	const sheet = addInformation( file );
	editInformation( file, sheet, { [ docId( file ) ]: id, Name: name, Scope: 'SHEET' } );
	const layout = addReference( file, sheet );
	editReference( file, layout, describe( file, { Location: layoutPath( id, name ), Description: 'LAYOUT' } ) );
	const titleblock = addReference( file, sheet );
	editReference( file, titleblock, describe( file, { Location: TITLEBLOCK_PATH, Description: 'TITLEBLOCK' } ) );
	return id;

}

/** Changes the name of a sheet, and the path of its layout. */
export function editSheet( file: File, id: string, { name }: { name: string } ): void {

	const sheet = sheetOf( file, id );
	editInformation( file, sheet, { Name: name } );
	const layout = referencesOf( file, sheet ).find( ( reference ) => refDescription( file, reference ) === 'LAYOUT' );
	if ( layout ) editReference( file, layout, { Location: layoutPath( id, name ) } );

}

/** Removes a sheet and its references. The drawings stay. */
export function removeSheet( file: File, id: string ): void {

	removeInformation( file, sheetOf( file, id ) );

}

/** Puts a drawing on a sheet: a DRAWING reference with the Location of the drawing's own reference. */
export function addDrawingToSheet( file: File, sheetId: string, drawingId: string ): void {

	const sheet = sheetOf( file, sheetId );
	const location = str( referenceOf( drawingOf( file, drawingId ) )?.get( 'Location' ) );
	if ( ! location ) throw bonsaiError( 'NOT_FOUND', `the drawing ${ drawingId } has no document` );
	placeOnSheet( file, sheet, location, 'DRAWING' );

}

/** A DRAWING, SCHEDULE or REFERENCE reference on a sheet, numbered after the others. */
function placeOnSheet( file: File, sheet: EntityInstance, location: string, kind: 'DRAWING' | 'SCHEDULE' | 'REFERENCE' ): void {

	const references = referencesOf( file, sheet );
	if ( references.some( ( reference ) => reference.get( 'Location' ) === location ) ) return;
	const count = references.filter( ( reference ) => [ 'DRAWING', 'SCHEDULE', 'REFERENCE' ].includes( refDescription( file, reference ) ?? '' ) ).length;
	const reference = addReference( file, sheet );
	editReference( file, reference, describe( file, { [ refId( file ) ]: String( count + 1 ), Location: location, Description: kind } ) );

}

/** Takes a drawing off a sheet. */
export function removeDrawingFromSheet( file: File, sheetId: string, drawingId: string ): void {

	const sheet = sheetOf( file, sheetId );
	const location = str( referenceOf( drawingOf( file, drawingId ) )?.get( 'Location' ) );
	for ( const reference of referencesOf( file, sheet ) ) if ( location && reference.get( 'Location' ) === location && refDescription( file, reference ) === 'DRAWING' ) removeReference( file, reference );

}

// SCHEDULES

const isSchedule = ( info: EntityInstance ): boolean => info.get( 'Scope' ) === 'SCHEDULE';
const schedulePath = ( name: string ): string => `schedules/${ fileName( name ) }.csv`;
const scheduleLocation = ( file: File, info: EntityInstance ): string | null => str( referencesOf( file, info )[ 0 ]?.get( 'Location' ) );

const scheduleOf = ( file: File, id: string ): EntityInstance => {

	const found = file.byType( 'IfcDocumentInformation' ).find( ( info ) => isSchedule( info ) && info.get( docId( file ) ) === id );
	if ( ! found ) throw bonsaiError( 'NOT_FOUND', `no schedule ${ id }` );
	return found;

};

function readSchedule( file: File, info: EntityInstance ): Schedule {

	let data: Partial<Schedule> = {};
	try {

		data = JSON.parse( String( info.get( 'Description' ) ?? '{}' ) ) as Partial<Schedule>;

	} catch {

		// a schedule of Bonsai: its Description is not ours
	}

	return {
		id: String( info.get( docId( file ) ) ?? '' ),
		name: str( info.get( 'Name' ) ) ?? '',
		ifcClass: typeof data.ifcClass === 'string' ? data.ifcClass : 'IfcProduct',
		columns: Array.isArray( data.columns ) ? data.columns.map( String ) : [ 'Name' ],
		group: data.group !== false,
	};

}

const describeSchedule = ( schedule: Pick<Schedule, 'ifcClass' | 'columns' | 'group'> ): string => JSON.stringify( { ifcClass: schedule.ifcClass, columns: schedule.columns, group: schedule.group } );

/** The schedules of a file. */
export function listSchedules( file: File ): Schedule[] {

	return file.byType( 'IfcDocumentInformation' ).filter( isSchedule ).map( ( info ) => readSchedule( file, info ) );

}

/** Reads one schedule. */
export function readScheduleOf( file: File, id: string ): Schedule {

	return readSchedule( file, scheduleOf( file, id ) );

}

function ensureSchedulesDocument( file: File ): EntityInstance {

	const found = file.byType( 'IfcDocumentInformation' ).find( ( doc ) => doc.get( 'Name' ) === 'SCHEDULES' && doc.get( 'Scope' ) === 'SCHEDULES' );
	if ( found ) return found;
	const document = addInformation( file );
	editInformation( file, document, { [ docId( file ) ]: 'SCHEDULES', Name: 'SCHEDULES', Scope: 'SCHEDULES' } );
	return document;

}

/** Adds a schedule: S01, S02… Returns its Identification. */
export function addSchedule( file: File, spec: ScheduleSpec ): string {

	if ( ! /^Ifc\w+$/.test( spec.ifcClass ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ spec.ifcClass } is not an IFC class` );
	const used = new Set( file.byType( 'IfcDocumentInformation' ).filter( isSchedule ).map( ( info ) => info.get( docId( file ) ) ) );
	let n = used.size + 1;
	while ( used.has( `S${ String( n ).padStart( 2, '0' ) }` ) ) n ++;
	const id = `S${ String( n ).padStart( 2, '0' ) }`;
	const name = spec.name ?? `${ spec.ifcClass.replace( /^Ifc/, '' ) } schedule`;
	const info = addInformation( file, { parent: ensureSchedulesDocument( file ) } );
	editInformation( file, info, { [ docId( file ) ]: id, Name: name, Scope: 'SCHEDULE', Description: describeSchedule( { ifcClass: spec.ifcClass, columns: spec.columns ?? [ 'Name', 'type' ], group: spec.group ?? true } ) } );
	const reference = addReference( file, info );
	editReference( file, reference, { Location: schedulePath( name ) } );
	return id;

}

/** Changes the name, the class, the columns or the grouping of a schedule. */
export function editSchedule( file: File, id: string, changes: Partial<Omit<Schedule, 'id'>> ): void {

	const info = scheduleOf( file, id );
	const now = readSchedule( file, info );
	const next = { ...now, ...changes };
	editInformation( file, info, { Name: next.name, Description: describeSchedule( next ) } );
	if ( changes.name !== undefined && changes.name !== now.name ) {

		const before = scheduleLocation( file, info );
		const reference = referencesOf( file, info )[ 0 ];
		if ( reference ) editReference( file, reference, { Location: schedulePath( next.name ) } );
		// the references on the sheets follow
		for ( const sheet of file.byType( 'IfcDocumentInformation' ).filter( isSheet ) ) {

			for ( const item of referencesOf( file, sheet ) ) if ( before && item.get( 'Location' ) === before ) editReference( file, item, { Location: schedulePath( next.name ) } );

		}

	}

}

/** Removes a schedule, and its place on each sheet. */
export function removeSchedule( file: File, id: string ): void {

	const info = scheduleOf( file, id );
	const location = scheduleLocation( file, info );
	for ( const sheet of file.byType( 'IfcDocumentInformation' ).filter( isSheet ) ) {

		for ( const item of referencesOf( file, sheet ) ) if ( location && item.get( 'Location' ) === location ) removeReference( file, item );

	}

	removeInformation( file, info );

}

/** Puts a schedule on a sheet: a SCHEDULE reference with the Location of the schedule. */
export function addScheduleToSheet( file: File, sheetId: string, scheduleId: string ): void {

	const location = scheduleLocation( file, scheduleOf( file, scheduleId ) );
	if ( ! location ) throw bonsaiError( 'NOT_FOUND', `the schedule ${ scheduleId } has no document` );
	placeOnSheet( file, sheetOf( file, sheetId ), location, 'SCHEDULE' );

}

/** Takes a schedule off a sheet. */
export function removeScheduleFromSheet( file: File, sheetId: string, scheduleId: string ): void {

	const location = scheduleLocation( file, scheduleOf( file, scheduleId ) );
	for ( const reference of referencesOf( file, sheetOf( file, sheetId ) ) ) if ( location && reference.get( 'Location' ) === location && refDescription( file, reference ) === 'SCHEDULE' ) removeReference( file, reference );

}

// PICTURES

const isImage = ( info: EntityInstance ): boolean => info.get( 'Scope' ) === 'REFERENCE';
const imagePath = ( name: string, extension: string ): string => `references/${ fileName( name ) }.${ extension }`;

const imageOf = ( file: File, id: string ): EntityInstance => {

	const found = file.byType( 'IfcDocumentInformation' ).find( ( info ) => isImage( info ) && info.get( docId( file ) ) === id );
	if ( ! found ) throw bonsaiError( 'NOT_FOUND', `no picture ${ id }` );
	return found;

};

function readImage( file: File, info: EntityInstance ): SheetImage {

	let size: { width?: unknown, height?: unknown } = {};
	try {

		size = JSON.parse( String( info.get( 'Description' ) ?? '{}' ) ) as typeof size;

	} catch {

		// a reference of Bonsai: no size
	}

	return {
		id: String( info.get( docId( file ) ) ?? '' ),
		name: str( info.get( 'Name' ) ) ?? '',
		location: scheduleLocation( file, info ) ?? '',
		width: Number( size.width ) || 100,
		height: Number( size.height ) || 75,
	};

}

/** The pictures of a file. */
export function listImages( file: File ): SheetImage[] {

	return file.byType( 'IfcDocumentInformation' ).filter( isImage ).map( ( info ) => readImage( file, info ) );

}

/** Adds a picture: R01, R02… Its Location is references/<name>.<extension>. Returns its Identification. */
export function addImage( file: File, { name, width, height, extension = 'png' }: { name: string, width: number, height: number, extension?: string } ): string {

	const used = new Set( file.byType( 'IfcDocumentInformation' ).filter( isImage ).map( ( info ) => info.get( docId( file ) ) ) );
	let n = used.size + 1;
	while ( used.has( `R${ String( n ).padStart( 2, '0' ) }` ) ) n ++;
	const id = `R${ String( n ).padStart( 2, '0' ) }`;
	let parent = file.byType( 'IfcDocumentInformation' ).find( ( doc ) => doc.get( 'Name' ) === 'REFERENCES' && doc.get( 'Scope' ) === 'REFERENCES' );
	if ( ! parent ) {

		parent = addInformation( file );
		editInformation( file, parent, { [ docId( file ) ]: 'REFERENCES', Name: 'REFERENCES', Scope: 'REFERENCES' } );

	}

	const info = addInformation( file, { parent } );
	editInformation( file, info, { [ docId( file ) ]: id, Name: name, Scope: 'REFERENCE', Description: JSON.stringify( { width, height } ) } );
	const reference = addReference( file, info );
	editReference( file, reference, { Location: imagePath( name, extension ) } );
	return id;

}

/** Removes a picture, and its place on each sheet. The file of the picture is not the IFC file's: it stays. */
export function removeImage( file: File, id: string ): void {

	const info = imageOf( file, id );
	const location = scheduleLocation( file, info );
	for ( const sheet of file.byType( 'IfcDocumentInformation' ).filter( isSheet ) ) {

		for ( const item of referencesOf( file, sheet ) ) if ( location && item.get( 'Location' ) === location ) removeReference( file, item );

	}

	removeInformation( file, info );

}

/** Puts a picture on a sheet: a REFERENCE reference with the Location of the picture. */
export function addImageToSheet( file: File, sheetId: string, imageId: string ): void {

	const location = scheduleLocation( file, imageOf( file, imageId ) );
	if ( ! location ) throw bonsaiError( 'NOT_FOUND', `the picture ${ imageId } has no file` );
	placeOnSheet( file, sheetOf( file, sheetId ), location, 'REFERENCE' );

}

/** Takes a picture off a sheet. */
export function removeImageFromSheet( file: File, sheetId: string, imageId: string ): void {

	const location = scheduleLocation( file, imageOf( file, imageId ) );
	for ( const reference of referencesOf( file, sheetOf( file, sheetId ) ) ) if ( location && reference.get( 'Location' ) === location && refDescription( file, reference ) === 'REFERENCE' ) removeReference( file, reference );

}

// STOREYS

/** The building storeys, from the lowest: the height of each one is the height of its placement, in world metres. */
export function listStoreys( file: File ): Storey[] {

	return file.byType( 'IfcBuildingStorey' )
		.map( ( storey ) => ( { id: String( storey.get( 'GlobalId' ) ), name: str( storey.get( 'Name' ) ) ?? str( storey.get( 'LongName' ) ) ?? 'Storey', elevation: elementOrigin( file, storey )[ 2 ] } ) )
		.sort( ( a, b ) => a.elevation - b.elevation );

}

/** The place of an element, in world metres: the origin of its ObjectPlacement. */
export function elementOrigin( file: File, element: EntityInstance ): Vec3 {

	return scaleV( placementFrame( element.get( 'ObjectPlacement' ) as EntityInstance | null ).origin, metres( file ) );

}
