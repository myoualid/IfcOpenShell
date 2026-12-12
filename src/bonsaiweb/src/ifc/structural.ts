// This file was generated with the assistance of an AI coding tool.
//
// The structural analysis model of an IFC file: read it as plain data, and
// edit its load cases, loads and supports. It uses ifcopenshell
// api/structural and util/structural. Local code stands in for the functions
// that fail in the JavaScript build of ifcopenshell (src/structural/README.md
// lists them). The package loads this module by dynamic import.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { guid as guids } from '@aeco-dev/ifcopenshell';
import { editAttributes } from '@aeco-dev/ifcopenshell/api/attribute';
import { assignGroup, unassignGroup } from '@aeco-dev/ifcopenshell/api/group';
import {
	addStructuralActivity, addStructuralLoad, addStructuralLoadCase, addStructuralLoadCombination, assignStructuralLoadCombination, assignStructuralLoadGroup,
	editStructuralBoundaryCondition, editStructuralLoad, editStructuralLoadCase, removeStructuralActivity, removeStructuralBoundaryCondition, removeStructuralLoadGroup,
	unassignStructuralLoadGroup,
} from '@aeco-dev/ifcopenshell/api/structural';
import { getPlacement } from '@aeco-dev/ifcopenshell/util/placement';
import { getActivityItem, getBuildingElements, getItemActivities, getMemberConnections, getModelLoadGroups } from '@aeco-dev/ifcopenshell/util/structural';
import { getPset } from '@aeco-dev/ifcopenshell/util/element';
import { calculateUnitScale, getProjectUnit, getUnitSymbol } from '@aeco-dev/ifcopenshell/util/unit';
import type { Vec3 } from '../context/types.js';
import type {
	Dof, Fixity, LoadCase, LoadCombination, LoadKind, LoadValues, MaterialProperties, SectionProperties, StructuralLoad, StructuralMember, StructuralModel, StructuralNode,
	StructuralReaction, StructuralResult,
} from '../structural/types.js';
import { asEntities, asEntity, asNumber, asNumbers, asString } from './values.js';

type Matrix = number[][];

const DOFS = [ 'TranslationalStiffnessX', 'TranslationalStiffnessY', 'TranslationalStiffnessZ', 'RotationalStiffnessX', 'RotationalStiffnessY', 'RotationalStiffnessZ' ];
const LOAD_CLASSES: Record<LoadKind, { action: string, load: string }> = {
	point: { action: 'IfcStructuralPointAction', load: 'IfcStructuralLoadSingleForce' },
	line: { action: 'IfcStructuralLinearAction', load: 'IfcStructuralLoadLinearForce' },
	area: { action: 'IfcStructuralPlanarAction', load: 'IfcStructuralLoadPlanarForce' },
};

// the attributes of an entity; an attribute that the class does not have throws
const one = ( entity: EntityInstance | null, name: string ): EntityInstance | null => ( entity ? asEntity( entity.get( name ) ) : null );
const many = ( entity: EntityInstance | null, name: string ): EntityInstance[] => ( entity ? asEntities( entity.get( name ) ) : [] );
const text = ( entity: EntityInstance | null, name: string ): string => ( entity ? asString( entity.get( name ) ) : '' );
const guid = ( entity: EntityInstance | null ): string => text( entity, 'GlobalId' );
const unique = <T>( items: T[] ): T[] => [ ...new Set( items ) ];

function byGuid( file: File, id: string, ifcClass: string ): EntityInstance {

	let entity: EntityInstance | null = null;
	try {

		entity = file.byGuid( id );

	} catch {

		// not in this file

	}

	if ( ! entity || ! entity.isA( ifcClass ) ) throw new Error( `no ${ ifcClass } with GlobalId ${ id }` );
	return entity;

}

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

const distance = ( a: Vec3, b: Vec3 ): number => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );
const length = ( points: Vec3[] ): number => points.slice( 1 ).reduce( ( sum, point, i ) => sum + distance( points[ i ]!, point ), 0 );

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

