// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { getPset } from '../../util/element.js';
import { getPlacement } from '../../util/placement.js';
import { getActivityItem, getActivityLoadCases, getBuildingElements, getCombinationFactors, getItemActivities, getMemberConnections, getModelItems, getModelLoadCases, getModelLoadGroups } from '../../util/structural.js';
import { calculateUnitScale, getProjectUnit, getUnitSymbol } from '../../util/unit.js';
import { asEntities, asEntity, asNumber, asNumbers, asString } from '../shared/values.js';
import { type Vec3, distance } from '../shared/vectors.js';

/**
 * The six degrees of freedom of a support, in the order of IFC: three
 * translations, then three rotations. true holds the node, false frees it, a
 * number is a spring stiffness in the units of the file.
 */
export type Fixity = [ Dof, Dof, Dof, Dof, Dof, Dof ];

/** One degree of freedom of a support. */
export type Dof = boolean | number;

/** A node: an IfcStructuralPointConnection. */
export interface StructuralNode {
	id: string;
	name: string;
	/** where it is, in metres */
	at: Vec3;
	/** its support (IfcBoundaryNodeCondition), or null when it is free */
	support: { name: string, fixity: Fixity } | null;
}

/** A member: an IfcStructuralCurveMember, or an IfcStructuralSurfaceMember. */
export interface StructuralMember {
	id: string;
	name: string;
	kind: 'curve' | 'surface';
	/** its PredefinedType: RIGID_JOINED_MEMBER, SHELL… */
	type: string;
	/** the line of a curve member (two or more points), or the outline of a surface member, in metres */
	points: Vec3[];
	/** the length of a curve member, or the area of a surface member, in metres */
	size: number;
	/** the GlobalIds of its nodes */
	nodes: string[];
	/** the name of its profile, or the thickness of a surface member, as text */
	section: string;
	material: string;
	/** the GlobalIds of the building elements that it stands for (IfcRelAssignsToProduct) */
	elements: string[];
	/** the Axis of a curve member: the direction of its local z axis, or null when the file gives none */
	axis: Vec3 | null;
	/** what the analysis needs of the profile of a curve member, or null when the file has no profile that Bonsai Web knows */
	sectionProperties: SectionProperties | null;
	/** what the analysis needs of the material, or null when the file gives no Young's modulus */
	materialProperties: MaterialProperties | null;
	/** the moment hinges of a curve member at its start and at its end: a PIN_JOINED_MEMBER, or a connection that frees the rotations */
	releases: [ boolean, boolean ];
}

/**
 * The properties of a profile, from its dimensions, in metres. The depth is
 * along the local z axis of the member, the width along its local y axis.
 */
export interface SectionProperties {
	/** IfcIShapeProfileDef, IfcRectangleHollowProfileDef… */
	shape: string;
	depth: number;
	width: number;
	/** the area, in m² */
	area: number;
	/** the second moments of area about the local y and z axes, and the torsion constant, in m⁴ */
	iy: number;
	iz: number;
	j: number;
	/** the elastic section moduli about the local y and z axes, in m³ */
	wy: number;
	wz: number;
	/** the plastic section moduli about the local y and z axes, in m³ */
	plasticY: number;
	plasticZ: number;
	/** the outline, for a paint area, in metres */
	perimeter: number;
}

/** The properties of a material in the force unit of the file and metres: a modulus in force/m², a weight in force/m³. */
export interface MaterialProperties {
	youngModulus: number;
	shearModulus: number;
	/** the weight of one cubic metre (the mass density times g), or 0 */
	weight: number;
	/** the yield stress (Pset_MaterialSteel), or 0 */
	yieldStress: number;
}

/** A load case or a load group: an IfcStructuralLoadGroup. */
export interface LoadCase {
	id: string;
	name: string;
	/** LOAD_CASE, LOAD_GROUP… */
	type: string;
	/** PERMANENT_G, VARIABLE_Q… */
	actionType: string;
	/** DEAD_LOAD_G, WIND_W… */
	actionSource: string;
	/** the factors of the self weight of the members, along X, Y and Z (SelfWeightCoefficients), or null */
	selfWeight: Vec3 | null;
}

