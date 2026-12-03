// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Geometry composition of a type, like the solids of a Revit family. A type
// holds one IfcRepresentationMap per context (Body, Axis, Box, FootPrint,
// Plan, Body@coarse…); its occurrences map it. Each map's representation is a
// list of items, and each item is one of:
//
//   extrusion   profile × depth along a direction            IfcExtrudedAreaSolid
//   box         an extruded rectangle from its minimum corner IfcExtrudedAreaSolid
//   cylinder    an extruded circle standing on a point        IfcExtrudedAreaSolid
//   revolution  profile × angle about an axis                 IfcRevolvedAreaSolid
//   sweptDisk   a circle (or ring) along a 3D polyline        IfcSweptDiskSolid
//   sweep       profile along a 3D polyline                   IfcFixedReferenceSweptAreaSolid
//   mesh        triangles (OBJ / STL import)                  IfcTriangulatedFaceSet
//   mapped      another type's Body, placed (nested family)   IfcMappedItem  { source: type id }
//   curve       2D lines of a plan symbol                     IfcIndexedPolyCurve / IfcPolyline
//   boolean     difference / union / intersection of items   IfcBooleanResult
//
// Values are project length units, angles degrees.

import * as GeometryAPI from 'ifcopenshell/api/geometry';
import * as StyleAPI from 'ifcopenshell/api/style';
import * as ElementUtil from 'ifcopenshell/util/element';
import { tool } from '@aeco-dev/bonsaiweb';

import { inverse, need, ref } from './graph.js';
import { contextKey, ensureContext, findContext } from './contexts.js';
import { copyProfile, createArbitrary, createParameterized, editArbitrary, editProfile, polyCurve } from './profiles.js';
import { schemaOf } from './runtime.js';
import { materialColour, setMaterialColour } from './materials.js';

const { Element } = tool;

// --- Placements -----------------------------------------------------------------

const direction = ( file, v ) => file.create( 'IfcDirection', { DirectionRatios: v.map( Number ) } );
const point = ( file, v ) => file.create( 'IfcCartesianPoint', { Coordinates: v.map( Number ) } );

/** IfcAxis2Placement3D from { origin, axis (z), refDirection (x) }. */
export function placement3d( file, { origin = [ 0, 0, 0 ], axis = null, refDirection = null } = {} ) {

	return file.create( 'IfcAxis2Placement3D', {
		Location: point( file, origin ),
		Axis: axis ? direction( file, axis ) : null,
		RefDirection: refDirection ? direction( file, refDirection ) : null,
	} );

}

function readPlacement( p ) {

	if ( ! p ) return null;
	return {
		origin: [ ...( p.Location?.Coordinates ?? [ 0, 0, 0 ] ) ],
		axis: p.Axis ? [ ...p.Axis.DirectionRatios ] : null,
		refDirection: p.RefDirection ? [ ...p.RefDirection.DirectionRatios ] : null,
	};

}

function replaceAttribute( file, entity, name, value ) {

	const old = entity[ name ];
	entity[ name ] = value;
	if ( old && typeof old.id === 'function' && old.id() && inverse( file, old ).length === 0 ) ElementUtil.removeDeep2( file, old );

}

// --- Representations of a type ---------------------------------------------------

function representationMaps( type ) {

	return Element.get( type, 'RepresentationMaps' ) ?? [];

}

/** The representation of a type in a context, or null. */
export function typeRepresentation( file, type, key = 'Body' ) {

	const context = findContext( file, key );
	if ( ! context ) return null;
	return representationMaps( type ).map( ( m ) => m.MappedRepresentation ).find( ( r ) => r.ContextOfItems?.id() === context.id() ) ?? null;

}