/** Replaces util.structural.get_model_items: it fails in the JavaScript build. */
const modelItems = ( model: EntityInstance ): EntityInstance[] => unique( model.inverse( 'IsGroupedBy' ).flatMap( ( rel ) => many( rel, 'RelatedObjects' ).filter( ( item ) => item.isA( 'IfcStructuralItem' ) ) ) );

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

	for ( const key of [ 'DisplacementX', 'DisplacementY', 'DisplacementZ' ] ) if ( values[ key ] !== undefined ) values[ key ] = values[ key ]! * scale;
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

const isGroup = ( entity: EntityInstance, type: string ): boolean => entity.isA( 'IfcStructuralLoadGroup' ) && entity.get( 'PredefinedType' ) === type;
const groupsAbove = ( entity: EntityInstance ): EntityInstance[] => entity.inverse( 'HasAssignments' ).filter( ( rel ) => rel.isA( 'IfcRelAssignsToGroup' ) ).flatMap( ( rel ) => one( rel, 'RelatingGroup' ) ?? [] );
const groupContents = ( group: EntityInstance ): EntityInstance[] => group.inverse( 'IsGroupedBy' ).flatMap( ( rel ) => many( rel, 'RelatedObjects' ) );

/**
 * The factor of each load case of a combination, through its load groups.
 * Replaces util.structural.get_combination_factors: it fails in the
 * JavaScript build.
 */
function combinationFactors( group: EntityInstance, factor = 1, factors = new Map<EntityInstance, number>() ): Map<EntityInstance, number> {

	for ( const rel of group.inverse( 'IsGroupedBy' ) ) {

		const f = factor * ( rel.isA( 'IfcRelAssignsToGroupByFactor' ) ? asNumber( rel.get( 'Factor' ), 1 ) : 1 );
		for ( const item of many( rel, 'RelatedObjects' ) ) {

			if ( isGroup( item, 'LOAD_CASE' ) ) factors.set( item, ( factors.get( item ) ?? 0 ) + f );
			else if ( item.isA( 'IfcStructuralLoadGroup' ) ) combinationFactors( item, f, factors );

		}

	}

	return factors;

}

/**
 * The load cases of an activity or a load group, through the load groups
 * above it. Replaces util.structural.get_activity_load_cases: it fails in the
 * JavaScript build.
 */
function casesOf( entity: EntityInstance ): EntityInstance[] {

	const cases: EntityInstance[] = [];
	const seen = new Set<EntityInstance>();
	const groups = groupsAbove( entity );
	while ( groups.length ) {

		const group = groups.shift()!;
		if ( seen.has( group ) || ! group.isA( 'IfcStructuralLoadGroup' ) || group.isA( 'IfcStructuralResultGroup' ) ) continue;
		seen.add( group );
		if ( group.get( 'PredefinedType' ) === 'LOAD_CASE' ) cases.push( group );
		else groups.push( ...groupsAbove( group ) );

	}

	return cases;

}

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

	const items = modelItems( model );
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
			size: kind === 'curve' ? length( points ) : area( points ),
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
		factors: Object.fromEntries( [ ...combinationFactors( group ) ].map( ( [ item, factor ] ) => [ guid( item ), factor ] ) ),
		purpose: text( group, 'Purpose' ),
	} ) );
	// the load cases and load groups of the model, then the cases that only a combination names
	const caseGroups = unique( [ ...groups.filter( ( group ) => ! combinationGroups.includes( group ) ), ...combinationGroups.flatMap( ( group ) => [ ...combinationFactors( group ).keys() ] ) ] );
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
			cases: casesOf( action ).map( guid ),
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

/** The analysis models of a file. */
export function readStructural( file: File ): StructuralModel[] {

	const scale = calculateUnitScale( file );
	return file.byType( 'IfcStructuralAnalysisModel' ).map( ( model ) => readModel( file, model, scale ) );

}

// THE EDITS

