// This file was generated with the assistance of an AI coding tool.
//
// The structural analysis model as the package gives it: each function loads
// the IFC layer, and ifcopenshell with it, the first time a page calls one.
// They work on any ifcopenshell File, also in Node, with no engine. An edit
// of a live file goes in a step(), as any IFC edit.

import type { File } from '@aeco-dev/ifcopenshell';
import type * as Layer from '../ifc/structural.js';
import type { Fixity, LoadCase, LoadValues, StructuralModel, StructuralResult } from './types.js';

const layer = (): Promise<typeof Layer> => import( '../ifc/structural.js' );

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
 * import { openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * for ( const model of await readStructural( ifc ) ) {
 *
 * 	console.log( model.name, model.nodes.length, 'nodes', model.members.length, 'members' );
 * 	for ( const load of model.loads ) console.log( load.kind, load.values, model.units.force );
 *
 * }
 * ```
 */
export async function readStructural( file: File ): Promise<StructuralModel[]> {

	return ( await layer() ).readStructural( file );

}

/**
 * Adds a load case to an analysis model. `actionType` and `actionSource` take
 * the values of IFC: PERMANENT_G, VARIABLE_Q…; DEAD_LOAD_G, SNOW_S, WIND_W….
 * Returns the GlobalId of the load case.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addLoadCase, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * if ( model ) console.log( await addLoadCase( ifc, model.id, { name: 'Snow', actionType: 'VARIABLE_Q', actionSource: 'SNOW_S' } ) );
 * ```
 */
export async function addLoadCase( file: File, modelId: string, spec: Partial<Pick<LoadCase, 'name' | 'actionType' | 'actionSource'>> = {} ): Promise<string> {

	return ( await layer() ).addLoadCase( file, modelId, spec );

}

/**
 * Changes the name, the action type or the action source of a load case.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { editLoadCase, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const first = model?.cases[ 0 ];
 * if ( first ) await editLoadCase( ifc, first.id, { name: 'Self weight' } );
 * ```
 */
export async function editLoadCase( file: File, caseId: string, changes: Partial<Pick<LoadCase, 'name' | 'actionType' | 'actionSource'>> ): Promise<void> {

	return ( await layer() ).editLoadCase( file, caseId, changes );

}

/**
 * Removes a load case, with the loads and the load groups that are only in it.
 * A combination loses the factor of the case.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, readStructural, removeLoadCase } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const last = model?.cases.at( - 1 );
 * if ( last ) await removeLoadCase( ifc, last.id );
 * ```
 */
export async function removeLoadCase( file: File, caseId: string ): Promise<void> {

	return ( await layer() ).removeLoadCase( file, caseId );

}

/**
 * Adds a load in a load case, on a node or a member: a point load
 * (IfcStructuralLoadSingleForce) on a node, a line load
 * (IfcStructuralLoadLinearForce) on a curve member, an area load
 * (IfcStructuralLoadPlanarForce) on a surface member. Give the values by their
 * IFC names, in the units of the file, in the axes of the world. Returns the
 * GlobalId of the load.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addLoad, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const beam = model?.members.find( ( member ) => member.kind === 'curve' );
 * if ( model?.cases[ 0 ] && beam ) {
 *
 * 	// 5 kN/m down on the beam, if the file is in newtons
 * 	await addLoad( ifc, { caseId: model.cases[ 0 ].id, on: beam.id, values: { LinearForceZ: - 5000 } } );
 *
 * }
 * ```
 */
export async function addLoad( file: File, spec: { caseId: string, on: string, values: LoadValues, name?: string } ): Promise<string> {

	return ( await layer() ).addLoad( file, spec );

}

/**
 * Changes the values of a load. A value that is not given stays as it is.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { editLoad, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const load = model?.loads.find( ( item ) => item.kind === 'line' );
 * if ( load ) await editLoad( ifc, load.id, { LinearForceZ: - 15000 } );
 * ```
 */
export async function editLoad( file: File, loadId: string, values: LoadValues ): Promise<void> {

	return ( await layer() ).editLoad( file, loadId, values );

}

/**
 * Removes a load.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, readStructural, removeLoad } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * for ( const load of model?.loads ?? [] ) await removeLoad( ifc, load.id );
 * ```
 */
export async function removeLoad( file: File, loadId: string ): Promise<void> {

	return ( await layer() ).removeLoad( file, loadId );

}

/**
 * Sets the support of a node: for each degree of freedom (X, Y, Z, then the
 * rotations about X, Y, Z), true holds it, false frees it, and a number is a
 * spring stiffness. null removes the support.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, readStructural, setSupport } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const node = model?.nodes[ 0 ];
 * if ( node ) await setSupport( ifc, node.id, [ true, true, true, false, false, false ] );   // pinned
 * ```
 */
export async function setSupport( file: File, nodeId: string, fixity: Fixity | null ): Promise<void> {

	return ( await layer() ).setSupport( file, nodeId, fixity );

}

/**
 * Writes results into an analysis model, in place of the results that it has:
 * for each load case and combination, the internal forces and displacements
 * along the members and the support reactions. analyse() gives such results.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, openIfc, readStructural, writeResults } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * if ( model ) await writeResults( ifc, model.id, ( await analyse( model ) ).results );
 * ```
 */
export async function writeResults( file: File, modelId: string, results: StructuralResult[] ): Promise<void> {

	return ( await layer() ).writeResults( file, modelId, results );

}

/**
 * Adds a load combination to an analysis model: the factor of each load case,
 * by GlobalId, and its purpose (ULS, SLS…). Returns its GlobalId.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addLoadCombination, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const [ dead, wind ] = model?.cases ?? [];
 * if ( model && dead && wind ) await addLoadCombination( ifc, model.id, { name: 'ULS', purpose: 'ULS', factors: { [ dead.id ]: 1.35, [ wind.id ]: 1.5 } } );
 * ```
 */
export async function addLoadCombination( file: File, modelId: string, combination: { name?: string, purpose?: string, factors: Record<string, number> } ): Promise<string> {

	return ( await layer() ).addLoadCombination( file, modelId, combination );

}

/**
 * Removes a load combination. Its load cases stay.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, readStructural, removeLoadCombination } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * for ( const combination of model?.combinations ?? [] ) await removeLoadCombination( ifc, combination.id );
 * ```
 */
export async function removeLoadCombination( file: File, combinationId: string ): Promise<void> {

	return ( await layer() ).removeLoadCombination( file, combinationId );

}
