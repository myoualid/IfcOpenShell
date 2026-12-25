// This file was generated with the assistance of an AI coding tool.

import { type EntityInstance, type File, guid as guids } from '../../core.js';
import * as attributeApi from '../../api/attribute/index.js';
import * as groupApi from '../../api/group/index.js';
import * as api from '../../api/structural/index.js';
import { calculateUnitScale } from '../../util/unit.js';
import { DOFS, type Fixity, LOAD_CLASSES, type LoadKind, type LoadValues, type StructuralReaction, type StructuralResult, guid, many, one, text } from './model.js';

// THE EDITS

/**
 * Adds a load in a load case, on a node or a member: a point load
 * (IfcStructuralLoadSingleForce) on a node, a line load
 * (IfcStructuralLoadLinearForce) on a curve member, an area load
 * (IfcStructuralLoadPlanarForce) on a surface member. Give the values by their
 * IFC names, in the units of the file, in the axes of the world. Returns the
 * load: its IfcStructuralAction.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addLoad, listAnalysisModels } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * const beam = model?.members.find( ( member ) => member.kind === 'curve' );
 * if ( model?.cases[ 0 ] && beam ) {
 *
 * 	// 5 kN/m down on the beam, if the file is in newtons
 * 	addLoad( ifc, { loadCase: ifc.byGuid( model.cases[ 0 ].id ), on: ifc.byGuid( beam.id ), values: { LinearForceZ: - 5000 } } );
 *
 * }
 * ```
 */
export function addLoad( file: File, { loadCase, on, values, name = '' }: { loadCase: EntityInstance, on: EntityInstance, values: LoadValues, name?: string } ): EntityInstance {

	const kind: LoadKind = on.isA( 'IfcStructuralCurveMember' ) ? 'line' : on.isA( 'IfcStructuralSurfaceMember' ) ? 'area' : 'point';
	const classes = LOAD_CLASSES[ kind ];
	const load = api.addStructuralLoad( file, { name: name || text( loadCase, 'Name' ) || 'Load', ifcClass: classes.load } );
	api.editStructuralLoad( file, load, values );
	const action = api.addStructuralActivity( file, load, on, {
		ifcClass: classes.action,
		globalOrLocal: 'GLOBAL_COORDS',
		...( kind === 'point' ? {} : { predefinedType: 'CONST' } ),
	} );
	if ( name ) attributeApi.editAttributes( file, action, { Name: name } );
	groupApi.assignGroup( file, [ action ], loadCase );
	return action;

}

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
 * Writes results into an analysis model, in place of the results that it has:
 * for each load case and combination, the internal forces and displacements
 * along the members and the support reactions. analyseStructure() gives such results.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { analyseStructure, listAnalysisModels, writeResults } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * if ( model ) writeResults( ifc, ifc.byGuid( model.id ), analyseStructure( model ).results );
 * ```
 */
export function writeResults( file: File, model: EntityInstance, results: StructuralResult[] ): void {

	const scale = calculateUnitScale( file );
	const old = new Set<EntityInstance>();
	for ( const group of many( model, 'HasResults' ) ) resultEntities( group, old );
	attributeApi.editAttributes( file, model, { HasResults: null } );
	file.batch();
	for ( const entity of old ) file.remove( entity );
	file.unbatch();

	const round = ( value: number, step: number ): number => Math.round( value / step ) * step;
	const group = ( name: string, related: EntityInstance[], objectType: string | null, forGroup: EntityInstance | null ): EntityInstance => {

		const result = file.create( 'IfcStructuralResultGroup', { GlobalId: guids.new(), Name: name, ObjectType: objectType, TheoryType: 'FIRST_ORDER_THEORY', ResultForLoadGroup: forGroup, IsLinear: true } );
		if ( related.length ) file.create( 'IfcRelAssignsToGroup', { GlobalId: guids.new(), RelatedObjects: related, RelatingGroup: result } );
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
				GlobalId: guids.new(), Name: reaction.name, GlobalOrLocal: reaction.global ? 'GLOBAL_COORDS' : 'LOCAL_COORDS', AppliedLoad: load, ...( member ? { PredefinedType: 'DISCRETE' } : {} ),
			} );
			file.create( 'IfcRelConnectsStructuralActivity', { GlobalId: guids.new(), RelatingElement: item, RelatedStructuralActivity: entity } );
			parts[ ! member ? 'SUPPORT_REACTION' : reaction.kind === 'displacement' ? 'GLOBAL_DISPLACEMENT' : 'INTERNAL_FORCE' ]!.push( entity );

		}

		const name = text( forGroup, 'Name' );
		roots.push( group( `Results for ${ name }`, [
			group( `Internal forces for ${ name }`, parts.INTERNAL_FORCE!, 'INTERNAL_FORCE', null ),
			group( `Displacements for ${ name }`, parts.GLOBAL_DISPLACEMENT!, 'GLOBAL_DISPLACEMENT', null ),
			group( `Support reactions for ${ name }`, parts.SUPPORT_REACTION!, 'SUPPORT_REACTION', null ),
		], null, forGroup ) );

	}

	attributeApi.editAttributes( file, model, { HasResults: roots } );

}

const supportName = ( fixity: Fixity ): string => ( fixity.every( ( value ) => value === true ) ? 'Fixed' : fixity.every( ( value, i ) => value === ( i < 3 ) ) ? 'Pinned' : 'Support' );

/**
 * Sets the support of a node (an IfcStructuralPointConnection): for each
 * degree of freedom (X, Y, Z, then the rotations about X, Y, Z), true holds
 * it, false frees it, and a number is a spring stiffness. null removes the
 * support.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listAnalysisModels, setSupport } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * const node = model?.nodes[ 0 ];
 * if ( node ) setSupport( ifc, ifc.byGuid( node.id ), [ true, true, true, false, false, false ] );   // pinned
 * ```
 */
export function setSupport( file: File, node: EntityInstance, fixity: Fixity | null ): void {

	let condition = one( node, 'AppliedCondition' );
	if ( condition && ( ! fixity || ! condition.isA( 'IfcBoundaryNodeCondition' ) ) ) {

		api.removeStructuralBoundaryCondition( file, { connection: node } );
		condition = null;

	}

	if ( ! fixity ) return;
	const name = supportName( fixity );
	condition ??= api.addStructuralBoundaryCondition( file, { connection: node, support: name === 'Fixed' ? 'FIXED' : name === 'Pinned' ? 'PINNED' : 'FREE' } );
	const attributes = Object.fromEntries( DOFS.map( ( key, i ) => {

		const value = fixity[ i ]!;
		return [ key, typeof value === 'number' ? { type: i < 3 ? 'IfcLinearStiffnessMeasure' : 'IfcRotationalStiffnessMeasure', value } : { type: 'IfcBoolean', value } ];

	} ) );
	api.editStructuralBoundaryCondition( file, condition, attributes );
	attributeApi.editAttributes( file, condition, { Name: name } );

}