/** Adds a load case to an analysis model. Returns its GlobalId. */
export function addLoadCase( file: File, modelId: string, { name = 'Load case', actionType = 'NOTDEFINED', actionSource = 'NOTDEFINED' }: Partial<Pick<LoadCase, 'name' | 'actionType' | 'actionSource'>> = {} ): string {

	const model = byGuid( file, modelId, 'IfcStructuralAnalysisModel' );
	const loadCase = addStructuralLoadCase( file, { name, actionType, actionSource } );
	assignStructuralLoadGroup( file, [ loadCase ], model );
	return guid( loadCase );

}

/** Renames a load case, or changes its action type or source. */
export function editLoadCase( file: File, caseId: string, changes: Partial<Pick<LoadCase, 'name' | 'actionType' | 'actionSource'>> ): void {

	const attributes: Record<string, string> = {};
	if ( changes.name !== undefined ) attributes.Name = changes.name;
	if ( changes.actionType !== undefined ) attributes.ActionType = changes.actionType;
	if ( changes.actionSource !== undefined ) attributes.ActionSource = changes.actionSource;
	editStructuralLoadCase( file, byGuid( file, caseId, 'IfcStructuralLoadCase' ), attributes );

}

/** Removes from a group what is only in this load case: loads, and load groups with their loads. */
function clearGroup( file: File, group: EntityInstance, loadCase: EntityInstance ): void {

	for ( const item of groupContents( group ) ) {

		const only = casesOf( item ).every( ( other ) => other === loadCase );
		if ( only && item.isA( 'IfcStructuralActivity' ) ) removeStructuralActivity( file, item );
		else if ( only && isGroup( item, 'LOAD_GROUP' ) ) {

			clearGroup( file, item, loadCase );
			unassignGroup( file, [ item ], group );
			for ( const model of item.inverse( 'LoadGroupFor' ) ) unassignStructuralLoadGroup( file, [ item ], model );
			file.remove( item );

		} else unassignGroup( file, [ item ], group );

	}

}

/**
 * Removes a load case, the loads and load groups that are only in it, and its
 * place in each combination. Replaces
 * api.structural.remove_structural_load_case: it fails in the JavaScript
 * build.
 */
export function removeLoadCase( file: File, caseId: string ): void {

	const loadCase = byGuid( file, caseId, 'IfcStructuralLoadGroup' );
	clearGroup( file, loadCase, loadCase );
	for ( const group of groupsAbove( loadCase ) ) unassignGroup( file, [ loadCase ], group );
	for ( const model of loadCase.inverse( 'LoadGroupFor' ) ) unassignStructuralLoadGroup( file, [ loadCase ], model );
	file.remove( loadCase );

}

/** Adds a load combination to an analysis model: the factor of each load case, by GlobalId. Returns its GlobalId. */
export function addLoadCombination( file: File, modelId: string, { name = 'Combination', purpose = '', factors }: { name?: string, purpose?: string, factors: Record<string, number> } ): string {

	const model = byGuid( file, modelId, 'IfcStructuralAnalysisModel' );
	const combination = addStructuralLoadCombination( file, { name, ...( purpose ? { purpose } : {} ) } );
	for ( const [ id, factor ] of Object.entries( factors ) ) assignStructuralLoadCombination( file, byGuid( file, id, 'IfcStructuralLoadGroup' ), combination, { factor } );
	assignStructuralLoadGroup( file, [ combination ], model );
	return guid( combination );

}

/** Removes a load combination. Its load cases stay. */
export function removeLoadCombination( file: File, combinationId: string ): void {

	const combination = byGuid( file, combinationId, 'IfcStructuralLoadGroup' );
	for ( const model of combination.inverse( 'LoadGroupFor' ) ) unassignStructuralLoadGroup( file, [ combination ], model );
	removeStructuralLoadGroup( file, combination );

}

/**
 * Adds a load to a node or a member, in a load case: a point load on a node, a
 * line load on a curve member, an area load on a surface member. The values
 * are in the units of the file, in the axes of the world. Returns the GlobalId
 * of the action.
 */