function representationTypeOf( items ) {

	const kinds = new Set( items.map( ( item ) => item.isA() ) );
	const is = ( ...classes ) => [ ...kinds ].every( ( k ) => classes.includes( k ) );
	if ( ! kinds.size ) return 'SweptSolid';
	if ( is( 'IfcExtrudedAreaSolid', 'IfcRevolvedAreaSolid' ) ) return 'SweptSolid';
	if ( is( 'IfcExtrudedAreaSolid', 'IfcRevolvedAreaSolid', 'IfcSweptDiskSolid', 'IfcFixedReferenceSweptAreaSolid' ) ) return 'AdvancedSweptSolid';
	if ( is( 'IfcTriangulatedFaceSet', 'IfcPolygonalFaceSet' ) ) return 'Tessellation';
	if ( is( 'IfcFacetedBrep' ) ) return 'Brep';
	if ( is( 'IfcMappedItem' ) ) return 'MappedRepresentation';
	if ( is( 'IfcPolyline', 'IfcIndexedPolyCurve', 'IfcCircle', 'IfcTrimmedCurve' ) ) return 'Curve2D';
	if ( is( 'IfcBooleanClippingResult' ) ) return 'Clipping';
	if ( [ ...kinds ].some( ( k ) => k.startsWith( 'IfcBoolean' ) ) && ! [ ...kinds ].some( ( k ) => /FaceSet|Brep|Mapped/.test( k ) ) ) return 'CSG';
	return 'SolidModel';

}

function refreshRepresentationType( representation ) {

	representation.RepresentationType = representationTypeOf( representation.Items ?? [] );

}

/** Add items to a type in a context: to its existing map, or as a new map. */
function addItems( file, type, key, items ) {

	let representation = typeRepresentation( file, type, key );
	if ( representation ) {

		representation.Items = [ ...representation.Items, ...items ];

	} else {

		const context = ensureContext( file, key );
		representation = file.create( 'IfcShapeRepresentation', {
			ContextOfItems: context,
			RepresentationIdentifier: context.ContextIdentifier,
			RepresentationType: 'SweptSolid',
			Items: items,
		} );
		GeometryAPI.assignRepresentation( file, type, representation );

	}

	refreshRepresentationType( representation );
	return representation;

}

/** The representation (of `type`) holding an item, searching nested booleans. */
function owner( file, type, item ) {

	const contains = ( candidate ) => candidate.id() === item.id()
		|| ( candidate.isA( 'IfcBooleanResult' ) && ( contains( candidate.FirstOperand ) || contains( candidate.SecondOperand ) ) );
	for ( const map of representationMaps( type ) ) {

		if ( map.MappedRepresentation.Items.some( contains ) ) return map.MappedRepresentation;

	}

	return null;

}

// --- Reading --------------------------------------------------------------------

function styleOfItem( item ) {

	for ( const styled of Element.get( item, 'StyledByItem' ) ?? [] ) {

		for ( const style of styled.Styles ?? [] ) {

			const surface = style.isA( 'IfcPresentationStyleAssignment' ) ? style.Styles?.find( ( s ) => s.isA( 'IfcSurfaceStyle' ) ) : style;
			if ( surface ) {

				const shading = ( Element.get( surface, 'Styles' ) ?? [] ).find( ( s ) => s.isA( 'IfcSurfaceStyleShading' ) );
				const c = shading?.SurfaceColour;
				return { ...ref( surface ), colour: c ? [ c.Red, c.Green, c.Blue ] : null, transparency: shading ? Element.get( shading, 'Transparency' ) ?? 0 : 0 };

			}

		}

	}

	return null;

}

function polylinePoints( curve ) {

	if ( ! curve ) return [];
	if ( curve.isA( 'IfcPolyline' ) ) return curve.Points.map( ( p ) => [ ...p.Coordinates ] );
	if ( curve.isA( 'IfcIndexedPolyCurve' ) ) return curve.Points.CoordList.map( ( p ) => [ ...p ] );
	return [];

}