/** A load combination: the factor of each load case. */
export interface LoadCombination {
	id: string;
	name: string;
	/** the GlobalId of each load case, and its factor */
	factors: Record<string, number>;
	/** ULS, SLS… (Purpose), or '' */
	purpose: string;
}

/** The values of a load or of a result: IFC attribute names (ForceZ, LinearForceZ, MomentY, DisplacementZ…) and their numbers. */
export type LoadValues = Record<string, number>;

/** The kinds of load that addLoad() makes. */
export type LoadKind = 'point' | 'line' | 'area';

/** A load on a node or a member: an IfcStructuralAction. */
export interface StructuralLoad {
	id: string;
	name: string;
	/** a point load (on a node or a curve), a line load (on a curve), or an area load (on a surface) */
	kind: LoadKind;
	/** the GlobalId of the node or member it acts on, or '' */
	on: string;
	/** the GlobalIds of the load cases it is in */
	cases: string[];
	/** in the axes of the world (GLOBAL_COORDS), or of the member */
	global: boolean;
	/** the IFC class of the load: IfcStructuralLoadSingleForce, IfcStructuralLoadLinearForce… */
	loadClass: string;
	/** the values; for a load that changes along a member, the values at its first point */
	values: LoadValues;
}

/** The results of one load case on one node or member: an IfcStructuralReaction. */
export interface StructuralReaction {
	id: string;
	name: string;
	/** the GlobalId of the node or member, or '' */
	on: string;
	/** 'force' for forces and moments, 'displacement' for displacements and rotations */
	kind: 'force' | 'displacement';
	global: boolean;
	/** the places along a member, in metres from its start; empty for a node */
	at: number[];
	/** the values at each place: one for a node */
	values: LoadValues[];
	/** in an envelope: for each place, the GlobalId of the combination that gives each value */
	from?: Record<string, string>[];
}

/** The results of a load case or a combination: an IfcStructuralResultGroup. */
export interface StructuralResult {
	id: string;
	name: string;
	/** the GlobalId of the load case or combination, or '' */
	for: string;
	/** FIRST_ORDER_THEORY, SECOND_ORDER_THEORY… */
	theory: string;
	reactions: StructuralReaction[];
}

/** An analysis model: an IfcStructuralAnalysisModel and all it has. */
export interface StructuralModel {
	id: string;
	name: string;
	/** LOADING_3D, IN_PLANE_LOADING_2D… */
	type: string;
	nodes: StructuralNode[];
	members: StructuralMember[];
	/** the load cases and load groups that load the model */
	cases: LoadCase[];
	combinations: LoadCombination[];
	loads: StructuralLoad[];
	results: StructuralResult[];
	/** the symbols of the force and length units of the file, for its loads and results: 'N' and 'm', 'lbf' and 'in'… */
	units: { force: string, length: string };
}

type Matrix = number[][];

/** @internal */
export const DOFS = [ 'TranslationalStiffnessX', 'TranslationalStiffnessY', 'TranslationalStiffnessZ', 'RotationalStiffnessX', 'RotationalStiffnessY', 'RotationalStiffnessZ' ];
/** @internal */
export const LOAD_CLASSES: Record<LoadKind, { action: string, load: string }> = {
	point: { action: 'IfcStructuralPointAction', load: 'IfcStructuralLoadSingleForce' },
	line: { action: 'IfcStructuralLinearAction', load: 'IfcStructuralLoadLinearForce' },
	area: { action: 'IfcStructuralPlanarAction', load: 'IfcStructuralLoadPlanarForce' },
};

// the attributes of an entity; an attribute that the class does not have throws
/** @internal */
export const one = ( entity: EntityInstance | null, name: string ): EntityInstance | null => ( entity ? asEntity( entity.get( name ) ) : null );
/** @internal */
export const many = ( entity: EntityInstance | null, name: string ): EntityInstance[] => ( entity ? asEntities( entity.get( name ) ) : [] );
/** @internal */
export const text = ( entity: EntityInstance | null, name: string ): string => ( entity ? asString( entity.get( name ) ) : '' );
/** @internal */
export const guid = ( entity: EntityInstance | null ): string => text( entity, 'GlobalId' );
const unique = <T>( items: T[] ): T[] => [ ...new Set( items ) ];

