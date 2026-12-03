// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Profiles: every IfcParameterizedProfileDef, arbitrary closed profiles (with
// voids), derived (mirrored, moved, rotated, scaled) and composite profiles,
// a small EU steel catalogue, and 2D outlines for previews and the sketcher.
// Values are in project length units unless a function says metres.

import * as ProfileAPI from 'ifcopenshell/api/profile';
import * as ElementUtil from 'ifcopenshell/util/element';
import { tool } from '@aeco-dev/bonsaiweb';

import { byType, inverse, need, ref } from './graph.js';
import { schemaOf } from './runtime.js';
import { unitScale } from './units.js';

const { Element } = tool;

/** Parameterized profile classes and their dimension attributes, required first. */
export const PROFILE_CLASSES = {
	IfcRectangleProfileDef: { required: [ 'XDim', 'YDim' ], optional: [] },
	IfcRoundedRectangleProfileDef: { required: [ 'XDim', 'YDim', 'RoundingRadius' ], optional: [] },
	IfcRectangleHollowProfileDef: { required: [ 'XDim', 'YDim', 'WallThickness' ], optional: [ 'InnerFilletRadius', 'OuterFilletRadius' ] },
	IfcCircleProfileDef: { required: [ 'Radius' ], optional: [] },
	IfcCircleHollowProfileDef: { required: [ 'Radius', 'WallThickness' ], optional: [] },
	IfcEllipseProfileDef: { required: [ 'SemiAxis1', 'SemiAxis2' ], optional: [] },
	IfcIShapeProfileDef: { required: [ 'OverallWidth', 'OverallDepth', 'WebThickness', 'FlangeThickness' ], optional: [ 'FilletRadius', 'FlangeEdgeRadius', 'FlangeSlope' ] },
	IfcAsymmetricIShapeProfileDef: { required: [ 'BottomFlangeWidth', 'OverallDepth', 'WebThickness', 'BottomFlangeThickness', 'TopFlangeWidth' ], optional: [ 'TopFlangeThickness', 'BottomFlangeFilletRadius', 'TopFlangeFilletRadius' ] },
	IfcLShapeProfileDef: { required: [ 'Depth', 'Thickness' ], optional: [ 'Width', 'FilletRadius', 'EdgeRadius', 'LegSlope' ] },
	IfcTShapeProfileDef: { required: [ 'Depth', 'FlangeWidth', 'WebThickness', 'FlangeThickness' ], optional: [ 'FilletRadius', 'FlangeEdgeRadius', 'WebEdgeRadius', 'WebSlope', 'FlangeSlope' ] },
	IfcUShapeProfileDef: { required: [ 'Depth', 'FlangeWidth', 'WebThickness', 'FlangeThickness' ], optional: [ 'FilletRadius', 'EdgeRadius', 'FlangeSlope' ] },
	IfcCShapeProfileDef: { required: [ 'Depth', 'Width', 'WallThickness', 'Girth' ], optional: [ 'InternalFilletRadius' ] },
	IfcZShapeProfileDef: { required: [ 'Depth', 'FlangeWidth', 'WebThickness', 'FlangeThickness' ], optional: [ 'FilletRadius', 'EdgeRadius' ] },
	IfcTrapeziumProfileDef: { required: [ 'BottomXDim', 'TopXDim', 'YDim', 'TopXOffset' ], optional: [] },
};