export function describeItem( item ) {

	const base = { id: item.id(), type: item.isA(), style: styleOfItem( item ) };
	switch ( true ) {

		case item.isA( 'IfcExtrudedAreaSolid' ):
			return { ...base, kind: 'extrusion', profile: ref( item.SweptArea ), depth: item.Depth, direction: [ ...item.ExtrudedDirection.DirectionRatios ], position: readPlacement( item.Position ) };
		case item.isA( 'IfcRevolvedAreaSolid' ):
			return { ...base, kind: 'revolution', profile: ref( item.SweptArea ), angle: item.Angle, axis: { origin: [ ...item.Axis.Location.Coordinates ], direction: item.Axis.Axis ? [ ...item.Axis.Axis.DirectionRatios ] : [ 0, 0, 1 ] }, position: readPlacement( item.Position ) };
		case item.isA( 'IfcSweptDiskSolid' ):
			return { ...base, kind: 'sweptDisk', radius: item.Radius, innerRadius: Element.get( item, 'InnerRadius' ) ?? null, path: polylinePoints( item.Directrix ) };
		case item.isA( 'IfcFixedReferenceSweptAreaSolid' ):
			return { ...base, kind: 'sweep', profile: ref( item.SweptArea ), path: polylinePoints( item.Directrix ), position: readPlacement( item.Position ) };
		case item.isA( 'IfcTriangulatedFaceSet' ):
			return { ...base, kind: 'mesh', vertices: item.Coordinates.CoordList.length, triangles: item.CoordIndex.length };
		case item.isA( 'IfcPolygonalFaceSet' ):
			return { ...base, kind: 'mesh', vertices: item.Coordinates.CoordList.length, faces: item.Faces.length };
		case item.isA( 'IfcFacetedBrep' ):
			return { ...base, kind: 'mesh', faces: item.Outer.CfsFaces.length };
		case item.isA( 'IfcMappedItem' ): {

			const source = item.MappingSource;
			const ownerType = ( Element.get( source, 'MapUsage' ) ?? [] )[ 0 ] ?? null;
			const target = item.MappingTarget;
			return { ...base, kind: 'mapped', source: ref( source ), sourceType: ref( ownerType ), origin: [ ...( target.LocalOrigin?.Coordinates ?? [ 0, 0, 0 ] ) ], scale: Element.get( target, 'Scale' ) ?? 1 };

		}

		case item.isA( 'IfcBooleanResult' ):
			return { ...base, kind: 'boolean', operator: item.Operator, first: describeItem( item.FirstOperand ), second: describeItem( item.SecondOperand ) };
		case item.isA( 'IfcHalfSpaceSolid' ):
			return { ...base, kind: 'halfSpace' };
		case item.isA( 'IfcPolyline' ) || item.isA( 'IfcIndexedPolyCurve' ):
			return { ...base, kind: 'curve', points: polylinePoints( item ) };
		default:
			return { ...base, kind: 'other' };

	}

}

/** Every representation of a type: [{ context, representation, representationType, items }]. */
export function describeGeometry( file, type ) {

	return representationMaps( type ).map( ( map ) => {

		const representation = map.MappedRepresentation;
		return {
			context: contextKey( representation.ContextOfItems ),
			map: map.id(),
			representation: representation.id(),
			representationType: representation.RepresentationType,
			items: representation.Items.map( describeItem ),
			aspects: ( Element.get( representation, 'OfShapeAspect' ) ?? [] ).map( ( a ) => ( { id: a.id(), name: a.Name, items: a.ShapeRepresentations.flatMap( ( r ) => r.Items.map( ( i ) => i.id() ) ) } ) ),
		};

	} );

}

// --- Building items ------------------------------------------------------------

function profileFor( file, spec ) {

	if ( spec == null ) throw new Error( 'A profile is required' );
	if ( typeof spec === 'object' && spec.ifcClass ) return createParameterized( file, spec );
	if ( typeof spec === 'object' && Array.isArray( spec.points ) ) return createArbitrary( file, { points: spec.points, voids: spec.voids ?? [] } );
	return need( file, spec, 'IfcProfileDef' );

}

function directrix( file, path ) {

	if ( ! Array.isArray( path ) || path.length < 2 ) throw new Error( 'A path needs at least 2 points' );
	if ( schemaOf( file ) === 'IFC2X3' ) return file.create( 'IfcPolyline', { Points: path.map( ( p ) => point( file, p ) ) } );
	return file.create( 'IfcIndexedPolyCurve', { Points: file.create( 'IfcCartesianPointList3D', { CoordList: path.map( ( p ) => p.map( Number ) ) } ), SelfIntersect: false } );

}