// THE GEOMETRY: the topology of each item, placed, in metres

const IDENTITY: Matrix = [[ 1, 0, 0, 0 ], [ 0, 1, 0, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ]];
const apply = ( m: Matrix, [ x = 0, y = 0, z = 0 ]: number[], scale: number ): Vec3 => [ 0, 1, 2 ].map( ( i ) => ( m[ i ]![ 0 ]! * x + m[ i ]![ 1 ]! * y + m[ i ]![ 2 ]! * z + m[ i ]![ 3 ]! ) * scale ) as Vec3;

function placementOf( item: EntityInstance ): Matrix {

	const placement = one( item, 'ObjectPlacement' );
	return placement ? getPlacement( { placement } ) as Matrix : IDENTITY;

}

const vertex = ( v: EntityInstance | null ): number[] | null => {

	const point = one( v, 'VertexGeometry' );
	return point ? asNumbers( point.get( 'Coordinates' ) ) : null;

};

function edgeEnds( edge: EntityInstance ): number[][] {

	if ( edge.isA( 'IfcOrientedEdge' ) ) {

		const element = one( edge, 'EdgeElement' );
		const ends = element ? edgeEnds( element ) : [];
		return edge.get( 'Orientation' ) === false ? ends.reverse() : ends;

	}

	return [ vertex( one( edge, 'EdgeStart' ) ), vertex( one( edge, 'EdgeEnd' ) ) ].filter( ( p ): p is number[] => p !== null );

}

function loopPoints( loop: EntityInstance | null ): number[][] {

	if ( loop?.isA( 'IfcPolyLoop' ) ) return many( loop, 'Polygon' ).map( ( point ) => asNumbers( point.get( 'Coordinates' ) ) );
	if ( loop?.isA( 'IfcEdgeLoop' ) ) return many( loop, 'EdgeList' ).flatMap( ( edge ) => edgeEnds( edge ).slice( 0, 1 ) );
	return [];

}

/** The points of the topology of an item, in its own coordinates. */
function topology( item: EntityInstance ): number[][] {

	for ( const representation of many( one( item, 'Representation' ), 'Representations' ) ) {

		for ( const shape of many( representation, 'Items' ) ) {

			if ( shape.isA( 'IfcVertexPoint' ) ) return [ vertex( shape ) ?? [ 0, 0, 0 ] ];
			if ( shape.isA( 'IfcEdge' ) ) return edgeEnds( shape );
			if ( shape.isA( 'IfcFace' ) ) {

				const bounds = many( shape, 'Bounds' );
				const outer = bounds.find( ( bound ) => bound.isA( 'IfcFaceOuterBound' ) ) ?? bounds[ 0 ] ?? null;
				return loopPoints( one( outer, 'Bound' ) );

			}

		}

	}

	return [];

}

const lengthOf = ( points: Vec3[] ): number => points.slice( 1 ).reduce( ( sum, point, i ) => sum + distance( points[ i ]!, point ), 0 );

/** The area of a flat outline (Newell). */
function area( points: Vec3[] ): number {

	const n: Vec3 = [ 0, 0, 0 ];
	points.forEach( ( a, i ) => {

		const b = points[ ( i + 1 ) % points.length ]!;
		n[ 0 ] += ( a[ 1 ] - b[ 1 ] ) * ( a[ 2 ] + b[ 2 ] );
		n[ 1 ] += ( a[ 2 ] - b[ 2 ] ) * ( a[ 0 ] + b[ 0 ] );
		n[ 2 ] += ( a[ 0 ] - b[ 0 ] ) * ( a[ 1 ] + b[ 1 ] );

	} );
	return Math.hypot( ...n ) / 2;

}

// THE PARTS OF THE MODEL