// EU steel sections, millimetres: [h, b, tw, tf, r] for I shapes, [b, h, t] for
// hollow rectangles, [d, t] for hollow circles.
const IPE = { 100: [ 100, 55, 4.1, 5.7, 7 ], 120: [ 120, 64, 4.4, 6.3, 7 ], 140: [ 140, 73, 4.7, 6.9, 7 ], 160: [ 160, 82, 5, 7.4, 9 ], 180: [ 180, 91, 5.3, 8, 9 ], 200: [ 200, 100, 5.6, 8.5, 12 ], 220: [ 220, 110, 5.9, 9.2, 12 ], 240: [ 240, 120, 6.2, 9.8, 15 ], 270: [ 270, 135, 6.6, 10.2, 15 ], 300: [ 300, 150, 7.1, 10.7, 15 ], 330: [ 330, 160, 7.5, 11.5, 18 ], 360: [ 360, 170, 8, 12.7, 18 ], 400: [ 400, 180, 8.6, 13.5, 21 ], 450: [ 450, 190, 9.4, 14.6, 21 ], 500: [ 500, 200, 10.2, 16, 21 ], 600: [ 600, 220, 12, 19, 24 ] };
const HEA = { 100: [ 96, 100, 5, 8, 12 ], 120: [ 114, 120, 5, 8, 12 ], 140: [ 133, 140, 5.5, 8.5, 12 ], 160: [ 152, 160, 6, 9, 15 ], 180: [ 171, 180, 6, 9.5, 15 ], 200: [ 190, 200, 6.5, 10, 18 ], 220: [ 210, 220, 7, 11, 18 ], 240: [ 230, 240, 7.5, 12, 21 ], 260: [ 250, 260, 7.5, 12.5, 24 ], 280: [ 270, 280, 8, 13, 24 ], 300: [ 290, 300, 8.5, 14, 27 ] };
const HEB = { 100: [ 100, 100, 6, 10, 12 ], 120: [ 120, 120, 6.5, 11, 12 ], 140: [ 140, 140, 7, 12, 12 ], 160: [ 160, 160, 8, 13, 15 ], 180: [ 180, 180, 8.5, 14, 15 ], 200: [ 200, 200, 9, 15, 18 ], 220: [ 220, 220, 9.5, 16, 18 ], 240: [ 240, 240, 10, 17, 21 ], 260: [ 260, 260, 10, 17.5, 24 ], 280: [ 280, 280, 10.5, 18, 24 ], 300: [ 300, 300, 11, 19, 27 ] };
const SHS = [[ 50, 50, 4 ], [ 80, 80, 5 ], [ 100, 100, 5 ], [ 120, 120, 6 ], [ 150, 150, 8 ], [ 200, 200, 10 ], [ 100, 50, 5 ], [ 150, 100, 6 ], [ 200, 100, 8 ]];
const CHS = [[ 48.3, 4 ], [ 60.3, 4 ], [ 88.9, 5 ], [ 114.3, 5 ], [ 139.7, 6.3 ], [ 168.3, 8 ], [ 219.1, 10 ], [ 273, 10 ]];

function iShape( family, table ) {

	return Object.entries( table ).map( ( [ size, [ h, b, tw, tf, r ]] ) => ( {
		key: `${ family }${ size }`, family, ifcClass: 'IfcIShapeProfileDef',
		values: { OverallDepth: h, OverallWidth: b, WebThickness: tw, FlangeThickness: tf, FilletRadius: r },
	} ) );

}

/** Catalogue entries; values in millimetres. */
export const CATALOGUE = [
	...iShape( 'IPE', IPE ),
	...iShape( 'HEA', HEA ),
	...iShape( 'HEB', HEB ),
	...SHS.map( ( [ b, h, t ] ) => ( { key: `${ b === h ? 'SHS' : 'RHS' }${ b }x${ h }x${ t }`, family: b === h ? 'SHS' : 'RHS', ifcClass: 'IfcRectangleHollowProfileDef', values: { XDim: b, YDim: h, WallThickness: t } } ) ),
	...CHS.map( ( [ d, t ] ) => ( { key: `CHS${ d }x${ t }`, family: 'CHS', ifcClass: 'IfcCircleHollowProfileDef', values: { Radius: d / 2, WallThickness: t } } ) ),
];

const DIMENSIONS = new Set( Object.values( PROFILE_CLASSES ).flatMap( ( c ) => [ ...c.required, ...c.optional ] ) );

function parametersOf( profile ) {

	const spec = Object.entries( PROFILE_CLASSES ).find( ( [ cls ] ) => profile.isA() === cls )?.[ 1 ];
	if ( ! spec ) return null;
	const values = {};
	for ( const name of [ ...spec.required, ...spec.optional ] ) values[ name ] = Element.get( profile, name ) ?? null;
	return values;

}

// --- 2D curves ------------------------------------------------------------------

function curvePoints( curve ) {

	if ( ! curve ) return [];
	if ( curve.isA( 'IfcPolyline' ) ) return curve.Points.map( ( p ) => [ ...p.Coordinates ].slice( 0, 2 ) );
	if ( curve.isA( 'IfcIndexedPolyCurve' ) ) return curve.Points.CoordList.map( ( p ) => [ ...p ].slice( 0, 2 ) );
	if ( curve.isA( 'IfcCircle' ) ) return circlePoints( curve.Radius, 32 );
	return [];

}