function triangulated( file, vertices, faces ) {

	if ( schemaOf( file ) === 'IFC2X3' ) {

		const points = vertices.map( ( v ) => point( file, v ) );
		const cfs = faces.map( ( f ) => file.create( 'IfcFace', { Bounds: [ file.create( 'IfcFaceOuterBound', { Bound: file.create( 'IfcPolyLoop', { Polygon: f.map( ( i ) => points[ i ] ) } ), Orientation: true } ) ] } ) );
		return file.create( 'IfcFacetedBrep', { Outer: file.create( 'IfcClosedShell', { CfsFaces: cfs } ) } );

	}

	return file.create( 'IfcTriangulatedFaceSet', {
		Coordinates: file.create( 'IfcCartesianPointList3D', { CoordList: vertices.map( ( v ) => v.map( Number ) ) } ),
		CoordIndex: faces.map( ( f ) => f.map( ( i ) => i + 1 ) ),
		Closed: null,
	} );

}

/** Build one item (not yet in a representation) from a spec { kind, … }. */
export function buildItem( file, spec ) {

	switch ( spec.kind ) {

		case 'extrusion':
			return file.create( 'IfcExtrudedAreaSolid', {
				SweptArea: profileFor( file, spec.profile ),
				Position: placement3d( file, spec.position ?? {} ),
				ExtrudedDirection: direction( file, spec.direction ?? [ 0, 0, 1 ] ),
				Depth: Number( spec.depth ?? 1 ),
			} );
		case 'box': {

			const [ x, y, z ] = spec.size ?? [ 1, 1, 1 ];
			const [ ox, oy, oz ] = spec.min ?? [ 0, 0, 0 ];
			return buildItem( file, { kind: 'extrusion', profile: { ifcClass: 'IfcRectangleProfileDef', values: { XDim: x, YDim: y } }, depth: z, position: { origin: [ ox + x / 2, oy + y / 2, oz ] } } );

		}

		case 'cylinder':
			return buildItem( file, { kind: 'extrusion', profile: { ifcClass: 'IfcCircleProfileDef', values: { Radius: spec.radius ?? 0.5 } }, depth: spec.height ?? 1, position: { origin: spec.at ?? [ 0, 0, 0 ], axis: spec.axis ?? null, refDirection: spec.axis ? null : null } } );
		case 'revolution':
			return file.create( 'IfcRevolvedAreaSolid', {
				SweptArea: profileFor( file, spec.profile ),
				Position: placement3d( file, spec.position ?? {} ),
				Axis: file.create( 'IfcAxis1Placement', { Location: point( file, spec.axis?.origin ?? [ 0, 0, 0 ] ), Axis: direction( file, spec.axis?.direction ?? [ 0, 1, 0 ] ) } ),
				Angle: Number( spec.angle ?? 360 ),
			} );
		case 'sweptDisk':
			return file.create( 'IfcSweptDiskSolid', { Directrix: directrix( file, spec.path ), Radius: Number( spec.radius ?? 0.05 ), InnerRadius: spec.innerRadius ?? null } );
		case 'sweep':
			if ( schemaOf( file ) === 'IFC2X3' ) throw new Error( 'Sweeps along a path need IFC4 or later' );
			return file.create( 'IfcFixedReferenceSweptAreaSolid', {
				SweptArea: profileFor( file, spec.profile ),
				Position: placement3d( file, spec.position ?? {} ),
				Directrix: directrix( file, spec.path ),
				FixedReference: direction( file, spec.fixedReference ?? [ 0, 0, 1 ] ),
			} );
		case 'mesh': {

			const mesh = spec.obj ? parseObj( spec.obj ) : spec.stl ? parseStl( spec.stl ) : { vertices: spec.vertices, faces: spec.faces };
			if ( ! mesh.vertices?.length || ! mesh.faces?.length ) throw new Error( 'The mesh has no triangles' );
			const s = spec.scale ?? 1;
			return triangulated( file, s === 1 ? mesh.vertices : mesh.vertices.map( ( v ) => v.map( ( c ) => c * s ) ), mesh.faces );

		}

		case 'mapped': {

			// `source` is the nested type (`type` names the type receiving the item).
			const source = need( file, spec.source, 'IfcTypeProduct' );
			const representation = typeRepresentation( file, source, spec.sourceContext ?? 'Body' );
			const map = representation && representationMaps( source ).find( ( m ) => m.MappedRepresentation.id() === representation.id() );
			if ( ! map ) throw new Error( `${ source.Name } has no ${ spec.sourceContext ?? 'Body' } geometry to nest` );
			const [ x, y, z ] = spec.origin ?? [ 0, 0, 0 ];
			const a = ( spec.rotation ?? 0 ) * Math.PI / 180;
			return file.create( 'IfcMappedItem', {
				MappingSource: map,
				MappingTarget: file.create( 'IfcCartesianTransformationOperator3D', {
					Axis1: direction( file, [ Math.cos( a ), Math.sin( a ), 0 ] ),
					Axis2: direction( file, [ - Math.sin( a ), Math.cos( a ), 0 ] ),
					LocalOrigin: point( file, [ x, y, z ] ),
					Scale: spec.scale ?? 1,
					Axis3: direction( file, [ 0, 0, 1 ] ),
				} ),
			} );

		}

		case 'curve':
			return spec.closed === false
				? file.create( 'IfcPolyline', { Points: spec.points.map( ( p ) => point( file, p.slice( 0, 2 ) ) ) } )
				: polyCurve( file, spec.points );
		default:
			throw new Error( `Unknown item kind ${ spec.kind }` );

	}

}