/** The value of a degree of freedom: an IfcBoolean, or a stiffness. */
function dof( value: EntityInstance | null ): Dof {

	const raw = value?.get( 'wrappedValue' ) ?? null;
	return typeof raw === 'number' ? raw : raw === true;

}

function supportOf( node: EntityInstance ): StructuralNode[ 'support' ] {

	const condition = one( node, 'AppliedCondition' );
	if ( ! condition?.isA( 'IfcBoundaryNodeCondition' ) ) return null;
	return { name: text( condition, 'Name' ), fixity: DOFS.map( ( key ) => dof( one( condition, key ) ) ) as Fixity };

}

function sectionOf( item: EntityInstance, scale: number ): { section: string, material: string } {

	const thickness = item.isA( 'IfcStructuralSurfaceMember' ) ? asNumber( item.get( 'Thickness' ) ) : undefined;
	const plate = thickness ? `${ Math.round( thickness * scale * 1000 ) } mm` : '';
	for ( const rel of item.inverse( 'HasAssociations' ) ) {

		if ( ! rel.isA( 'IfcRelAssociatesMaterial' ) ) continue;
		let material = one( rel, 'RelatingMaterial' );
		if ( material?.isA( 'IfcMaterialProfileSetUsage' ) ) material = one( material, 'ForProfileSet' );
		if ( material?.isA( 'IfcMaterialLayerSetUsage' ) ) material = one( material, 'ForLayerSet' );
		if ( material?.isA( 'IfcMaterialProfileSet' ) ) {

			const profile = many( material, 'MaterialProfiles' )[ 0 ] ?? null;
			return { section: text( one( profile, 'Profile' ), 'ProfileName' ) || text( material, 'Name' ), material: text( one( profile, 'Material' ), 'Name' ) };

		}

		if ( material?.isA( 'IfcMaterialLayerSet' ) ) return { section: plate, material: text( one( many( material, 'MaterialLayers' )[ 0 ] ?? null, 'Material' ), 'Name' ) || text( material, 'LayerSetName' ) };
		if ( material?.isA( 'IfcMaterial' ) ) return { section: plate, material: text( material, 'Name' ) };

	}

	return { section: plate, material: '' };

}

/** The numbers of a load entity: ForceX, LinearForceZ… */
/** Three numbers as a point or a direction, or null. */
const vec3 = ( values: number[] ): Vec3 | null => ( values.length === 3 ? [ values[ 0 ]!, values[ 1 ]!, values[ 2 ]! ] : null );
/** A direction in the axes of a placement, in the axes of the world. */
const turn = ( m: Matrix, v: Vec3 | null ): Vec3 | null => ( v ? [ 0, 1, 2 ].map( ( i ) => m[ i ]![ 0 ]! * v[ 0 ] + m[ i ]![ 1 ]! * v[ 1 ] + m[ i ]![ 2 ]! * v[ 2 ] ) as Vec3 : null );

function numbers( load: EntityInstance ): LoadValues {

	const values: LoadValues = {};
	for ( const [ key, value ] of Object.entries( load.getInfo() ) ) if ( key !== 'id' && typeof value === 'number' ) values[ key ] = value;
	return values;

}

/** A displacement in metres: the file gives it in its length unit. */
function metres( values: LoadValues, scale: number ): LoadValues {

	for ( const key of [ 'DisplacementX', 'DisplacementY', 'DisplacementZ' ] ) if ( values[ key ] !== undefined ) values[ key ] = values[ key ] * scale;
	return values;

}

/** The material of a member: the one of its profile, layer or IfcMaterial. */
function materialOf( item: EntityInstance ): EntityInstance | null {

	for ( const rel of item.inverse( 'HasAssociations' ) ) {

		if ( ! rel.isA( 'IfcRelAssociatesMaterial' ) ) continue;
		let material = one( rel, 'RelatingMaterial' );
		if ( material?.isA( 'IfcMaterialProfileSetUsage' ) ) material = one( material, 'ForProfileSet' );
		if ( material?.isA( 'IfcMaterialLayerSetUsage' ) ) material = one( material, 'ForLayerSet' );
		if ( material?.isA( 'IfcMaterialProfileSet' ) ) return one( many( material, 'MaterialProfiles' )[ 0 ] ?? null, 'Material' );
		if ( material?.isA( 'IfcMaterialLayerSet' ) ) return one( many( material, 'MaterialLayers' )[ 0 ] ?? null, 'Material' );
		if ( material?.isA( 'IfcMaterial' ) ) return material;

	}

	return null;

}

