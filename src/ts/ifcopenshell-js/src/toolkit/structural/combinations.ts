// This file was generated with the assistance of an AI coding tool.

import { type LoadCase, OTHER, PSI } from './model.js';

/** A load combination to add: as combinationsEN1990() gives it, and addLoadCombination() of core/structural takes it. */
export interface CombinationPlan {
	name: string;
	purpose: 'ULS' | 'SLS';
	/** the GlobalId of each load case, and its factor */
	factors: Record<string, number>;
}

/**
 * The load combinations of EN 1990 for some load cases. ULS, 6.10: 1.35 for
 * the permanent cases, 1.5 for the leading variable case, 1.5 ψ0 for the
 * others, and 1.0 for the permanent cases with each wind case leading. SLS:
 * characteristic, frequent and quasi-permanent. The ψ factors come from the
 * action source of each case (table A1.1, offices for a live load). The cases
 * of one source are alternatives; accidental cases are left out.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { combinationsEN1990, listAnalysisModels } from 'ifcopenshell/toolkit/structural';
 * import * as api from 'ifcopenshell/api/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * for ( const { name, purpose, factors } of combinationsEN1990( model?.cases ?? [] ) ) {
 *
 * 	const combination = api.addStructuralLoadCombination( ifc, { name, purpose } );
 * 	for ( const [ guid, factor ] of Object.entries( factors ) ) api.assignStructuralLoadCombination( ifc, ifc.byGuid( guid ), combination, { factor } );
 * 	api.assignStructuralLoadGroup( ifc, [ combination ], ifc.byGuid( model!.id ) );
 *
 * }
 * ```
 */
export function combinationsEN1990( cases: LoadCase[] ): CombinationPlan[] {

	const permanent = cases.filter( ( item ) => item.actionType === 'PERMANENT_G' );
	const variable = cases.filter( ( item ) => item.actionType !== 'PERMANENT_G' && item.actionType !== 'EXTRAORDINARY_A' );
	const sources = [ ...new Set( variable.map( ( item ) => item.actionSource ) ) ];
	const bySource = sources.map( ( source ) => variable.filter( ( item ) => item.actionSource === source ) );
	const psi = ( item: LoadCase ): [ number, number, number ] => PSI[ item.actionSource ] ?? OTHER;
	const short = ( item: LoadCase ): string => item.name.split( ' ' )[ 0 ] ?? item.name;
	// each way to take one case of each other source
	const choices = ( lead: LoadCase ): LoadCase[][] => bySource.filter( ( group ) => ! group.includes( lead ) ).reduce<LoadCase[][]>( ( ways, group ) => ways.flatMap( ( way ) => group.map( ( item ) => [ ...way, item ] ) ), [[]] );
	const round = ( value: number ): number => Math.round( value * 1000 ) / 1000;
	const plans: CombinationPlan[] = [];
	const add = ( purpose: 'ULS' | 'SLS', kind: string, gamma: number, lead: LoadCase | null, leadFactor: number, others: [ LoadCase, number ][] ): void => {

		const factors: Record<string, number> = {};
		for ( const item of permanent ) factors[ item.id ] = gamma;
		if ( lead ) factors[ lead.id ] = leadFactor;
		for ( const [ item, factor ] of others ) if ( factor ) factors[ item.id ] = round( factor );
		const parts = [ lead ? `${ short( lead ) } leading` : '', ...others.filter( ( [ , factor ] ) => factor ).map( ( [ item ] ) => short( item ) ) ].filter( Boolean );
		const number = plans.filter( ( plan ) => plan.purpose === purpose ).length + 1;
		plans.push( { name: `${ purpose } ${ number } ${ kind }${ parts.length ? `: ${ parts.join( ', ' ) }` : '' }`.trim(), purpose, factors } );

	};

	for ( const lead of variable ) for ( const others of choices( lead ) ) add( 'ULS', '', 1.35, lead, 1.5, others.map( ( item ) => [ item, 1.5 * psi( item )[ 0 ] ] ) );
	for ( const lead of variable.filter( ( item ) => item.actionSource === 'WIND_W' ) ) add( 'ULS', 'permanent favourable', 1, lead, 1.5, [] );
	if ( ! variable.length ) add( 'ULS', '', 1.35, null, 0, [] );
	for ( const lead of variable ) for ( const others of choices( lead ) ) add( 'SLS', 'characteristic', 1, lead, 1, others.map( ( item ) => [ item, psi( item )[ 0 ] ] ) );
	for ( const lead of variable ) for ( const others of choices( lead ) ) if ( psi( lead )[ 1 ] ) add( 'SLS', 'frequent', 1, lead, psi( lead )[ 1 ], others.map( ( item ) => [ item, psi( item )[ 2 ] ] ) );
	// quasi-permanent: one case of each source, the one with the name first
	add( 'SLS', 'quasi-permanent', 1, null, 0, bySource.map( ( group ) => [ group[ 0 ]!, psi( group[ 0 ]! )[ 2 ] ] ) );
	return plans.map( ( plan ) => ( { ...plan, name: plan.name.replace( /\s+:/, ':' ).replace( /\s+/g, ' ' ) } ) );

}