function closeRing( points ) {

	const ring = points.map( ( p ) => [ Number( p[ 0 ] ), Number( p[ 1 ] ) ] );
	const first = ring[ 0 ], last = ring.at( - 1 );
	if ( first && ( first[ 0 ] !== last[ 0 ] || first[ 1 ] !== last[ 1 ] ) ) ring.push( [ ...first ] );
	return ring;

}

/** A closed 2D curve: IfcIndexedPolyCurve (IFC4+) or IfcPolyline (IFC2X3). */
export function polyCurve( file, points ) {

	const ring = closeRing( points );
	if ( schemaOf( file ) === 'IFC2X3' ) {

		return file.create( 'IfcPolyline', { Points: ring.map( ( p ) => file.create( 'IfcCartesianPoint', { Coordinates: p } ) ) } );

	}

	// No Segments: an implicit polyline through every point, closed by repeating the first.
	const list = file.create( 'IfcCartesianPointList2D', { CoordList: ring } );
	return file.create( 'IfcIndexedPolyCurve', { Points: list, SelfIntersect: false } );

}

function circlePoints( r, n = 24, cx = 0, cy = 0 ) {

	return Array.from( { length: n }, ( _, i ) => [ cx + r * Math.cos( 2 * Math.PI * i / n ), cy + r * Math.sin( 2 * Math.PI * i / n ) ] );

}

/**
 * Outline of a profile for previews: { outer: [[x, y]…], voids: [[[x, y]…]…] }.
 * Parameterized shapes are drawn without fillets.
 */