/** The profile of a member: the first of its profile set. */
function profileOf( item: EntityInstance ): EntityInstance | null {

	for ( const rel of item.inverse( 'HasAssociations' ) ) {

		let material = rel.isA( 'IfcRelAssociatesMaterial' ) ? one( rel, 'RelatingMaterial' ) : null;
		if ( material?.isA( 'IfcMaterialProfileSetUsage' ) ) material = one( material, 'ForProfileSet' );
		if ( material?.isA( 'IfcMaterialProfileSet' ) ) return one( many( material, 'MaterialProfiles' )[ 0 ] ?? null, 'Profile' );

	}

	return null;

}

/** The properties of the profiles that Bonsai Web knows, from their dimensions. */
function sectionProperties( profile: EntityInstance | null, scale: number ): SectionProperties | null {

	if ( ! profile ) return null;
	const n = ( name: string ): number => ( asNumber( profile.get( name ) ) ?? 0 ) * scale;
	const shape = profile.isA();
	if ( profile.isA( 'IfcIShapeProfileDef' ) ) {

		const [ h, b, tw, tf ] = [ n( 'OverallDepth' ), n( 'OverallWidth' ), n( 'WebThickness' ), n( 'FlangeThickness' ) ];
		const web = h - 2 * tf;
		const iy = ( b * h ** 3 - ( b - tw ) * web ** 3 ) / 12;
		const iz = ( 2 * tf * b ** 3 + web * tw ** 3 ) / 12;
		return { shape, depth: h, width: b, area: 2 * b * tf + web * tw, iy, iz, j: ( 2 * b * tf ** 3 + web * tw ** 3 ) / 3, wy: 2 * iy / h, wz: 2 * iz / b,
			plasticY: b * tf * ( h - tf ) + tw * web ** 2 / 4, plasticZ: tf * b ** 2 / 2 + web * tw ** 2 / 4, perimeter: 2 * h + 4 * b - 2 * tw };

	}

	if ( profile.isA( 'IfcRectangleHollowProfileDef' ) ) {

		const [ b, h, t ] = [ n( 'XDim' ), n( 'YDim' ), n( 'WallThickness' ) ];
		const iy = ( b * h ** 3 - ( b - 2 * t ) * ( h - 2 * t ) ** 3 ) / 12;
		const iz = ( h * b ** 3 - ( h - 2 * t ) * ( b - 2 * t ) ** 3 ) / 12;
		const middle = 2 * ( b - t + h - t );
		return { shape, depth: h, width: b, area: b * h - ( b - 2 * t ) * ( h - 2 * t ), iy, iz, j: 4 * ( ( b - t ) * ( h - t ) ) ** 2 * t / middle, wy: 2 * iy / h, wz: 2 * iz / b,
			plasticY: b * h ** 2 / 4 - ( b - 2 * t ) * ( h - 2 * t ) ** 2 / 4, plasticZ: h * b ** 2 / 4 - ( h - 2 * t ) * ( b - 2 * t ) ** 2 / 4, perimeter: 2 * ( b + h ) };

	}

	if ( profile.isA( 'IfcRectangleProfileDef' ) ) {

		const [ b, h ] = [ n( 'XDim' ), n( 'YDim' ) ];
		const [ long, short ] = [ Math.max( b, h ), Math.min( b, h ) ];
		return { shape, depth: h, width: b, area: b * h, iy: b * h ** 3 / 12, iz: h * b ** 3 / 12, j: long * short ** 3 * ( 1 / 3 - 0.21 * short / long * ( 1 - short ** 4 / ( 12 * long ** 4 ) ) ),
			wy: b * h ** 2 / 6, wz: h * b ** 2 / 6, plasticY: b * h ** 2 / 4, plasticZ: h * b ** 2 / 4, perimeter: 2 * ( b + h ) };

	}

	if ( profile.isA( 'IfcCircleHollowProfileDef' ) || profile.isA( 'IfcCircleProfileDef' ) ) {

		const d = 2 * n( 'Radius' );
		const inner = profile.isA( 'IfcCircleHollowProfileDef' ) ? d - 2 * n( 'WallThickness' ) : 0;
		const i = Math.PI * ( d ** 4 - inner ** 4 ) / 64;
		const plastic = ( d ** 3 - inner ** 3 ) / 6;
		return { shape, depth: d, width: d, area: Math.PI * ( d ** 2 - inner ** 2 ) / 4, iy: i, iz: i, j: 2 * i, wy: 2 * i / d, wz: 2 * i / d, plasticY: plastic, plasticZ: plastic, perimeter: Math.PI * d };

	}

	return null;

}

