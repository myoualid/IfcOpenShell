// This file was generated with the assistance of an AI coding tool.
//
// The clash sets and their results in the JSON of IfcClash (the clashes.json
// that Bonsai and the ifcclash command line read and write).

import type { Context } from '../context/types.js';
import { clashData } from './clash.js';
import type { ClashGroup, ClashRule } from './types.js';

/** A clash of an IfcClash clash set. */
export interface IfcClashResult {
	a_global_id: string;
	b_global_id: string;
	a_ifc_class: string;
	b_ifc_class: string;
	a_name: string;
	b_name: string;
	type: string;
	p1: number[];
	p2: number[];
	distance: number;
	smart_group?: number;
	status?: string;
}

/** A clash set as IfcClash writes it. */
export interface IfcClashSet {
	name: string;
	mode: ClashRule[ 'mode' ];
	a: Array<{ file: string, mode?: 'a' | 'i', selector?: string }>;
	b?: Array<{ file: string, mode?: 'a' | 'i', selector?: string }>;
	tolerance?: number;
	check_all?: boolean;
	allow_touching?: boolean;
	clearance?: number;
	clashes?: Record<string, IfcClashResult>;
}

/**
 * The clash sets of a context and their last results, as IfcClash writes
 * them. Each source is the path of a model in the federation.
 *
 * @example
 * ```ts
 * import { addClashRule, createContext, toIfcClashSets } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * addClashRule( context, { name: 'Walls' } );
 * console.log( toIfcClashSets( context )[ 0 ]?.name );   // 'Walls'
 * ```
 */
export function toIfcClashSets( context: Context ): IfcClashSet[] {

	const { rules, runs } = clashData( context );
	const sources = ( group: ClashGroup ) => {

		const models = group.models.length ? context.federation.models.filter( ( model ) => group.models.includes( model.id ) ) : context.federation.models;
		return models.map( ( model ) => ( { file: model.path || model.displayName, ...( group.classes.trim() ? { mode: 'i' as const, selector: group.classes } : { mode: 'a' as const } ) } ) );

	};

	return rules.map( ( rule ) => {

		const run = runs[ rule.id ];
		const set: IfcClashSet = {
			name: rule.name,
			mode: rule.mode,
			a: sources( rule.a ),
			...( rule.b && { b: sources( rule.b ) } ),
			...( rule.mode === 'intersection' && { tolerance: rule.tolerance, check_all: rule.checkAll } ),
			...( rule.mode === 'collision' && { allow_touching: rule.allowTouching } ),
			...( rule.mode === 'clearance' && { clearance: rule.clearance, check_all: rule.checkAll } ),
		};
		if ( run ) {

			set.clashes = Object.fromEntries( run.clashes.filter( ( clash ) => ! clash.gone ).map( ( clash ) => [ clash.key, {
				a_global_id: clash.a.guid,
				b_global_id: clash.b.guid,
				a_ifc_class: clash.a.ifcClass,
				b_ifc_class: clash.b.ifcClass,
				a_name: clash.a.name,
				b_name: clash.b.name,
				type: clash.type,
				p1: clash.p1,
				p2: clash.p2,
				distance: clash.distance,
				smart_group: clash.group,
				status: clash.status,
			} ] ) );

		}

		return set;

	} );

}

/**
 * toIfcClashSets() as the text of a clashes.json.
 *
 * @example
 * ```ts
 * import { addClashRule, createContext, download, toIfcClashJson } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * addClashRule( context );
 * // a file that Bonsai and the ifcclash command read
 * download( new Blob( [ toIfcClashJson( context ) ], { type: 'application/json' } ), 'clashes.json' );
 * ```
 */
export const toIfcClashJson = ( context: Context ): string => JSON.stringify( toIfcClashSets( context ), null, 4 );