export function addLoad( file: File, { caseId, on, values, name = '' }: { caseId: string, on: string, values: LoadValues, name?: string } ): string {

	const loadCase = byGuid( file, caseId, 'IfcStructuralLoadGroup' );
	const item = byGuid( file, on, 'IfcStructuralItem' );
	const kind: LoadKind = item.isA( 'IfcStructuralCurveMember' ) ? 'line' : item.isA( 'IfcStructuralSurfaceMember' ) ? 'area' : 'point';
	const classes = LOAD_CLASSES[ kind ];
	const load = addStructuralLoad( file, { name: name || text( loadCase, 'Name' ) || 'Load', ifcClass: classes.load } );
	editStructuralLoad( file, load, values );
	const action = addStructuralActivity( file, load, item, {
		ifcClass: classes.action,
		globalOrLocal: 'GLOBAL_COORDS',
		...( kind === 'point' ? {} : { predefinedType: 'CONST' } ),
	} );
	if ( name ) editAttributes( file, action, { Name: name } );
	assignGroup( file, [ action ], loadCase );
	return guid( action );

}

/** Changes the values of a load. */
export function editLoad( file: File, loadId: string, values: LoadValues ): void {

	const load = one( byGuid( file, loadId, 'IfcStructuralAction' ), 'AppliedLoad' );
	if ( ! load || load.isA( 'IfcStructuralLoadConfiguration' ) ) throw new Error( 'a load that changes along the member cannot be edited here' );
	editStructuralLoad( file, load, values );

}

/** Removes a load. */
export function removeLoad( file: File, loadId: string ): void {

	removeStructuralActivity( file, byGuid( file, loadId, 'IfcStructuralAction' ) );

}

const supportName = ( fixity: Fixity ): string => ( fixity.every( ( value ) => value === true ) ? 'Fixed' : fixity.every( ( value, i ) => value === ( i < 3 ) ) ? 'Pinned' : 'Support' );

/**
 * Sets the support of a node; null frees it. A new support replaces
 * api.structural.add_structural_boundary_condition: it fails in the
 * JavaScript build.
 */
export function setSupport( file: File, nodeId: string, fixity: Fixity | null ): void {

	const node = byGuid( file, nodeId, 'IfcStructuralPointConnection' );
	let condition = one( node, 'AppliedCondition' );
	if ( ! fixity ) {

		if ( condition ) removeStructuralBoundaryCondition( file, { connection: node } );
		return;

	}

	if ( ! condition?.isA( 'IfcBoundaryNodeCondition' ) ) {

		if ( condition ) removeStructuralBoundaryCondition( file, { connection: node } );
		condition = file.create( 'IfcBoundaryNodeCondition' );
		editAttributes( file, node, { AppliedCondition: condition } );

	}

	const attributes = Object.fromEntries( DOFS.map( ( key, i ) => {

		const value = fixity[ i ]!;
		return [ key, typeof value === 'number' ? { type: i < 3 ? 'IfcLinearStiffnessMeasure' : 'IfcRotationalStiffnessMeasure', value } : { type: 'IfcBoolean', value } ];

	} ) );
	editStructuralBoundaryCondition( file, condition, attributes );
	editAttributes( file, condition, { Name: supportName( fixity ) } );

}

const newGuid = (): string => guids.new();

/** Each entity of the results of an analysis model: the groups, the reactions, their loads and their relationships. */
function resultEntities( group: EntityInstance, out: Set<EntityInstance> ): Set<EntityInstance> {

	out.add( group );
	for ( const rel of group.inverse( 'IsGroupedBy' ) ) {

		out.add( rel );
		for ( const item of many( rel, 'RelatedObjects' ) ) {

			if ( item.isA( 'IfcStructuralResultGroup' ) ) resultEntities( item, out );
			else if ( item.isA( 'IfcStructuralReaction' ) ) {

				out.add( item );
				for ( const connect of item.inverse( 'AssignedToStructuralItem' ) ) out.add( connect );
				const load = one( item, 'AppliedLoad' );
				if ( load ) {

					out.add( load );
					for ( const value of load.isA( 'IfcStructuralLoadConfiguration' ) ? many( load, 'Values' ) : [] ) out.add( value );

				}

			}

		}

	}

	return out;

}

/**
 * Writes results into an analysis model, in place of its results: a result
 * group for each load case or combination, with the internal forces and the
 * displacements along each member and the support reactions. A result for
 * something that is not a load group of the file (an envelope) is left out.
 */