/** The stiffness and the weight of a material, in the force unit of the file and metres. */
function materialProperties( file: File, material: EntityInstance | null ): MaterialProperties | null {

	if ( ! material ) return null;
	const num = ( value: unknown ): number | undefined => ( typeof value === 'number' ? value : undefined );
	const mechanical = getPset( material, 'Pset_MaterialMechanical' ) as Record<string, unknown> | null;
	const young = num( mechanical?.YoungModulus );
	if ( ! young ) return null;
	const scale = ( type: string ): number => {

		try {

			return calculateUnitScale( file, { unitType: type } ) || 1;

		} catch {

			return 1;

		}

	};

	// a modulus in force/m²: pascals, then the force unit of the file
	const force = scale( 'FORCEUNIT' );
	const modulus = scale( 'PRESSUREUNIT' ) / force;
	const poisson = num( mechanical?.PoissonRatio ) ?? 0.3;
	const density = num( ( getPset( material, 'Pset_MaterialCommon' ) as Record<string, unknown> | null )?.MassDensity ) ?? 0;
	const yieldStress = num( ( getPset( material, 'Pset_MaterialSteel' ) as Record<string, unknown> | null )?.YieldStress ) ?? num( mechanical?.YieldStress ) ?? 0;
	return {
		youngModulus: young * modulus,
		shearModulus: ( num( mechanical?.ShearModulus ) ?? young / ( 2 * ( 1 + poisson ) ) ) * modulus,
		weight: density * scale( 'MASSDENSITYUNIT' ) * 9.81 / force,
		yieldStress: yieldStress * modulus,
	};

}

/** The moment hinges of a curve member at its two ends. */
function releasesOf( member: EntityInstance ): [ boolean, boolean ] {

	if ( text( member, 'PredefinedType' ) === 'PIN_JOINED_MEMBER' ) return [ true, true ];
	const points = topology( member );
	const ends = [ points[ 0 ], points.at( - 1 ) ];
	const free = [ false, false ] as [ boolean, boolean ];
	for ( const rel of member.inverse( 'ConnectedBy' ) ) {

		const condition = one( rel, 'AppliedCondition' );
		if ( ! condition?.isA( 'IfcBoundaryNodeCondition' ) || dof( one( condition, 'RotationalStiffnessY' ) ) !== false || dof( one( condition, 'RotationalStiffnessZ' ) ) !== false ) continue;
		const [ at ] = topology( one( rel, 'RelatedStructuralConnection' )! );
		ends.forEach( ( end, i ) => {

			if ( end && at && Math.hypot( end[ 0 ]! - at[ 0 ]!, end[ 1 ]! - at[ 1 ]!, ( end[ 2 ] ?? 0 ) - ( at[ 2 ] ?? 0 ) ) < 1e-6 ) free[ i ] = true;

		} );

	}

	return free;

}