export function profileOutline( profile ) {

	const v = ( name ) => Number( Element.get( profile, name ) ?? 0 );
	const rect = ( w, h, cx = 0, cy = 0 ) => [[ cx - w / 2, cy - h / 2 ], [ cx + w / 2, cy - h / 2 ], [ cx + w / 2, cy + h / 2 ], [ cx - w / 2, cy + h / 2 ]];
	const type = profile.isA();
	switch ( type ) {

		case 'IfcRectangleProfileDef':
		case 'IfcRoundedRectangleProfileDef':
			return { outer: rect( v( 'XDim' ), v( 'YDim' ) ), voids: [] };
		case 'IfcRectangleHollowProfileDef':
			return { outer: rect( v( 'XDim' ), v( 'YDim' ) ), voids: [ rect( v( 'XDim' ) - 2 * v( 'WallThickness' ), v( 'YDim' ) - 2 * v( 'WallThickness' ) ) ] };
		case 'IfcCircleProfileDef':
			return { outer: circlePoints( v( 'Radius' ) ), voids: [] };
		case 'IfcCircleHollowProfileDef':
			return { outer: circlePoints( v( 'Radius' ) ), voids: [ circlePoints( v( 'Radius' ) - v( 'WallThickness' ) ) ] };
		case 'IfcEllipseProfileDef':
			return { outer: circlePoints( 1 ).map( ( [ x, y ] ) => [ x * v( 'SemiAxis1' ), y * v( 'SemiAxis2' ) ] ), voids: [] };
		case 'IfcIShapeProfileDef': {

			const b = v( 'OverallWidth' ), h = v( 'OverallDepth' ), tw = v( 'WebThickness' ), tf = v( 'FlangeThickness' );
			return { outer: [[ - b / 2, - h / 2 ], [ b / 2, - h / 2 ], [ b / 2, - h / 2 + tf ], [ tw / 2, - h / 2 + tf ], [ tw / 2, h / 2 - tf ], [ b / 2, h / 2 - tf ], [ b / 2, h / 2 ], [ - b / 2, h / 2 ], [ - b / 2, h / 2 - tf ], [ - tw / 2, h / 2 - tf ], [ - tw / 2, - h / 2 + tf ], [ - b / 2, - h / 2 + tf ]], voids: [] };

		}

		case 'IfcAsymmetricIShapeProfileDef': {

			const bb = v( 'BottomFlangeWidth' ), bt = v( 'TopFlangeWidth' ), h = v( 'OverallDepth' ), tw = v( 'WebThickness' );
			const tfb = v( 'BottomFlangeThickness' ), tft = v( 'TopFlangeThickness' ) || tfb;
			return { outer: [[ - bb / 2, - h / 2 ], [ bb / 2, - h / 2 ], [ bb / 2, - h / 2 + tfb ], [ tw / 2, - h / 2 + tfb ], [ tw / 2, h / 2 - tft ], [ bt / 2, h / 2 - tft ], [ bt / 2, h / 2 ], [ - bt / 2, h / 2 ], [ - bt / 2, h / 2 - tft ], [ - tw / 2, h / 2 - tft ], [ - tw / 2, - h / 2 + tfb ], [ - bb / 2, - h / 2 + tfb ]], voids: [] };

		}

		case 'IfcLShapeProfileDef': {

			const d = v( 'Depth' ), w = v( 'Width' ) || d, t = v( 'Thickness' );
			return { outer: [[ - w / 2, - d / 2 ], [ w / 2, - d / 2 ], [ w / 2, - d / 2 + t ], [ - w / 2 + t, - d / 2 + t ], [ - w / 2 + t, d / 2 ], [ - w / 2, d / 2 ]], voids: [] };

		}

		case 'IfcTShapeProfileDef': {

			const d = v( 'Depth' ), b = v( 'FlangeWidth' ), tw = v( 'WebThickness' ), tf = v( 'FlangeThickness' );
			return { outer: [[ - tw / 2, - d / 2 ], [ tw / 2, - d / 2 ], [ tw / 2, d / 2 - tf ], [ b / 2, d / 2 - tf ], [ b / 2, d / 2 ], [ - b / 2, d / 2 ], [ - b / 2, d / 2 - tf ], [ - tw / 2, d / 2 - tf ]], voids: [] };

		}

		case 'IfcUShapeProfileDef': {

			const d = v( 'Depth' ), b = v( 'FlangeWidth' ), tw = v( 'WebThickness' ), tf = v( 'FlangeThickness' );
			return { outer: [[ - b / 2, - d / 2 ], [ b / 2, - d / 2 ], [ b / 2, - d / 2 + tf ], [ - b / 2 + tw, - d / 2 + tf ], [ - b / 2 + tw, d / 2 - tf ], [ b / 2, d / 2 - tf ], [ b / 2, d / 2 ], [ - b / 2, d / 2 ]], voids: [] };

		}

		case 'IfcCShapeProfileDef': {

			const d = v( 'Depth' ), b = v( 'Width' ), t = v( 'WallThickness' ), g = v( 'Girth' );
			return { outer: [[ - b / 2, - d / 2 ], [ b / 2, - d / 2 ], [ b / 2, - d / 2 + g ], [ b / 2 - t, - d / 2 + g ], [ b / 2 - t, - d / 2 + t ], [ - b / 2 + t, - d / 2 + t ], [ - b / 2 + t, d / 2 - t ], [ b / 2 - t, d / 2 - t ], [ b / 2 - t, d / 2 - g ], [ b / 2, d / 2 - g ], [ b / 2, d / 2 ], [ - b / 2, d / 2 ]], voids: [] };

		}

		case 'IfcZShapeProfileDef': {

			const d = v( 'Depth' ), b = v( 'FlangeWidth' ), tw = v( 'WebThickness' ), tf = v( 'FlangeThickness' );
			return { outer: [[ - b + tw / 2, - d / 2 ], [ tw / 2, - d / 2 ], [ tw / 2, d / 2 - tf ], [ b - tw / 2, d / 2 - tf ], [ b - tw / 2, d / 2 ], [ - tw / 2, d / 2 ], [ - tw / 2, - d / 2 + tf ], [ - b + tw / 2, - d / 2 + tf ]], voids: [] };

		}

		case 'IfcTrapeziumProfileDef': {

			const bx = v( 'BottomXDim' ), tx = v( 'TopXDim' ), h = v( 'YDim' ), off = v( 'TopXOffset' );
			return { outer: [[ - bx / 2, - h / 2 ], [ bx / 2, - h / 2 ], [ - bx / 2 + off + tx, h / 2 ], [ - bx / 2 + off, h / 2 ]], voids: [] };

		}

		case 'IfcArbitraryClosedProfileDef':
			return { outer: curvePoints( profile.OuterCurve ), voids: [] };
		case 'IfcArbitraryProfileDefWithVoids':
			return { outer: curvePoints( profile.OuterCurve ), voids: ( profile.InnerCurves ?? [] ).map( curvePoints ) };
		case 'IfcDerivedProfileDef': {

			const parent = profileOutline( profile.ParentProfile );
			const op = profile.Operator;
			const origin = op?.LocalOrigin?.Coordinates ?? [ 0, 0 ];
			const axis = op?.Axis1?.DirectionRatios ?? [ 1, 0 ];
			const scale = op?.Scale ?? 1;
			const len = Math.hypot( axis[ 0 ], axis[ 1 ] ) || 1;
			const [ c, s ] = [ axis[ 0 ] / len, axis[ 1 ] / len ];
			const mirrored = profile.isA() === 'IfcMirroredProfileDef' || ( op?.Axis2 && op.Axis2.DirectionRatios[ 1 ] < 0 );
			const f = ( [ x, y ] ) => {

				const my = mirrored ? - y : y;
				return [ origin[ 0 ] + scale * ( c * x - s * my ), origin[ 1 ] + scale * ( s * x + c * my ) ];

			};

			return { outer: parent.outer.map( f ), voids: parent.voids.map( ( ring ) => ring.map( f ) ) };

		}

		case 'IfcCompositeProfileDef': {

			const parts = profile.Profiles.map( profileOutline );
			return { outer: parts[ 0 ]?.outer ?? [], voids: parts[ 0 ]?.voids ?? [], parts };

		}

		default:
			return { outer: [], voids: [] };

	}

}