// --- Editing -------------------------------------------------------------------

/** Add an item to a type: { context = 'Body', kind, …, style?, material? }. */
export function addItem( file, type, spec ) {

	const key = spec.context ?? ( spec.kind === 'curve' ? 'Plan' : 'Body' );
	const item = buildItem( file, spec );
	addItems( file, type, key, [ item ] );
	if ( spec.style || spec.material ) styleItem( file, item, spec );
	return item;

}

/** Change an item's values in place. */
export function editItem( file, item, changes = {} ) {

	if ( changes.position && Element.get( item, 'Position' ) !== undefined ) replaceAttribute( file, item, 'Position', placement3d( file, { ...readPlacement( item.Position ), ...changes.position } ) );
	if ( changes.profile != null && Element.get( item, 'SweptArea' ) !== undefined ) item.SweptArea = profileFor( file, changes.profile );
	if ( item.isA( 'IfcExtrudedAreaSolid' ) ) {

		if ( changes.depth != null ) item.Depth = Number( changes.depth );
		if ( changes.direction ) replaceAttribute( file, item, 'ExtrudedDirection', direction( file, changes.direction ) );

	}

	if ( item.isA( 'IfcRevolvedAreaSolid' ) && changes.angle != null ) item.Angle = Number( changes.angle );
	if ( item.isA( 'IfcSweptDiskSolid' ) ) {

		if ( changes.radius != null ) item.Radius = Number( changes.radius );
		if ( changes.innerRadius !== undefined ) item.InnerRadius = changes.innerRadius;

	}

	if ( changes.path && Element.get( item, 'Directrix' ) !== undefined ) replaceAttribute( file, item, 'Directrix', directrix( file, changes.path ) );
	if ( item.isA( 'IfcMappedItem' ) && ( changes.origin || changes.scale != null ) ) {

		const target = item.MappingTarget;
		if ( changes.origin ) replaceAttribute( file, target, 'LocalOrigin', point( file, changes.origin ) );
		if ( changes.scale != null ) target.Scale = Number( changes.scale );

	}

	if ( changes.points && ( item.isA( 'IfcIndexedPolyCurve' ) || item.isA( 'IfcPolyline' ) ) ) {

		if ( item.isA( 'IfcIndexedPolyCurve' ) ) item.Points.CoordList = changes.points.map( ( p ) => p.map( Number ) );
		else replaceAttribute( file, item, 'Points', changes.points.map( ( p ) => point( file, p ) ) );

	}

	if ( changes.style !== undefined || changes.material !== undefined ) styleItem( file, item, changes );
	return item;

}