/** The loads of a load entity, and where along a member, in metres. A configuration has many. */
function loadValues( load: EntityInstance, scale: number ): { loadClass: string, at: number[], values: LoadValues[] } {

	if ( load.isA( 'IfcStructuralLoadConfiguration' ) ) {

		const values = many( load, 'Values' );
		const locations = load.get( 'Locations' );
		return {
			loadClass: values[ 0 ]?.isA() ?? load.isA(),
			at: Array.isArray( locations ) ? locations.map( ( place ) => ( asNumbers( place )[ 0 ] ?? 0 ) * scale ) : [],
			values: values.map( ( value ) => metres( numbers( value ), scale ) ),
		};

	}

	return { loadClass: load.isA(), at: [], values: [ metres( numbers( load ), scale ) ] };

}

/** @internal */
export const isGroup = ( entity: EntityInstance, type: string ): boolean => entity.isA( 'IfcStructuralLoadGroup' ) && entity.get( 'PredefinedType' ) === type;
/** @internal */
export const groupContents = ( group: EntityInstance ): EntityInstance[] => group.inverse( 'IsGroupedBy' ).flatMap( ( rel ) => many( rel, 'RelatedObjects' ) );

const kindOf = ( action: EntityInstance ): LoadKind => ( action.isA( 'IfcStructuralPointAction' ) ? 'point' : action.isA( 'IfcStructuralCurveAction' ) ? 'line' : 'area' );

/** The reactions of a result group, through the result groups in it. */
function reactionsOf( group: EntityInstance, scale: number ): StructuralReaction[] {

	return groupContents( group ).flatMap( ( item ) => {

		if ( item.isA( 'IfcStructuralResultGroup' ) ) return reactionsOf( item, scale );
		const load = item.isA( 'IfcStructuralReaction' ) ? one( item, 'AppliedLoad' ) : null;
		if ( ! load ) return [];
		const { loadClass, at, values } = loadValues( load, scale );
		return [ {
			id: guid( item ),
			name: text( item, 'Name' ) || text( load, 'Name' ),
			on: guid( getActivityItem( item ) ),
			kind: /Displacement/.test( loadClass ) ? 'displacement' : 'force',
			global: item.get( 'GlobalOrLocal' ) === 'GLOBAL_COORDS',
			at,
			values,
		} satisfies StructuralReaction ];

	} );

}

function unitSymbol( file: File, type: string, fallback: string ): string {

	try {

		const unit = getProjectUnit( file, type );
		return unit ? getUnitSymbol( unit ) || fallback : fallback;

	} catch {

		return fallback;

	}

}