// --- Reading --------------------------------------------------------------------

/** Who uses a profile: material profiles, solids, derived/composite profiles. */
export function profileUsers( file, profile ) {

	return inverse( file, profile ).map( ref );

}

export function describeProfile( file, profile ) {

	return {
		...ref( profile ),
		profileType: Element.get( profile, 'ProfileType' ),
		parameters: parametersOf( profile ),
		outline: profileOutline( profile ),
		users: profileUsers( file, profile ),
	};

}

export function listProfiles( file ) {

	return byType( file, 'IfcProfileDef' ).map( ( p ) => ( {
		...ref( p ),
		profileType: Element.get( p, 'ProfileType' ),
		parameters: parametersOf( p ),
		users: inverse( file, p ).length,
	} ) );

}

// --- Writing --------------------------------------------------------------------

function editValues( profile, values = {} ) {

	for ( const [ name, value ] of Object.entries( values ) ) {

		if ( ! DIMENSIONS.has( name ) && name !== 'ProfileName' && name !== 'ProfileType' ) throw new Error( `${ name } is not a profile dimension` );
		profile[ name ] = value === '' ? null : value;

	}

}

export function createParameterized( file, { ifcClass = 'IfcRectangleProfileDef', name = null, values = {}, profileType = 'AREA' } = {} ) {

	if ( ! PROFILE_CLASSES[ ifcClass ] ) throw new Error( `${ ifcClass } is not a parameterized profile class` );
	const profile = ProfileAPI.addParameterizedProfile( file, ifcClass, { profileType } );
	if ( name ) profile.ProfileName = name;
	// Sensible defaults so the profile is valid before it is edited: 100 mm.
	const k = 0.1 / unitScale( file );
	for ( const dim of PROFILE_CLASSES[ ifcClass ].required ) {

		if ( values[ dim ] == null ) values[ dim ] = /Thickness/.test( dim ) ? k / 10 : ( dim === 'Girth' ? k / 4 : ( dim === 'TopXOffset' ? 0 : k ) );

	}

	editValues( profile, values );
	return profile;

}

/** From a catalogue key (IPE200, HEA300, SHS100x100x5, CHS114.3x5…). */
export function createFromCatalogue( file, key ) {

	const entry = CATALOGUE.find( ( e ) => e.key.toUpperCase() === String( key ).toUpperCase() );
	if ( ! entry ) throw new Error( `No catalogue profile ${ key }` );
	const k = 0.001 / unitScale( file );
	const values = Object.fromEntries( Object.entries( entry.values ).map( ( [ n, v ] ) => [ n, v * k ] ) );
	return createParameterized( file, { ifcClass: entry.ifcClass, name: entry.key, values } );

}