/** Move (and turn about z, degrees) a swept solid or a mapped item. */
export function transformItem( file, item, { translate = [ 0, 0, 0 ], rotate = 0 } = {} ) {

	if ( item.isA( 'IfcMappedItem' ) ) {

		const target = item.MappingTarget;
		const o = target.LocalOrigin.Coordinates;
		replaceAttribute( file, target, 'LocalOrigin', point( file, [ o[ 0 ] + translate[ 0 ], o[ 1 ] + translate[ 1 ], ( o[ 2 ] ?? 0 ) + translate[ 2 ] ] ) );
		return item;

	}

	const current = readPlacement( Element.get( item, 'Position' ) ) ?? { origin: [ 0, 0, 0 ] };
	const origin = current.origin.map( ( c, i ) => c + ( translate[ i ] ?? 0 ) );
	let refDirection = current.refDirection;
	if ( rotate ) {

		const [ x, y ] = refDirection ?? [ 1, 0, 0 ];
		const a = rotate * Math.PI / 180;
		refDirection = [ x * Math.cos( a ) - y * Math.sin( a ), x * Math.sin( a ) + y * Math.cos( a ), 0 ];

	}

	if ( Element.get( item, 'Position' ) === undefined ) throw new Error( `${ item.isA() } cannot be moved` );
	replaceAttribute( file, item, 'Position', placement3d( file, { ...current, origin, refDirection } ) );
	return item;

}

// A box-like item's own axes, and which world axis each one runs along
// (null when the item is turned off the world axes, or is not a box).
function boxAxes( item ) {

	const area = item.isA( 'IfcExtrudedAreaSolid' ) ? item.SweptArea : null;
	if ( ! area?.isA( 'IfcRectangleProfileDef' ) || Math.abs( item.ExtrudedDirection.DirectionRatios[ 2 ] ) < 0.999 ) return null;
	const p = readPlacement( Element.get( item, 'Position' ) ) ?? { origin: [ 0, 0, 0 ] };
	const z = p.axis ?? [ 0, 0, 1 ], x = p.refDirection ?? [ 1, 0, 0 ];
	const y = [ z[ 1 ] * x[ 2 ] - z[ 2 ] * x[ 1 ], z[ 2 ] * x[ 0 ] - z[ 0 ] * x[ 2 ], z[ 0 ] * x[ 1 ] - z[ 1 ] * x[ 0 ] ];
	return { area, placement: p, local: [ x, y, z ] };

}

/** The faces a hand-made item stretches by: [{ axis, side }], all six for a straight box. */
export function stretchableFaces( item ) {

	const axes = boxAxes( item );
	if ( ! axes ) return [];
	return [ 0, 1, 2 ].filter( ( axis ) => axes.local.some( ( d ) => Math.abs( d[ axis ] ) > 0.999 ) ).flatMap( ( axis ) => [ { axis, side: - 1 }, { axis, side: 1 } ] );

}

/**
 * Stretch a box-like item (a rectangle extruded straight) by moving one face:
 * the face on `side` (1 far, -1 near) of world `axis` (0/1/2) moves by
 * `delta`; the opposite face stays.
 */