function readModel( file: File, model: EntityInstance, scale: number ): StructuralModel {

	const items = getModelItems( model );
	const nodes: StructuralNode[] = items.filter( ( item ) => item.isA( 'IfcStructuralPointConnection' ) ).map( ( node ) => {

		const [ point ] = topology( node );
		return { id: guid( node ), name: text( node, 'Name' ), at: apply( placementOf( node ), point ?? [ 0, 0, 0 ], scale ), support: supportOf( node ) };

	} );

	const members: StructuralMember[] = items.filter( ( item ) => item.isA( 'IfcStructuralMember' ) ).map( ( member ) => {

		const m = placementOf( member );
		const points = topology( member ).map( ( point ) => apply( m, point, scale ) );
		const kind = member.isA( 'IfcStructuralCurveMember' ) ? 'curve' : 'surface';
		return {
			id: guid( member ),
			name: text( member, 'Name' ),
			kind,
			type: text( member, 'PredefinedType' ),
			points,
			size: kind === 'curve' ? lengthOf( points ) : area( points ),
			nodes: getMemberConnections( member ).map( guid ),
			...sectionOf( member, scale ),
			elements: getBuildingElements( member ).map( guid ).filter( Boolean ),
			axis: kind === 'curve' ? turn( m, vec3( asNumbers( one( member, 'Axis' )?.get( 'DirectionRatios' ) ) ) ) : null,
			sectionProperties: kind === 'curve' ? sectionProperties( profileOf( member ), scale ) : null,
			materialProperties: materialProperties( file, materialOf( member ) ),
			releases: releasesOf( member ),
		};

	} );

	const groups = getModelLoadGroups( model );
	const combinationGroups = groups.filter( ( group ) => isGroup( group, 'LOAD_COMBINATION' ) );
	const combinations: LoadCombination[] = combinationGroups.map( ( group ) => ( {
		id: guid( group ),
		name: text( group, 'Name' ),
		factors: Object.fromEntries( [ ...getCombinationFactors( group ) ].map( ( [ item, factor ] ) => [ guid( item ), factor ] ) ),
		purpose: text( group, 'Purpose' ),
	} ) );
	// the load cases and load groups of the model, then the cases that only a combination names
	const caseGroups = unique( [ ...groups.filter( ( group ) => ! combinationGroups.includes( group ) ), ...getModelLoadCases( model ) ] );
	const cases: LoadCase[] = caseGroups.map( ( group ) => ( {
		id: guid( group ),
		name: text( group, 'Name' ),
		type: text( group, 'PredefinedType' ),
		actionType: text( group, 'ActionType' ),
		actionSource: text( group, 'ActionSource' ),
		selfWeight: group.isA( 'IfcStructuralLoadCase' ) ? vec3( asNumbers( group.get( 'SelfWeightCoefficients' ) ) ) : null,
	} ) );

	const loads: StructuralLoad[] = items.flatMap( ( item ) => getItemActivities( item ) ).flatMap( ( action ) => {

		const load = action.isA( 'IfcStructuralAction' ) ? one( action, 'AppliedLoad' ) : null;
		if ( ! load ) return [];
		const { loadClass, values } = loadValues( load, scale );
		return [ {
			id: guid( action ),
			name: text( action, 'Name' ) || text( load, 'Name' ),
			kind: kindOf( action ),
			on: guid( getActivityItem( action ) ),
			cases: getActivityLoadCases( action ).map( guid ),
			global: action.get( 'GlobalOrLocal' ) === 'GLOBAL_COORDS',
			loadClass,
			values: values[ 0 ] ?? {},
		} ];

	} );

	const results: StructuralResult[] = many( model, 'HasResults' ).map( ( group ) => ( {
		id: guid( group ),
		name: text( group, 'Name' ),
		for: guid( one( group, 'ResultForLoadGroup' ) ),
		theory: text( group, 'TheoryType' ),
		reactions: reactionsOf( group, scale ),
	} ) );

	return {
		id: guid( model ),
		name: text( model, 'Name' ),
		type: text( model, 'PredefinedType' ),
		nodes, members, cases, combinations, loads, results,
		units: { force: unitSymbol( file, 'FORCEUNIT', 'N' ), length: unitSymbol( file, 'LENGTHUNIT', 'm' ) },
	};

}

/**
 * The analysis models of an IFC file (IfcStructuralAnalysisModel), as plain
 * data: the nodes and their supports, the members, the load cases, the load
 * combinations, the loads and the results. Lengths are in metres; forces are in
 * the units of the file. Each item has the GlobalId of its entity. A file with
 * no analysis model gives an empty list.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listAnalysisModels } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * for ( const model of listAnalysisModels( ifc ) ) {
 *
 * 	console.log( model.name, model.nodes.length, 'nodes', model.members.length, 'members' );
 * 	for ( const load of model.loads ) console.log( load.kind, load.values, model.units.force );
 *
 * }
 * ```
 */
export function listAnalysisModels( file: File ): StructuralModel[] {

	const scale = calculateUnitScale( file );
	return file.byType( 'IfcStructuralAnalysisModel' ).map( ( model ) => readModel( file, model, scale ) );

}

/** ψ0, ψ1, ψ2 of EN 1990, table A1.1, by action source: offices for a live load, a site below 1000 m for snow. */
export const PSI: Record<string, [ number, number, number ]> = {
	LIVE_LOAD_Q: [ 0.7, 0.5, 0.3 ],
	SNOW_S: [ 0.5, 0.2, 0 ],
	WIND_W: [ 0.6, 0.2, 0 ],
	TEMPERATURE_T: [ 0.6, 0.5, 0 ],
};
export const OTHER: [ number, number, number ] = [ 0.7, 0.5, 0.3 ];