export function writeResults( file: File, modelId: string, results: StructuralResult[] ): void {

	const model = byGuid( file, modelId, 'IfcStructuralAnalysisModel' );
	const scale = calculateUnitScale( file );
	const old = new Set<EntityInstance>();
	for ( const group of many( model, 'HasResults' ) ) resultEntities( group, old );
	editAttributes( file, model, { HasResults: null } );
	file.batch();
	for ( const entity of old ) file.remove( entity );
	file.unbatch();

	const round = ( value: number, step: number ): number => Math.round( value / step ) * step;
	const group = ( name: string, related: EntityInstance[], objectType: string | null, forGroup: EntityInstance | null ): EntityInstance => {

		const result = file.create( 'IfcStructuralResultGroup', { GlobalId: newGuid(), Name: name, ObjectType: objectType, TheoryType: 'FIRST_ORDER_THEORY', ResultForLoadGroup: forGroup, IsLinear: true } );
		if ( related.length ) file.create( 'IfcRelAssignsToGroup', { GlobalId: newGuid(), RelatedObjects: related, RelatingGroup: result } );
		return result;

	};

	const loadOf = ( reaction: StructuralReaction, values: LoadValues ): EntityInstance => {

		const attributes = Object.fromEntries( Object.entries( values ).map( ( [ key, value ] ) => [ key, /^Displacement/.test( key ) ? round( value / scale, 1e-7 ) : round( value, 0.01 ) ] ) );
		return file.create( reaction.kind === 'displacement' ? 'IfcStructuralLoadSingleDisplacement' : 'IfcStructuralLoadSingleForce', attributes );

	};

	const roots: EntityInstance[] = [];
	for ( const result of results ) {

		const forGroup = file.byType( 'IfcStructuralLoadGroup' ).find( ( item ) => guid( item ) === result.for ) ?? null;
		if ( ! forGroup ) continue;
		const parts: Record<string, EntityInstance[]> = { INTERNAL_FORCE: [], GLOBAL_DISPLACEMENT: [], SUPPORT_REACTION: [] };
		for ( const reaction of result.reactions ) {

			const item = file.byType( 'IfcStructuralItem' ).find( ( entity ) => guid( entity ) === reaction.on );
			if ( ! item ) continue;
			const member = reaction.at.length > 0;
			const load = member
				? file.create( 'IfcStructuralLoadConfiguration', { Name: reaction.name, Values: reaction.values.map( ( values ) => loadOf( reaction, values ) ), Locations: reaction.at.map( ( at ) => [ round( at / scale, 1e-6 ) ] ) } )
				: loadOf( reaction, reaction.values[ 0 ] ?? {} );
			const entity = file.create( member ? 'IfcStructuralCurveReaction' : 'IfcStructuralPointReaction', {
				GlobalId: newGuid(), Name: reaction.name, GlobalOrLocal: reaction.global ? 'GLOBAL_COORDS' : 'LOCAL_COORDS', AppliedLoad: load, ...( member ? { PredefinedType: 'DISCRETE' } : {} ),
			} );
			file.create( 'IfcRelConnectsStructuralActivity', { GlobalId: newGuid(), RelatingElement: item, RelatedStructuralActivity: entity } );
			parts[ ! member ? 'SUPPORT_REACTION' : reaction.kind === 'displacement' ? 'GLOBAL_DISPLACEMENT' : 'INTERNAL_FORCE' ]!.push( entity );

		}

		const name = text( forGroup, 'Name' );
		roots.push( group( `Results for ${ name }`, [
			group( `Internal forces for ${ name }`, parts.INTERNAL_FORCE!, 'INTERNAL_FORCE', null ),
			group( `Displacements for ${ name }`, parts.GLOBAL_DISPLACEMENT!, 'GLOBAL_DISPLACEMENT', null ),
			group( `Support reactions for ${ name }`, parts.SUPPORT_REACTION!, 'SUPPORT_REACTION', null ),
		], null, forGroup ) );

	}

	editAttributes( file, model, { HasResults: roots } );

}