export function stretchItem( file, item, { axis, side, delta } ) {

	const axes = boxAxes( item );
	if ( ! axes ) throw new Error( 'Only straight box parts stretch' );
	const { area, placement: p } = axes;
	const along = axes.local.map( ( d ) => d[ axis ] );
	const local = along.findIndex( ( d ) => Math.abs( d ) > 0.999 );
	if ( local < 0 ) throw new Error( 'This part is turned: it cannot stretch that way' );
	const grow = side * delta;
	const origin = [ ...p.origin ];
	if ( local === 2 ) {

		const depth = item.Depth + grow;
		if ( ! ( depth > 0 ) ) throw new Error( 'It cannot get any smaller' );
		// The base face is the origin: moving it moves the origin.
		if ( Math.sign( along[ 2 ] ) !== Math.sign( side ) ) origin[ axis ] += delta;
		item.Depth = depth;

	} else {

		const key = local === 0 ? 'XDim' : 'YDim';
		const size = area[ key ] + grow;
		if ( ! ( size > 0 ) ) throw new Error( 'It cannot get any smaller' );
		item.SweptArea = createParameterized( file, { ifcClass: 'IfcRectangleProfileDef', values: { XDim: area.XDim, YDim: area.YDim, [ key ]: size } } );
		origin[ axis ] += delta / 2;

	}

	replaceAttribute( file, item, 'Position', placement3d( file, { ...p, origin } ) );
	return item;

}

/**
 * Change the shape of one swept item: its profile's corners (`points`, a
 * free shape from then on) or its sizes (`values`, a rectangle's XDim…). A
 * profile other items share is copied first, so only this item changes.
 */
export function reshapeItem( file, item, { points = null, values = null } = {} ) {

	let area = Element.get( item, 'SweptArea' );
	if ( ! area ) throw new Error( `${ item.isA() } has no profile to reshape` );
	const shared = inverse( file, area ).length > 1;
	if ( points ) {

		if ( area.isA( 'IfcArbitraryClosedProfileDef' ) && ! shared ) return editArbitrary( file, area, { points } );
		const old = area;
		item.SweptArea = createArbitrary( file, { points } );
		if ( ! shared ) ElementUtil.removeDeep2( file, old );
		return item.SweptArea;

	}

	if ( values ) {

		if ( shared ) item.SweptArea = area = copyProfile( file, area );
		return editProfile( file, area, { values } );

	}

	return area;

}

export function removeItem( file, type, item ) {

	const representation = owner( file, type, item );
	if ( ! representation ) throw new Error( `#${ item.id() } is not an item of ${ type.Name }` );
	const remaining = representation.Items.filter( ( i ) => i.id() !== item.id() );
	if ( remaining.length ) {

		representation.Items = remaining;
		refreshRepresentationType( representation );
		ElementUtil.removeDeep2( file, item );
		return representation;

	}

	// The last item: drop the whole representation from the type.
	GeometryAPI.unassignRepresentation( file, type, representation );
	GeometryAPI.removeRepresentation( file, representation );
	return null;

}

/** A copy of an item in the same representation, moved by `offset`. */
export function copyItem( file, type, item, { offset = [ 0, 0, 0 ] } = {} ) {

	const representation = owner( file, type, item );
	if ( ! representation ) throw new Error( `#${ item.id() } is not an item of ${ type.Name }` );
	const copy = ElementUtil.copyDeep( file, item );
	representation.Items = [ ...representation.Items, copy ];
	const style = styleOfItem( item );
	if ( style ) StyleAPI.assignItemStyle( file, copy, file.byId( style.id ) );
	if ( offset.some( ( v ) => v ) ) transformItem( file, copy, { translate: offset } );
	return copy;

}

/** Combine two items of a type: second is cut from (or joined to) first. */
export function addBoolean( file, type, { first, second, operator = 'DIFFERENCE' } ) {

	const a = need( file, first );
	const b = typeof second === 'object' && second.kind ? buildItem( file, second ) : need( file, second );
	const representation = owner( file, type, a );
	if ( ! representation ) throw new Error( `#${ a.id() } is not an item of ${ type.Name }` );
	const result = file.create( 'IfcBooleanResult', { Operator: operator, FirstOperand: a, SecondOperand: b } );
	representation.Items = [ ...representation.Items.filter( ( i ) => i.id() !== a.id() && i.id() !== b.id() ), result ];
	refreshRepresentationType( representation );
	return result;

}

/** Undo a boolean: put both operands back as separate items. */
export function removeBoolean( file, type, result ) {

	const representation = owner( file, type, result );
	representation.Items = [ ...representation.Items.filter( ( i ) => i.id() !== result.id() ), result.FirstOperand, result.SecondOperand ];
	file.remove( result );
	refreshRepresentationType( representation );
	return representation;

}