/** Arbitrary closed profile from [[x, y]…], optionally with void rings. */
export function createArbitrary( file, { name = null, points, voids = [], profileType = 'AREA' } ) {

	if ( ! Array.isArray( points ) || points.length < 3 ) throw new Error( 'An arbitrary profile needs at least 3 points' );
	const outer = polyCurve( file, points );
	if ( voids.length ) {

		return file.create( 'IfcArbitraryProfileDefWithVoids', { ProfileType: profileType, ProfileName: name, OuterCurve: outer, InnerCurves: voids.map( ( ring ) => polyCurve( file, ring ) ) } );

	}

	return file.create( 'IfcArbitraryClosedProfileDef', { ProfileType: profileType, ProfileName: name, OuterCurve: outer } );

}

/** Replace the outline of an arbitrary profile. */
export function editArbitrary( file, profile, { points, voids = null } ) {

	if ( ! profile.isA( 'IfcArbitraryClosedProfileDef' ) ) throw new Error( 'Not an arbitrary profile' );
	const old = profile.OuterCurve;
	profile.OuterCurve = polyCurve( file, points );
	removeIfOrphan( file, old );
	if ( voids && profile.isA( 'IfcArbitraryProfileDefWithVoids' ) ) {

		const olds = profile.InnerCurves;
		profile.InnerCurves = voids.map( ( ring ) => polyCurve( file, ring ) );
		for ( const curve of olds ) removeIfOrphan( file, curve );

	}

	return profile;

}

function removeIfOrphan( file, entity ) {

	if ( entity && inverse( file, entity ).length === 0 ) ElementUtil.removeDeep2( file, entity );

}

/** A derived profile: the parent moved, rotated (degrees), scaled and/or mirrored. */
export function createDerived( file, { parent, name = null, offset = [ 0, 0 ], rotation = 0, scale = 1, mirror = false } ) {

	const source = need( file, parent, 'IfcProfileDef' );
	const a = rotation * Math.PI / 180;
	const operator = file.create( mirror ? 'IfcCartesianTransformationOperator2DnonUniform' : 'IfcCartesianTransformationOperator2D', {
		Axis1: file.create( 'IfcDirection', { DirectionRatios: [ Math.cos( a ), Math.sin( a ) ] } ),
		Axis2: file.create( 'IfcDirection', { DirectionRatios: mirror ? [ Math.sin( a ), - Math.cos( a ) ] : [ - Math.sin( a ), Math.cos( a ) ] } ),
		LocalOrigin: file.create( 'IfcCartesianPoint', { Coordinates: offset } ),
		Scale: scale,
		...( mirror ? { Scale2: scale } : {} ),
	} );
	return file.create( 'IfcDerivedProfileDef', { ProfileType: source.ProfileType, ProfileName: name, ParentProfile: source, Operator: operator, Label: mirror ? 'MIRRORED' : null } );

}

export function createComposite( file, { name = null, profiles } ) {

	const parts = profiles.map( ( id ) => need( file, id, 'IfcProfileDef' ) );
	if ( parts.length < 2 ) throw new Error( 'A composite profile needs at least 2 profiles' );
	return file.create( 'IfcCompositeProfileDef', { ProfileType: parts[ 0 ].ProfileType, ProfileName: name, Profiles: parts } );

}

export function editProfile( file, profile, { name, values } = {} ) {

	if ( name !== undefined ) profile.ProfileName = name;
	if ( values ) editValues( profile, values );
	return profile;

}

export function copyProfile( file, profile, { name } = {} ) {

	const copy = ProfileAPI.copyProfile( file, profile );
	if ( name ) copy.ProfileName = name;
	return copy;

}

/** Point every user of `from` at `to` (swap a profile everywhere). */
export function replaceProfile( file, from, to ) {

	let count = 0;
	for ( const user of inverse( file, from ) ) {

		if ( user.id() === to.id() ) continue;
		ElementUtil.replaceAttribute( user, from, to );
		count ++;

	}

	return count;

}

export function removeProfile( file, profile, { force = false } = {} ) {

	const users = inverse( file, profile );
	if ( users.length && ! force ) throw new Error( `${ profile.ProfileName ?? '#' + profile.id() } is used ${ users.length } time(s)` );
	ProfileAPI.removeProfile( file, profile );

}