/** Give an item a surface style, or the style of a material (made from its colour). */
export function styleItem( file, item, { style = null, material = null } = {} ) {

	let surface = style ? need( file, style, 'IfcPresentationStyle' ) : null;
	if ( ! surface && material ) {

		const m = need( file, material, 'IfcMaterial' );
		const colour = materialColour( file, m ) ?? { colour: [ 0.7, 0.7, 0.7 ], transparency: 0 };
		const shading = materialColour( file, m ) ? file.byId( colour.style ) : setMaterialColour( file, m, colour );
		surface = inverse( file, shading ).find( ( e ) => e.isA( 'IfcSurfaceStyle' ) ) ?? null;

	}

	StyleAPI.assignItemStyle( file, item, surface );
	return surface;

}

/** Name a group of items of a type (frame, glazing, panel…) as a shape aspect. */
export function addShapeAspect( file, type, { name, items, context = 'Body' } ) {

	const representation = typeRepresentation( file, type, context );
	if ( ! representation ) throw new Error( `${ type.Name } has no ${ context } geometry` );
	return GeometryAPI.addShapeAspect( file, name, items.map( ( id ) => need( file, id ) ), representation, type );

}

/** Copy every item of one context into another (e.g. Body → Body@fine). */
export function copyContext( file, type, { from = 'Body', to } ) {

	const source = typeRepresentation( file, type, from );
	if ( ! source ) throw new Error( `${ type.Name } has no ${ from } geometry` );
	if ( typeRepresentation( file, type, to ) ) throw new Error( `${ type.Name } already has ${ to } geometry` );
	const copy = ElementUtil.copyDeep( file, source );
	copy.ContextOfItems = ensureContext( file, to );
	GeometryAPI.assignRepresentation( file, type, copy );
	return copy;

}

export function removeContext( file, type, key ) {

	const representation = typeRepresentation( file, type, key );
	if ( ! representation ) return false;
	GeometryAPI.unassignRepresentation( file, type, representation );
	GeometryAPI.removeRepresentation( file, representation );
	return true;

}

/** Remove every representation of a type (before a regeneration). */
export function clearGeometry( file, type, { keep = [] } = {} ) {

	for ( const map of [ ...representationMaps( type ) ] ) {

		const key = contextKey( map.MappedRepresentation.ContextOfItems );
		if ( keep.includes( key ) ) continue;
		removeContext( file, type, key );

	}

}

// --- Mesh import ----------------------------------------------------------------

/** Wavefront OBJ text → { vertices, faces } (polygons fanned into triangles). */
export function parseObj( text ) {

	const vertices = [], faces = [];
	for ( const line of String( text ).split( /\r?\n/ ) ) {

		const parts = line.trim().split( /\s+/ );
		if ( parts[ 0 ] === 'v' ) vertices.push( parts.slice( 1, 4 ).map( Number ) );
		else if ( parts[ 0 ] === 'f' ) {

			const idx = parts.slice( 1 ).map( ( p ) => {

				const i = parseInt( p.split( '/' )[ 0 ], 10 );
				return i < 0 ? vertices.length + i : i - 1;

			} );
			for ( let i = 1; i < idx.length - 1; i ++ ) faces.push( [ idx[ 0 ], idx[ i ], idx[ i + 1 ] ] );

		}

	}

	return { vertices, faces };

}

/** ASCII STL text → { vertices, faces }, welding equal vertices. */
export function parseStl( text ) {

	const vertices = [], faces = [], index = new Map();
	let current = [];
	for ( const match of String( text ).matchAll( /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g ) ) {

		const v = [ Number( match[ 1 ] ), Number( match[ 2 ] ), Number( match[ 3 ] ) ];
		const key = v.join( ',' );
		if ( ! index.has( key ) ) {

			index.set( key, vertices.length );
			vertices.push( v );

		}

		current.push( index.get( key ) );
		if ( current.length === 3 ) {

			faces.push( current );
			current = [];

		}

	}

	return { vertices, faces };

}
